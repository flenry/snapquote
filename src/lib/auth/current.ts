/** Owner session cookie helpers. Adapted from factory web-app template. */
import { cookies, headers } from 'next/headers';
import { db } from '@/db/client';
import { endSession, isValidSession, type NewSession } from './sessions';

const COOKIE = 'owner_session';

export async function isOwnerSignedIn(): Promise<boolean> {
  return isValidSession(db(), (await cookies()).get(COOKIE)?.value);
}

const isLocalHost = (host: string) => {
  const name = host.replace(/:\d+$/, '').replace(/^\[|\]$/g, '');
  return !name.includes('.') || /^127(\.\d+){3}$/.test(name) || name === '::1';
};

export async function setOwnerSessionCookie(session: NewSession): Promise<void> {
  const h = await headers();
  const secure =
    !isLocalHost(h.get('host') ?? '') || (h.get('x-forwarded-proto') ?? '').split(',')[0]?.trim() === 'https';
  (await cookies()).set(COOKIE, session.token, {
    httpOnly: true,
    sameSite: 'lax',
    secure,
    path: '/',
    expires: session.expiresAt,
  });
}

export async function stopOwnerSession(): Promise<void> {
  const jar = await cookies();
  await endSession(db(), jar.get(COOKIE)?.value);
  jar.delete(COOKIE);
}

export { clientAddress } from '@/lib/visitor';
