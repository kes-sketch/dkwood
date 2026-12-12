'use server';

import prisma from '@/lib/prisma';
import { revalidatePath } from 'next/cache';
import { checkRateLimit, getClientIp } from '@/lib/rateLimit';
import {
  clearSessionCookie,
  getSessionUser,
  hashPassword,
  setSessionCookie,
  verifyPassword,
} from '@/lib/auth';

export async function loginUser(formData: FormData) {
  const ip = await getClientIp();
  const rl = await checkRateLimit(`login_${ip}`, 5, 300); // 5 attempts per 5 mins
  if (!rl.success) {
    return { error: 'Trop de tentatives de connexion. Veuillez patienter 5 minutes.' };
  }

  const email = String(formData.get('email') || '').trim().toLowerCase();
  const password = String(formData.get('password') || '');

  if (!email || !password) {
    return { error: "L'email et le mot de passe sont requis." };
  }

  const user = await prisma.user.findUnique({ where: { email } });

  if (!user || !user.passwordHash || !verifyPassword(password, user.passwordHash)) {
    return { error: 'Identifiants incorrects.' };
  }

  await setSessionCookie(user.id, user.role);
  revalidatePath('/', 'layout');
  return { success: true };
}

export async function registerUser(formData: FormData): Promise<{ error?: string; success?: boolean; message?: string }> {
  const ip = await getClientIp();
  const rl = await checkRateLimit(`register_${ip}`, 5, 1800); // 5 registrations per 30 mins
  if (!rl.success) {
    return { error: 'Trop de tentatives d’inscription. Veuillez patienter plus tard.' };
  }

  const username = String(formData.get('username') || '').trim().slice(0, 100);
  const email = String(formData.get('email') || '').trim().toLowerCase();
  const password = String(formData.get('password') || '');

  if (!email || !password || !username) {
    return { error: 'Tous les champs sont requis.' };
  }

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(email) || email.length > 254) {
    return { error: 'Adresse e-mail invalide.' };
  }

  if (password.length < 8) {
    return { error: 'Le mot de passe doit comporter au moins 8 caractères.' };
  }

  const existingUser = await prisma.user.findUnique({ where: { email } });

  // If a registered account or an admin already exists with this email, reject cleanly
  if (existingUser && (existingUser.passwordHash || existingUser.role === 'ADMIN')) {
    return { error: 'Un compte existe déjà avec cette adresse e-mail ou les données sont invalides.' };
  }

  const passwordHash = hashPassword(password);

  let user;
  if (existingUser) {
    // Upgrade prior guest checkout record in-place so existing orders stay linked
    user = await prisma.user.update({
      where: { id: existingUser.id },
      data: {
        passwordHash,
        username,
        displayName: existingUser.displayName || username,
      },
    });
  } else {
    user = await prisma.user.create({
      data: {
        email,
        passwordHash,
        username,
        displayName: username,
        role: 'CUSTOMER',
      },
    });
  }

  await setSessionCookie(user.id, user.role);
  revalidatePath('/', 'layout');
  return { success: true };
}

export async function logoutUser() {
  await clearSessionCookie();
  revalidatePath('/', 'layout');
  return { success: true };
}

export async function setupAdmin(formData: FormData) {
  const ip = await getClientIp();
  const rl = await checkRateLimit(`setup_admin_${ip}`, 3, 3600); // 3 attempts per hour
  if (!rl.success) {
    return { error: 'Trop de tentatives de configuration. Accès restreint.' };
  }

  const email = String(formData.get('email') || '').trim().toLowerCase();
  const password = String(formData.get('password') || '');

  if (!email || !password) {
    return { error: 'Tous les champs sont requis.' };
  }

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(email) || email.length > 254) {
    return { error: 'Adresse e-mail invalide.' };
  }

  if (password.length < 12) {
    return { error: 'Le mot de passe administrateur doit comporter au moins 12 caractères.' };
  }

  // Atomically check that there is no existing admin
  const adminCount = await prisma.user.count({ where: { role: 'ADMIN' } });
  if (adminCount > 0) {
    return { error: "Un administrateur existe déjà. L'initialisation est verrouillée." };
  }

  const passwordHash = hashPassword(password);

  // Re-verify no other admin was created concurrently
  const recheckCount = await prisma.user.count({ where: { role: 'ADMIN' } });
  if (recheckCount > 0) {
    return { error: 'Un administrateur a déjà été configuré.' };
  }

  const admin = await prisma.user.upsert({
    where: { email },
    update: {
      role: 'ADMIN',
      passwordHash,
      username: 'Admin',
      displayName: 'Admin',
    },
    create: {
      email,
      passwordHash,
      username: 'Admin',
      displayName: 'Admin',
      role: 'ADMIN',
    },
  });

  await setSessionCookie(admin.id, admin.role);
  revalidatePath('/', 'layout');
  return { success: true };
}

export async function loginAdmin(formData: FormData) {
  const ip = await getClientIp();
  const rl = await checkRateLimit(`login_admin_${ip}`, 5, 900); // 5 attempts per 15 mins
  if (!rl.success) {
    return { error: 'Trop de tentatives de connexion administrateur. Accès temporairement suspendu.' };
  }

  const email = String(formData.get('email') || '').trim().toLowerCase();
  const password = String(formData.get('password') || '');

  if (!email || !password) {
    return { error: "L'email et le mot de passe sont requis." };
  }

  const user = await prisma.user.findUnique({ where: { email } });

  if (!user || !user.passwordHash || !verifyPassword(password, user.passwordHash)) {
    return { error: 'Identifiants incorrects.' };
  }

  if (user.role !== 'ADMIN') {
    await clearSessionCookie();
    return { error: 'Accès refusé. Vous n’êtes pas administrateur.' };
  }

  await setSessionCookie(user.id, user.role);
  revalidatePath('/admin', 'layout');
  return { success: true };
}

export async function getUserRole() {
  try {
    const user = await getSessionUser();
    if (user) return user.role;
  } catch (e) {
    console.error('Error fetching user role', e);
  }
  return null;
}
