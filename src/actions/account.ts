'use server';

import { revalidatePath } from 'next/cache';
import prisma from '@/lib/prisma';
import { checkRateLimit, getClientIp } from '@/lib/rateLimit';
import { getSessionUser, hashPassword, setSessionCookie } from '@/lib/auth';

export async function updateAccountDetails(formData: FormData) {
  const ip = await getClientIp();
  const rl = await checkRateLimit(`account_update_${ip}`, 10, 600); // 10 updates per 10 min
  if (!rl.success) {
    return { error: 'Trop de requêtes. Veuillez patienter un instant.' };
  }

  const firstName = String(formData.get('firstName') || '').trim().slice(0, 100);
  const lastName = String(formData.get('lastName') || '').trim().slice(0, 100);
  const displayName = String(formData.get('displayName') || '').trim().slice(0, 100);
  const email = String(formData.get('email') || '').trim().toLowerCase();
  const newPassword = String(formData.get('newPassword') || '');
  const confirmPassword = String(formData.get('confirmPassword') || '');

  const user = await getSessionUser();

  if (!user) {
    return { error: 'You must be logged in.' };
  }

  const dataToUpdate: {
    firstName: string;
    lastName: string;
    displayName: string;
    email?: string;
    passwordHash?: string;
  } = {
    firstName,
    lastName,
    displayName,
  };

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (email && email !== user.email) {
    if (!emailRegex.test(email) || email.length > 254) {
      return { error: 'Adresse e-mail invalide.' };
    }
    const emailConflict = await prisma.user.findUnique({ where: { email } });
    if (emailConflict && emailConflict.id !== user.id) {
      return { error: 'Cette adresse e-mail est déjà utilisée.' };
    }
    dataToUpdate.email = email;
  }

  if (newPassword || confirmPassword) {
    if (newPassword !== confirmPassword) {
      return { error: 'Les nouveaux mots de passe ne correspondent pas.' };
    }
    if (!newPassword || newPassword.length < 8) {
      return { error: 'Password must be at least 8 characters long.' };
    }
    dataToUpdate.passwordHash = hashPassword(newPassword);
  }

  try {
    const updatedUser = await prisma.user.update({
      where: { id: user.id },
      data: dataToUpdate,
    });
    await setSessionCookie(updatedUser.id, updatedUser.role);
  } catch (e) {
    console.error('[Account] Error updating user in Prisma:', e);
    return { error: 'Erreur lors de la mise à jour du compte. Veuillez vérifier vos informations.' };
  }

  revalidatePath('/account/details');
  revalidatePath('/account');
  return { success: true, message: 'Account details updated successfully.' };
}
