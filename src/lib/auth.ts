// Server-only authentication & authorization helpers (Neon + Prisma)

import crypto from 'crypto';
import { cookies } from 'next/headers';
import prisma from '@/lib/prisma';
import {
  SESSION_COOKIE_NAME,
  SESSION_MAX_AGE,
  signSessionToken,
  verifySessionToken,
} from '@/lib/session';

const SCRYPT_KEYLEN = 64;

/**
 * Hash a plaintext password using Node's native scrypt + random 16-byte salt.
 */
export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derivedKey = crypto.scryptSync(password, salt, SCRYPT_KEYLEN).toString('hex');
  return `scrypt$${salt}$${derivedKey}`;
}

/**
 * Verify a plaintext password against a stored scrypt hash using timingSafeEqual.
 */
export function verifyPassword(password: string, storedHash: string | null | undefined): boolean {
  if (!storedHash || !password) return false;
  const parts = storedHash.split('$');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;

  const [, salt, hashHex] = parts;
  if (!salt || !hashHex) return false;

  try {
    const derived = crypto.scryptSync(password, salt, SCRYPT_KEYLEN);
    const expected = Buffer.from(hashHex, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

/**
 * Create and persist an HTTP-only signed session cookie.
 */
export async function setSessionCookie(userId: string, role: string): Promise<void> {
  const token = await signSessionToken({ sub: userId, role });
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: SESSION_MAX_AGE,
  });
}

/**
 * Clear the active session cookie.
 */
export async function clearSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, '', {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 0,
  });
}

/**
 * Return the currently authenticated Prisma User, or null if unauthenticated.
 */
export async function getSessionUser() {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    if (!token) return null;

    const payload = await verifySessionToken(token);
    if (!payload) return null;

    const user = await prisma.user.findUnique({
      where: { id: payload.sub },
    });

    return user;
  } catch {
    return null;
  }
}

/**
 * Vérifie que l'utilisateur courant est authentifié et a le rôle ADMIN.
 * Lance une erreur si non autorisé — à utiliser dans toutes les server actions admin.
 */
export async function requireAdmin() {
  const user = await getSessionUser();

  if (!user) {
    throw new Error('Unauthorized: You must be logged in.');
  }

  if (user.role !== 'ADMIN') {
    throw new Error('Forbidden: Admin access required.');
  }

  return user;
}

/**
 * Vérifie que l'utilisateur courant est authentifié (n'importe quel rôle).
 */
export async function requireAuth() {
  const user = await getSessionUser();

  if (!user) {
    throw new Error('Unauthorized: You must be logged in.');
  }

  return user;
}
