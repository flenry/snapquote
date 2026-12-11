/** Money formatting in whole cents. */
import { store } from '@/content/jobs';

const formatter = new Intl.NumberFormat(store.locale, { style: 'currency', currency: store.currency });
const wholeFormatter = new Intl.NumberFormat(store.locale, {
  style: 'currency',
  currency: store.currency,
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

export const formatMoney = (cents: number) => formatter.format(cents / 100);

export function formatRange(minCents: number, maxCents: number): string {
  const whole = minCents % 100 === 0 && maxCents % 100 === 0;
  const fmt = whole ? wholeFormatter : formatter;
  return `${fmt.format(minCents / 100)}–${fmt.format(maxCents / 100)}`;
}
