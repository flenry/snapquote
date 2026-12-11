import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { inArray } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/postgres-js';
import { migrate } from 'drizzle-orm/postgres-js/migrator';
import postgres from 'postgres';
import { bookingPhotos, bookings } from '@/db/schema';
import { store } from '@/content/jobs';
import { DEMO_CHECKOUT_KEYS, seedDemoBookings } from '../../scripts/demo-seed.mjs';

const url = process.env.DATABASE_URL;
const client = url ? postgres(url, { max: 4 }) : undefined;
const db = client ? drizzle(client) : undefined;

describe.skipIf(!url)('demo:seed idempotence against Postgres', () => {
  beforeAll(async () => {
    await migrate(db!, { migrationsFolder: 'drizzle' });
    await db!.delete(bookings).where(inArray(bookings.checkoutKey, DEMO_CHECKOUT_KEYS));
  });

  afterAll(async () => {
    if (db) {
      await db.delete(bookings).where(inArray(bookings.checkoutKey, DEMO_CHECKOUT_KEYS));
    }
    await client?.end();
  });

  it('inserts one pending test booking with photo per job on first run and skips all on repeat runs', async () => {
    const first = await seedDemoBookings(client!);
    expect(first).toEqual({ inserted: store.jobs.length, skipped: 0 });

    const second = await seedDemoBookings(client!);
    expect(second).toEqual({ inserted: 0, skipped: store.jobs.length });

    const rows = await db!.select().from(bookings).where(inArray(bookings.checkoutKey, DEMO_CHECKOUT_KEYS));
    expect(rows).toHaveLength(store.jobs.length);
    for (const row of rows) {
      expect(row.status).toBe('pending');
      expect(row.mode).toBe('test');
      expect(row.provider).toBe('test');
      expect(row.customerEmail).toMatch(/@example\.com$/);
    }

    const photos = await db!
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
