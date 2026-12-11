import { describe, expect, it } from 'vitest';
import { parseCard, paymentProvider, TEST_CARDS } from '@/lib/payments';

const card = (overrides: Partial<Record<'name' | 'number' | 'expiry' | 'cvc', string>> = {}) => ({ name: 'Mara Lind', number: TEST_CARDS.paid, expiry: '12 / 39', cvc: '123', ...overrides });
const now = new Date('2026-12-06T12:00:00Z');

describe('parseCard', () => {
  it('accepts a well-formed card, ignoring spaces and dashes', () => {
    const parsed = parseCard(card({ number: '4242 4242-4242 4242', expiry: '12/39' }), now);
    expect(parsed).toEqual({ ok: true, card: { name: 'Mara Lind', number: '4242424242424242', expMonth: 12, expYear: 2039, cvc: '123' } });
  });

  it('names every field that is wrong, so each can carry its own message', () => {
    const parsed = parseCard({ name: ' ', number: '4242 4242 4242 4241', expiry: '13/40', cvc: '12' }, now);
    expect(parsed.ok ? null : Object.keys(parsed.errors).sort()).toEqual(['cvc', 'expiry', 'name', 'number']);
  });

  it('refuses a card that expired last month, and takes one that expires this month', () => {
    expect(parseCard(card({ expiry: '11/26' }), now).ok).toBe(false);
    expect(parseCard(card({ expiry: '12/26' }), now).ok).toBe(true);
  });
});

describe('the test provider', () => {
  const provider = paymentProvider({});

  it('is what runs when no provider is configured, and says it is a test', () => {
    expect(provider.mode).toBe('test');
    expect(paymentProvider({ PAYMENT_PROVIDER: 'test' }).mode).toBe('test');
  });

  it('refuses to start with a provider it does not have, instead of falling back to the test one', () => {
    expect(() => paymentProvider({ PAYMENT_PROVIDER: 'stripe' })).toThrow(/stripe/);
  });

  it('accepts the paid test card and declines the declined one', async () => {
    const paid = parseCard(card(), now);
    const declined = parseCard(card({ number: TEST_CARDS.declined }), now);
    if (!paid.ok || !declined.ok) throw new Error('test cards must parse');
    const charge = { amount: 2071, currency: 'USD', key: 'k1' };
    expect(await provider.charge({ ...charge, card: paid.card })).toMatchObject({ ok: true, reference: expect.stringMatching(/^test_/) });
    expect(await provider.charge({ ...charge, card: declined.card })).toEqual({ ok: false, reason: 'declined' });
  });

  it('never takes any other card, so a real card number cannot look charged', async () => {
    const real = parseCard(card({ number: '5555 5555 5555 4444' }), now);
    if (!real.ok) throw new Error('a well-formed number must parse');
    expect(await provider.charge({ amount: 2071, currency: 'USD', key: 'k2', card: real.card })).toEqual({ ok: false, reason: 'not-a-test-card' });
  });
});
