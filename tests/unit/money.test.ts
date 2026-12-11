import { describe, expect, it } from 'vitest';
import { findJob, store } from '@/content/jobs';
import { formatMoney, formatRange } from '@/lib/money';

describe('jobs catalog', () => {
  it('defines realistic jobs with positive ranges, call-out fees and 1 to 3 photo prompts', () => {
    expect(store.jobs.length).toBeGreaterThanOrEqual(4);
    for (const job of store.jobs) {
      expect(job.priceMin).toBeGreaterThan(0);
      expect(job.priceMax).toBeGreaterThan(job.priceMin);
      expect(job.calloutFee).toBeGreaterThan(0);
      expect(job.calloutFee).toBeLessThanOrEqual(job.priceMin);
      expect(job.photoPrompts.length).toBeGreaterThanOrEqual(1);
      expect(job.photoPrompts.length).toBeLessThanOrEqual(3);
      expect(job.photoPrompts.some((p) => p.required)).toBe(true);
      expect(findJob(job.id)).toEqual(job);
    }
    expect(findJob('unknown-job')).toBeUndefined();
  });
});

describe('formatMoney and formatRange', () => {
  it('formats cents in the store currency', () => {
    expect(formatMoney(6500)).toBe('$65.00');
    expect(formatMoney(207_100)).toBe('$2,071.00');
  });

  it('formats price ranges cleanly without trailing .00 for whole dollars', () => {
    expect(formatRange(12000, 22000)).toBe('$120–$220');
    expect(formatRange(12050, 22000)).toBe('$120.50–$220.00');
  });
});
