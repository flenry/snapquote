/**
 * What is for sale, in one file: plans, prices, discount codes and tax. Prices are whole cents. Replace the
 * placeholders with the product's own; an order keeps a copy of the prices it was placed at, so changing them
 * here never changes an order already taken.
 */
export type Period = 'monthly' | 'yearly';

export const store = {
  currency: 'USD',
  locale: 'en-US',
  /** Charged on the price after any discount. Set rateBasisPoints to 0 where no tax applies (900 = 9%). */
  tax: { label: 'Tax (9%)', rateBasisPoints: 900 },
  periods: { monthly: 'Monthly', yearly: 'Yearly' } satisfies Record<Period, string>,
  plans: [
    { id: 'starter', name: 'Starter', note: 'for one person', points: ['The main thing', 'One project'], prices: { monthly: 900, yearly: 9000 } },
    { id: 'pro', name: 'Pro', note: 'for people who use it every day', points: ['Everything in Starter', 'Unlimited projects', 'Email support'], prices: { monthly: 1900, yearly: 19000 }, featured: true, badge: 'Most people' },
    { id: 'team', name: 'Team', note: 'up to 10 people', points: ['Everything in Pro', 'Shared workspace'], prices: { monthly: 4900, yearly: 49000 } },
  ],
  /** Codes people can type at checkout. Matched without regard to case or spaces. */
  codes: [{ code: 'SAVE10', label: '10% off', percent: 10 }],
} as const;

export type Plan = (typeof store.plans)[number];
