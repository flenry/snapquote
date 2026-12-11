import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { inArray } from 'drizzle-orm';
import { bookingPhotos, bookings } from '@/db/schema';
import { store } from '@/content/jobs';
import { DEMO_CHECKOUT_KEYS, seedDemoBookings } from '../../scripts/demo-seed.mjs';
import { createTempDb, type TempDb } from './temp-db';

const url = process.env.DATABASE_URL;

describe.skipIf(!url)('demo:seed idempotence against Postgres', () => {
  let temp: TempDb;

  beforeAll(async () => {
    temp = await createTempDb(url!);
  });

  afterAll(async () => {
    await temp?.cleanup();
  });

  it('inserts one pending test booking with photo per job on first run and skips all on repeat runs', async () => {
    const first = await seedDemoBookings(temp.client);
    expect(first).toEqual({ inserted: store.jobs.length, skipped: 0 });

    const second = await seedDemoBookings(temp.client);
    expect(second).toEqual({ inserted: 0, skipped: store.jobs.length });

    const rows = await temp.db.select().from(bookings).where(inArray(bookings.checkoutKey, DEMO_CHECKOUT_KEYS));
    expect(rows).toHaveLength(store.jobs.length);
    for (const row of rows) {
      expect(row.status).toBe('pending');
      expect(row.mode).toBe('test');
      expect(row.provider).toBe('test');
      expect(row.customerEmail).toMatch(/@example\.com$/);
    }

    const photos = await temp.db
      .select()
      .from(bookingPhotos)
      .where(inArray(bookingPhotos.bookingId, rows.map((r) => r.id)));
    expect(photos).toHaveLength(store.jobs.length);
    for (const photo of photos) {
      expect(photo.contentType).toBe('image/jpeg');
      expect(photo.byteSize).toBeGreaterThan(10_000);
    }
  });
});
