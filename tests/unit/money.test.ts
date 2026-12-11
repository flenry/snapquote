import { describe, expect, it } from 'vitest';
import { store } from '@/content/plans';
import { describeYearly, formatMoney, quote, totals, yearlySavings } from '@/lib/money';

/** A small seeded generator, so a failing case can be replayed from its seed. */
function random(seed: number) {
  let state = seed >>> 0;
  return (max: number) => { state = (state * 1664525 + 1013904223) >>> 0; return state % (max + 1); };
}

describe('totals', () => {
  it('holds its invariants for any price, discount and tax rate (seeded, 5,000 cases)', () => {
    const next = random(20261206);
    for (let i = 0; i < 5000; i++) {
      const subtotal = next(i % 10 === 0 ? 100 : 100_000_000);
      const percent = next(100);
      const taxBasisPoints = next(5000);
      const t = totals(subtotal, percent, taxBasisPoints);
      const where = JSON.stringify({ i, subtotal, percent, taxBasisPoints, t });
      for (const value of Object.values(t)) expect(Number.isSafeInteger(value) && value >= 0, where).toBe(true);
      expect(t.discount, where).toBeLessThanOrEqual(subtotal);
      expect(t.total, where).toBe(subtotal - t.discount + t.tax);
      // Tax is charged on what is paid after the discount, never on the discount itself.
      expect(Math.abs(t.tax - ((subtotal - t.discount) * taxBasisPoints) / 10_000), where).toBeLessThanOrEqual(0.5);
      expect(totals(subtotal, percent, taxBasisPoints), where).toEqual(t);
    }
  });

  it('gives nothing off at 0% and everything off at 100%', () => {
    expect(totals(1900, 0, 900)).toEqual({ subtotal: 1900, discount: 0, tax: 171, total: 2071 });
    expect(totals(1900, 100, 900)).toEqual({ subtotal: 1900, discount: 1900, tax: 0, total: 0 });
  });
});

describe('quote', () => {
  it('prices every plan for both periods, and a year costs less than twelve months', () => {
    for (const plan of store.plans) {
      const monthly = quote(plan.id, 'monthly', '');
      const yearly = quote(plan.id, 'yearly', '');
      expect(monthly.ok && yearly.ok, plan.id).toBe(true);
      if (monthly.ok && yearly.ok) expect(yearly.totals.subtotal).toBeLessThan(monthly.totals.subtotal * 12);
    }
  });

  it('applies a known code whatever its case and spacing, and says when a code is not known', () => {
    const [code] = store.codes;
    const applied = quote(store.plans[0]!.id, 'monthly', `  ${code!.code.toLowerCase()} `);
    expect(applied.ok && applied.code).toEqual({ status: 'applied', code: code!.code, label: code!.label, percent: code!.percent });
    const unknown = quote(store.plans[0]!.id, 'monthly', 'NOT-A-CODE');
    expect(unknown.ok && unknown.code).toEqual({ status: 'unknown', code: 'NOT-A-CODE' });
    expect(unknown.ok && unknown.totals.discount).toBe(0);
  });

  it('refuses a plan or period that does not exist', () => {
    expect(quote('nope', 'monthly', '')).toEqual({ ok: false });
    expect(quote(store.plans[0]!.id, 'weekly', '')).toEqual({ ok: false });
  });
});

describe('yearlySavings', () => {
  // The reason to pick yearly, said in money and months (the coordinator's ask, 6 Dec).
  it('says what a year costs a month and how many months it saves', () => {
    expect(yearlySavings({ monthly: 1900, yearly: 19000 })).toEqual({ perMonth: 1583, saved: 3800, monthsSaved: 2 });
    expect(yearlySavings({ monthly: 1000, yearly: 11000 })).toEqual({ perMonth: 917, saved: 1000, monthsSaved: 1 });
  });

  it('gives whole months only when the saving is whole months, and nothing when yearly saves nothing', () => {
    expect(yearlySavings({ monthly: 1000, yearly: 11500 })).toEqual({ perMonth: 958, saved: 500, monthsSaved: null });
    expect(yearlySavings({ monthly: 1000, yearly: 12000 })).toBeNull();
    expect(yearlySavings({ monthly: 1000, yearly: 13000 })).toBeNull();
  });

  it('reads as one line', () => {
    expect(describeYearly({ monthly: 1900, yearly: 19000 })).toBe(`${formatMoney(19000)} a year, ${formatMoney(1583)} a month, save 2 months`);
    expect(describeYearly({ monthly: 1000, yearly: 11500 })).toBe(`${formatMoney(11500)} a year, ${formatMoney(958)} a month, save ${formatMoney(500)}`);
    expect(describeYearly({ monthly: 1900, yearly: 19000 }, { year: false })).toBe(`${formatMoney(1583)} a month, save 2 months`);
  });

  it('describes every plan as saving something', () => {
    for (const plan of store.plans) expect(yearlySavings(plan.prices), plan.id).not.toBeNull();
  });
});

describe('formatMoney', () => {
  it('shows cents in the store currency', () => {
    expect(formatMoney(207_100)).toBe(new Intl.NumberFormat(store.locale, { style: 'currency', currency: store.currency }).format(2071));
  });
});
