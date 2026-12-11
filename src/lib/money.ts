/** Prices, discounts, tax and totals, in whole cents. Pure: the same inputs always give the same answer. */
import { store, type Period, type Plan } from '@/content/plans';

export interface Totals { subtotal: number; discount: number; tax: number; total: number }

/**
 * Totals for a price with a percentage off and a tax rate in basis points (900 = 9%). The discount comes off
 * first and tax is charged on what remains; each is rounded to the nearest cent once, so the parts always add up.
 */
export function totals(subtotal: number, percentOff: number, taxBasisPoints: number): Totals {
  const discount = Math.min(subtotal, Math.round((subtotal * percentOff) / 100));
  const tax = Math.round(((subtotal - discount) * taxBasisPoints) / 10_000);
  return { subtotal, discount, tax, total: subtotal - discount + tax };
}

export type CodeStatus =
  | { status: 'none' }
  | { status: 'applied'; code: string; label: string; percent: number }
  | { status: 'unknown'; code: string };

export type Quote = { ok: true; plan: Plan; period: Period; code: CodeStatus; totals: Totals } | { ok: false };

const isPeriod = (value: string): value is Period => Object.hasOwn(store.periods, value);

/** What a plan costs for a period with an optional discount code; `ok: false` when the plan or period is not sold. */
export function quote(planId: string, period: string, codeInput: string): Quote {
  const plan = store.plans.find((p) => p.id === planId);
  if (!plan || !isPeriod(period)) return { ok: false };
  const typed = codeInput.replace(/\s+/g, '').toUpperCase().slice(0, 40);
  const known = store.codes.find((c) => c.code === typed);
  const code: CodeStatus = !typed ? { status: 'none' } : known ? { status: 'applied', code: known.code, label: known.label, percent: known.percent } : { status: 'unknown', code: typed };
  return { ok: true, plan, period, code, totals: totals(plan.prices[period], code.status === 'applied' ? code.percent : 0, store.tax.rateBasisPoints) };
}

const formatter = new Intl.NumberFormat(store.locale, { style: 'currency', currency: store.currency });
export const formatMoney = (cents: number) => formatter.format(cents / 100);

/**
 * What paying yearly saves against twelve monthly payments: the yearly price as a monthly figure, the money saved,
 * and the months saved when that is a whole number. Null when yearly saves nothing.
 */
export function yearlySavings(prices: { monthly: number; yearly: number }): { perMonth: number; saved: number; monthsSaved: number | null } | null {
  const saved = prices.monthly * 12 - prices.yearly;
  if (saved <= 0) return null;
  return { perMonth: Math.round(prices.yearly / 12), saved, monthsSaved: saved % prices.monthly === 0 ? saved / prices.monthly : null };
}

/**
 * "$190.00 a year, $15.83 a month, save 2 months", or "save $5.00" when the saving is not whole months. Without
 * the year (where the yearly price is already shown large): "$15.83 a month, save 2 months".
 */
export function describeYearly(prices: { monthly: number; yearly: number }, { year = true } = {}): string {
  const s = yearlySavings(prices);
  const parts = year ? [`${formatMoney(prices.yearly)} a year`] : [];
  if (s) parts.push(`${formatMoney(s.perMonth)} a month`, s.monthsSaved ? `save ${s.monthsSaved} month${s.monthsSaved === 1 ? '' : 's'}` : `save ${formatMoney(s.saved)}`);
  return parts.join(', ') || 'a year';
}
