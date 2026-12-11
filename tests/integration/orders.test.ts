import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/postgres-js';
import { migrate } from 'drizzle-orm/postgres-js/migrator';
import postgres from 'postgres';
import { orders } from '@/db/schema';
import { store } from '@/content/plans';
import { quote } from '@/lib/money';
import { ATTEMPTS_PER_HOUR, getOrder, newCheckoutKey, placeOrder, type OrderInput } from '@/lib/orders';
import { TEST_CARDS, type PaymentProvider } from '@/lib/payments';
import { testProvider } from '@/lib/payments/test-provider';

// Runs against a real Postgres (CI provides DATABASE_URL; locally `docker compose up -d`).
const url = process.env.DATABASE_URL;
const client = url ? postgres(url, { max: 4 }) : undefined;
const db = client ? drizzle(client) : undefined;

let n = 0;
const unique = () => `${process.pid}-${Date.now()}-${n++}`;
const plan = store.plans[1]!;
const input = (overrides: Partial<OrderInput> = {}): OrderInput => ({
  plan: plan.id, period: 'yearly', code: store.codes[0]!.code, email: `mara-${unique()}@studio.example`,
  name: 'Mara Lind', number: TEST_CARDS.paid, expiry: '12 / 39', cvc: '123', key: newCheckoutKey(), ...overrides,
});
// Counts charges, and takes 50 ms over each like a real provider would, so checkouts sent together overlap.
const counting = (inner: PaymentProvider) => {
  let charges = 0;
  const charge: PaymentProvider['charge'] = async (i) => { charges++; await new Promise((resolve) => setTimeout(resolve, 50)); return inner.charge(i); };
  return { provider: { ...inner, charge }, charges: () => charges };
};
const rows = async (key: string) => db!.select().from(orders).where(eq(orders.checkoutKey, key));

describe.skipIf(!url)('orders against Postgres', () => {
  beforeAll(async () => { await migrate(db!, { migrationsFolder: 'drizzle' }); });
  afterAll(async () => { await client?.end(); });

  it('stores a paid order with the prices it was placed at, marked as a test, and without the card number', async () => {
    const order = input();
    const result = await placeOrder(db!, order, unique(), testProvider);
    if (!result.ok) throw new Error(JSON.stringify(result));
    const [row] = await rows(order.key);
    const expected = quote(plan.id, 'yearly', store.codes[0]!.code);
    if (!expected.ok) throw new Error('quote');
    expect(row).toMatchObject({ token: result.token, planId: plan.id, planName: plan.name, period: 'yearly', ...expected.totals, discountCode: store.codes[0]!.code, currency: store.currency, mode: 'test', provider: 'test', email: order.email });
    expect(JSON.stringify(row)).not.toContain(TEST_CARDS.paid.slice(4));
    expect((await getOrder(db!, result.token))?.id).toBe(row!.id);
  });

  it('places one order and charges once, however often the same checkout is sent, even at the same moment', async () => {
    const { provider, charges } = counting(testProvider);
    const order = input();
    const results = await Promise.all([1, 2, 3].map(() => placeOrder(db!, order, unique(), provider)));
    const tokens = new Set(results.map((r) => (r.ok ? r.token : r.reason)));
    expect(tokens.size).toBe(1);
    expect((await rows(order.key)).length).toBe(1);
    const again = await placeOrder(db!, order, unique(), provider);
    expect(again).toEqual(results[0]);
    expect(charges()).toBe(1);
  });

  it('stores nothing for a declined card, a card test mode does not take, or fields that are wrong', async () => {
    for (const [overrides, reason] of [[{ number: TEST_CARDS.declined }, 'declined'], [{ number: '5555 5555 5555 4444' }, 'not-a-test-card'], [{ email: 'nope', cvc: '1' }, 'invalid'], [{ plan: 'gold' }, 'invalid'], [{ code: 'NOT-A-CODE' }, 'invalid']] as const) {
      const order = input(overrides);
      const result = await placeOrder(db!, order, unique(), testProvider);
      expect(result.ok ? 'placed' : result.reason, JSON.stringify(overrides)).toBe(reason);
      expect((await rows(order.key)).length).toBe(0);
    }
    const wrong = await placeOrder(db!, input({ email: 'nope', cvc: '1' }), unique(), testProvider);
    expect(wrong.ok ? null : wrong.reason === 'invalid' && Object.keys(wrong.errors).sort()).toEqual(['cvc', 'email']);
  });

  it(`refuses attempt ${ATTEMPTS_PER_HOUR + 1} in an hour from one visitor, and lets others and later attempts through`, async () => {
    const visitor = unique();
    const start = new Date('2027-01-01T10:00:00Z');
    for (let i = 0; i < ATTEMPTS_PER_HOUR; i++) {
      const result = await placeOrder(db!, input({ number: TEST_CARDS.declined }), visitor, testProvider, new Date(start.getTime() + i * 1000));
      expect(result.ok ? 'placed' : result.reason, `attempt ${i + 1}`).toBe('declined');
    }
    expect(await placeOrder(db!, input(), visitor, testProvider, new Date(start.getTime() + 60_000))).toEqual({ ok: false, reason: 'rate-limited' });
    expect((await placeOrder(db!, input(), unique(), testProvider, new Date(start.getTime() + 60_000))).ok).toBe(true);
    expect((await placeOrder(db!, input(), visitor, testProvider, new Date(start.getTime() + 3_700_000))).ok).toBe(true);
  });

  it('finds no order for an unknown or malformed receipt address', async () => {
    expect(await getOrder(db!, 'x'.repeat(43))).toBeNull();
    expect(await getOrder(db!, '../../etc')).toBeNull();
  });
});
