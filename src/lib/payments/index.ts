/**
 * Taking payment, behind one small interface. The template ships one provider, `test`, which takes no money: it
 * accepts one test card and declines another, and refuses every other number. A product adds a real provider
 * (for example Stripe Checkout) as another file here once the owner has approved an account; until then every
 * page that takes or shows an order says it is a test, and every order is stored as one.
 */
import { testProvider } from './test-provider';

export { TEST_CARDS } from './test-provider';

export interface Card { name: string; number: string; expMonth: number; expYear: number; cvc: string }
export type CardField = 'name' | 'number' | 'expiry' | 'cvc';
export type ParsedCard = { ok: true; card: Card } | { ok: false; errors: Partial<Record<CardField, string>> };

export type ChargeResult = { ok: true; reference: string } | { ok: false; reason: 'declined' | 'not-a-test-card' };

export interface PaymentProvider {
  id: string;
  /** `test` takes no money; pages show a test banner and orders are stored as tests. */
  mode: 'test' | 'live';
  /**
   * Charges once per key: the same key never charges twice. A real provider must pass the key on as its own
   * idempotency key, and the product must reconcile charges that have no stored order (the charge can succeed and
   * storing the order fail), for example from the provider's webhook. The test provider takes no money, so it
   * needs neither.
   */
  charge(input: { amount: number; currency: string; key: string; card: Card }): Promise<ChargeResult>;
}

/** The provider named by PAYMENT_PROVIDER. Unset means test; an unknown name stops the app rather than falling back. */
export function paymentProvider(env: Record<string, string | undefined> = process.env): PaymentProvider {
  const name = env.PAYMENT_PROVIDER?.trim() || 'test';
  if (name === 'test') return testProvider;
  throw new Error(`PAYMENT_PROVIDER is "${name}", but no such provider is installed (src/lib/payments). Only "test" ships with the template.`);
}

const luhn = (digits: string) => {
  let sum = 0;
  for (let i = 0; i < digits.length; i++) {
    let d = Number(digits[digits.length - 1 - i]);
    if (i % 2 === 1) { d *= 2; if (d > 9) d -= 9; }
    sum += d;
  }
  return sum % 10 === 0;
};

/** Checks what was typed into the card fields; each wrong field gets its own message. */
export function parseCard(input: Record<CardField, unknown>, now: Date = new Date()): ParsedCard {
  const text = (value: unknown) => (typeof value === 'string' ? value : '').slice(0, 100);
  const errors: Partial<Record<CardField, string>> = {};
  const name = text(input.name).trim();
  if (!name) errors.name = 'Enter the name on the card.';
  const number = text(input.number).replace(/[\s-]/g, '');
  if (!/^\d{12,19}$/.test(number) || !luhn(number)) errors.number = 'Enter the card number as it is printed on the card.';
  const expiry = /^(\d{1,2})\s*\/\s*(\d{2})$/.exec(text(input.expiry).trim());
  const expMonth = expiry ? Number(expiry[1]) : 0;
  const expYear = expiry ? 2000 + Number(expiry[2]) : 0;
  const thisMonth = now.getUTCFullYear() * 12 + now.getUTCMonth() + 1;
  if (!expiry || expMonth < 1 || expMonth > 12) errors.expiry = 'Enter the expiry date as MM / YY.';
  else if (expYear * 12 + expMonth < thisMonth) errors.expiry = 'This card has expired.';
  const cvc = text(input.cvc).trim();
  if (!/^\d{3,4}$/.test(cvc)) errors.cvc = 'Enter the 3 or 4 digits from the back of the card.';
  return Object.keys(errors).length ? { ok: false, errors } : { ok: true, card: { name, number, expMonth, expYear, cvc } };
}
