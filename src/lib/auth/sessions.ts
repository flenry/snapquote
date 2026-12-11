/** Owner browser sessions in PostgreSQL. Adapted from factory web-app template. */
import { createHash, randomBytes } from 'node:crypto';
import { and, eq, gt, lt } from 'drizzle-orm';
import type { PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import { ownerSessions } from '@/db/schema';

export type Db = Pick<
  PostgresJsDatabase<Record<string, unknown>>,
  'select' | 'insert' | 'update' | 'delete' | 'execute'
> & { transaction: PostgresJsDatabase<Record<string, unknown>>['transaction'] };

export interface NewSession {
  token: string;
  expiresAt: Date;
}

export const SESSION_DAYS = 14;
export const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');

/** Starts an owner session and returns the cookie token. Only its SHA-256 hash is stored. */
export async function createSession(db: Db, now: Date = new Date()): Promise<NewSession> {
  const token = randomBytes(32).toString('base64url');
  const expiresAt = new Date(now.getTime() + SESSION_DAYS * 86_400_000);
  await db.insert(ownerSessions).values({ tokenHash: hashToken(token), createdAt: now, expiresAt });
  if (Math.random() < 0.05) await db.delete(ownerSessions).where(lt(ownerSessions.expiresAt, now));
  return { token, expiresAt };
}

export async function isValidSession(db: Db, token: string | undefined, now: Date = new Date()): Promise<boolean> {
  if (!token || token.length > 100) return false;
  const [row] = await db
    .select({ id: ownerSessions.id })
    .from(ownerSessions)
    .where(and(eq(ownerSessions.tokenHash, hashToken(token)), gt(ownerSessions.expiresAt, now)))
    .limit(1);
  return Boolean(row);
}

export async function endSession(db: Db, token: string | undefined): Promise<void> {
  if (token) await db.delete(ownerSessions).where(eq(ownerSessions.tokenHash, hashToken(token)));
}

export async function endAllSessions(db: Db): Promise<void> {
  await db.delete(ownerSessions);
}
