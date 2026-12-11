/** Single-owner password sign-in and password management. Adapted from factory web-app template. */
import { createHash, randomBytes } from 'node:crypto';
import { and, eq, gt, lt, sql } from 'drizzle-orm';
import { attempts, ownerAuth } from '@/db/schema';
import { PASSWORD_MAX, PASSWORD_MIN } from './limits';
import { BusyError, DUMMY_HASH, hashPassword, verifyPassword } from './password';
import { createSession, endAllSessions, type Db, type NewSession } from './sessions';

export { PASSWORD_MAX, PASSWORD_MIN };

/** Owner sign-in attempts allowed in 15 minutes per visitor. */
export const OWNER_ATTEMPTS_PER_WINDOW = 10;
const WINDOW_MS = 15 * 60_000;

export const validPassword = (input: unknown): input is string =>
  typeof input === 'string' && input.length >= PASSWORD_MIN && input.length <= PASSWORD_MAX;

const salt = process.env.VISITOR_SALT || randomBytes(32).toString('hex');
const attemptKey = (visitor: string) => createHash('sha256').update(`${salt}:owner:${visitor}`).digest('hex');

async function allowAttempt(db: Db, visitor: string, now: Date): Promise<boolean> {
  const hash = attemptKey(visitor);
  return db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${hash}))`);
    const [recent] = await tx
      .select({ n: sql<number>`count(*)::int` })
      .from(attempts)
      .where(and(eq(attempts.visitor, hash), gt(attempts.createdAt, new Date(now.getTime() - WINDOW_MS))));
    if ((recent?.n ?? 0) >= OWNER_ATTEMPTS_PER_WINDOW) return false;
    await tx.insert(attempts).values({ visitor: hash, createdAt: now });
    if (Math.random() < 0.05) {
      await tx.delete(attempts).where(lt(attempts.createdAt, new Date(now.getTime() - 24 * 3_600_000)));
    }
    return true;
  });
}

export async function hasOwnerPassword(db: Db): Promise<boolean> {
  const [row] = await db.select({ id: ownerAuth.id }).from(ownerAuth).where(eq(ownerAuth.id, 1)).limit(1);
  return Boolean(row);
}

/** Sets or rotates the single owner password and ends all existing sessions. */
export async function setOwnerPassword(
  db: Db,
  password: unknown,
  now: Date = new Date(),
): Promise<{ ok: true } | { ok: false; reason: 'password' | 'busy' }> {
  if (!validPassword(password)) return { ok: false, reason: 'password' };
  let hash: string;
  try {
    hash = await hashPassword(password);
  } catch (error) {
    if (error instanceof BusyError) return { ok: false, reason: 'busy' };
    throw error;
  }
  await db.transaction(async (tx) => {
    await tx
      .insert(ownerAuth)
      .values({ id: 1, passwordHash: hash, updatedAt: now })
      .onConflictDoUpdate({
        target: ownerAuth.id,
        set: { passwordHash: hash, updatedAt: now },
      });
    await endAllSessions(tx);
  });
  return { ok: true };
}

export type OwnerSignInResult =
  | { ok: true; session: NewSession }
  | { ok: false; reason: 'not-configured' | 'wrong' | 'rate-limited' | 'busy' };

export async function signInOwner(
  db: Db,
  password: unknown,
  visitor: string,
  now: Date = new Date(),
): Promise<OwnerSignInResult> {
  if (!(await allowAttempt(db, visitor, now))) return { ok: false, reason: 'rate-limited' };
  const [row] = await db
    .select({ passwordHash: ownerAuth.passwordHash })
    .from(ownerAuth)
    .where(eq(ownerAuth.id, 1))
    .limit(1);
  try {
    const matches = await verifyPassword(password, row?.passwordHash ?? (await DUMMY_HASH));
    if (!row) return { ok: false, reason: 'not-configured' };
    if (!matches) return { ok: false, reason: 'wrong' };
  } catch (error) {
    if (error instanceof BusyError) return { ok: false, reason: 'busy' };
    throw error;
  }
  const session = await db.transaction(async (tx) => {
    const [locked] = await tx
      .select({ passwordHash: ownerAuth.passwordHash })
      .from(ownerAuth)
      .where(eq(ownerAuth.id, 1))
      .for('update')
      .limit(1);
    return locked?.passwordHash === row.passwordHash ? createSession(tx, now) : null;
  });
  return session ? { ok: true, session } : { ok: false, reason: 'wrong' };
}
