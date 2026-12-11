import { createHash } from 'node:crypto';
import type { PaymentProvider } from './index';

/** The only cards test mode takes. Any other number is refused, so a real card can never look charged. */
export const TEST_CARDS = { paid: '4242424242424242', declined: '4000000000000002' } as const;

/** Takes no money. Its reference is derived from the charge key, so retrying a charge gives the same answer. */
export const testProvider: PaymentProvider = {
  id: 'test',
  mode: 'test',
  async charge({ key, card }) {
    if (card.number === TEST_CARDS.declined) return { ok: false, reason: 'declined' };
    if (card.number !== TEST_CARDS.paid) return { ok: false, reason: 'not-a-test-card' };
    return { ok: true, reference: `test_${createHash('sha256').update(key).digest('hex').slice(0, 24)}` };
  },
};
