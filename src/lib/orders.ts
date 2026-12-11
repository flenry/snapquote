/** Placing and reading orders. */
import { createHash, randomBytes } from 'node:crypto';
import { and, eq, gt, lt, sql } from 'drizzle-orm';
import type { PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import { store } from '@/content/plans';
import { attempts, orders } from '@/db/schema';
import { quote } from '@/lib/money';
import { parseCard, type CardField, type PaymentProvider } from '@/lib/payments';

type Db = PostgresJsDatabase<Record<string, unknown>>;
export type Order = typeof orders.$inferSelect;

/** Payment attempts one visitor may make in an hour. */
export const ATTEMPTS_PER_HOUR = 20;

export interface OrderInput { plan: string; period: string; code: string; email: string; name: string; number: string; expiry: string; cvc: string; key: string }
export type OrderField = CardField | 'email' | 'order';
export type OrderResult =
  | { ok: true; token: string }
  | { ok: false; reason: 'invalid'; errors: Partial<Record<OrderField, string>> }
  | { ok: false; reason: 'declined' | 'not-a-test-card' | 'rate-limited' };

const KEY = /^[A-Za-z0-9_-]{22,64}$/;
/** A fresh key for one checkout page. Sent back with the payment, it makes paying twice place one order. */
export const newCheckoutKey = () => randomBytes(18).toString('base64url');

/** A trimmed, lower-cased address, or null when it cannot be one. */
export function parseEmail(input: unknown): string | null {
  if (typeof input !== 'string') return null;
  const email = input.trim().toLowerCase();
  if (email.length > 254 || !/^[^\s@]+@[^\s@.]+(\.[^\s@.]+)+$/.test(email)) return null;
  return email;
}

// The limit needs to recognise a visitor for an hour, not to know who they are. The salt lives only in this
// process's memory unless one is configured, so stored hashes cannot be turned back into addresses.
const salt = process.env.VISITOR_SALT ?? randomBytes(32).toString('hex');
const visitorHash = (visitor: string) => createHash('sha256').update(`${salt}:${visitor}`).digest('hex');

async function allowAttempt(db: Db, visitor: string, now: Date): Promise<boolean> {
  const hash = visitorHash(visitor);
  return db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${hash}))`);
    const [recent] = await tx.select({ n: sql<number>`count(*)::int` }).from(attempts)
      .where(and(eq(attempts.visitor, hash), gt(attempts.createdAt, new Date(now.getTime() - 3_600_000))));
    if ((recent?.n ?? 0) >= ATTEMPTS_PER_HOUR) return false;
    await tx.insert(attempts).values({ visitor: hash, createdAt: now });
    await tx.delete(attempts).where(lt(attempts.createdAt, new Date(now.getTime() - 24 * 3_600_000)));
    return true;
  });
}

/**
 * Checks the order, takes payment and stores it. The same checkout key always gives the same order and charges
 * once, also when the form is sent twice at the same moment: the key is locked while it is charged.
 */
export async function placeOrder(db: Db, input: OrderInput, visitor: string, provider: PaymentProvider, now: Date = new Date()): Promise<OrderResult> {
  const priced = quote(input.plan, input.period, input.code);
  const errors: Partial<Record<OrderField, string>> = {};
  if (!priced.ok || priced.code.status === 'unknown' || !KEY.test(input.key)) errors.order = 'This order has changed. Check it and pay again.';
  const email = parseEmail(input.email);
  if (!email) errors.email = 'Enter an email address like name@example.com.';
  const card = parseCard(input, now);
  if (!card.ok) Object.assign(errors, card.errors);
  if (!priced.ok || !card.ok || !email || Object.keys(errors).length) return { ok: false, reason: 'invalid', errors };

  if (!(await allowAttempt(db, visitor, now))) return { ok: false, reason: 'rate-limited' };

  return db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`checkout:${input.key}`}))`);
    const [existing] = await tx.select({ token: orders.token }).from(orders).where(eq(orders.checkoutKey, input.key));
    if (existing) return { ok: true, token: existing.token } as const;
    const charged = await provider.charge({ amount: priced.totals.total, currency: store.currency, key: input.key, card: card.card });
    if (!charged.ok) return { ok: false, reason: charged.reason } as const;
    const token = randomBytes(32).toString('base64url');
    await tx.insert(orders).values({
      token, checkoutKey: input.key, planId: priced.plan.id, planName: priced.plan.name, period: priced.period,
      currency: store.currency, ...priced.totals, discountCode: priced.code.status === 'applied' ? priced.code.code : null,
      email, mode: provider.mode, provider: provider.id, providerReference: charged.reference, createdAt: now,
    });
    return { ok: true, token } as const;
  });
}

export async function getOrder(db: Db, token: string): Promise<Order | null> {
  if (!/^[A-Za-z0-9_-]{43}$/.test(token)) return null;
  const [row] = await db.select().from(orders).where(eq(orders.token, token));
  return row ?? null;
}
