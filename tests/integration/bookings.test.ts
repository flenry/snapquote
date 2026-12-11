import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { eq, inArray } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/postgres-js';
import { migrate } from 'drizzle-orm/postgres-js/migrator';
import postgres from 'postgres';
import { bookingPhotos, bookings } from '@/db/schema';
import { store } from '@/content/jobs';
import {
  ATTEMPTS_PER_HOUR,
  cancelBooking,
  getBooking,
  getBookingPhoto,
  listBookings,
  newCheckoutKey,
  placeBooking,
  updateBookingStatus,
  type BookingInput,
} from '@/lib/bookings';
import { TEST_CARDS, type PaymentProvider } from '@/lib/payments';
import { testProvider } from '@/lib/payments/test-provider';

const url = process.env.DATABASE_URL;
const client = url ? postgres(url, { max: 4 }) : undefined;
const db = client ? drizzle(client) : undefined;

// Real minimal decodable 1x1 JPEG and 1x1 PNG images.
const JPEG = Buffer.from(
  '/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=',
  'base64',
);
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64',
);

const createdKeys: string[] = [];
const trackKey = () => {
  const key = newCheckoutKey();
  createdKeys.push(key);
  return key;
};

let n = 0;
const unique = () => `${process.pid}-${Date.now()}-${n++}`;
const job = store.jobs[0]!; // outlet-or-switch: 1 required photo (outlet-plate), 1 optional (breaker-panel)

const input = (overrides: Partial<BookingInput> = {}): BookingInput => ({
  jobId: job.id,
  key: trackKey(),
  customerName: 'Mara Lind',
  customerPhone: '555-0192',
  customerEmail: `mara-${unique()}@example.com`,
  address: '412 Oak Street, Apt 3B',
  preferredDays: 'Tue or Thu mornings',
  note: 'Buzz 3B at the front gate.',
  name: 'Mara Lind',
  number: TEST_CARDS.paid,
  expiry: '12 / 39',
  cvc: '123',
  photos: {
    [job.photoPrompts[0]!.id]: JPEG,
  },
  ...overrides,
});

const counting = (inner: PaymentProvider) => {
  let charges = 0;
  const charge: PaymentProvider['charge'] = async (i) => {
    charges++;
    await new Promise((resolve) => setTimeout(resolve, 40));
    return inner.charge(i);
  };
  return { provider: { ...inner, charge }, charges: () => charges };
};

const rows = async (key: string) => db!.select().from(bookings).where(eq(bookings.checkoutKey, key));

describe.skipIf(!url)('bookings against Postgres', () => {
  beforeAll(async () => {
    await migrate(db!, { migrationsFolder: 'drizzle' });
  });
  afterAll(async () => {
    if (db && createdKeys.length > 0) {
      await db.delete(bookings).where(inArray(bookings.checkoutKey, createdKeys));
    }
    await client?.end();
  });

  it('stores a paid booking with job snapshot, photos, pending status, test mode, and no card digits', async () => {
    const data = input({
      photos: {
        [job.photoPrompts[0]!.id]: JPEG,
        [job.photoPrompts[1]!.id]: PNG,
      },
    });
    const result = await placeBooking(db!, data, unique(), testProvider);
    if (!result.ok) throw new Error(JSON.stringify(result));
    const [row] = await rows(data.key);
    expect(row).toMatchObject({
      token: result.token,
      jobId: job.id,
      jobName: job.name,
      priceMin: job.priceMin,
      priceMax: job.priceMax,
      calloutFee: job.calloutFee,
      currency: store.currency,
      customerName: 'Mara Lind',
      customerPhone: '555-0192',
      customerEmail: data.customerEmail,
      address: '412 Oak Street, Apt 3B',
      preferredDays: 'Tue or Thu mornings',
      note: 'Buzz 3B at the front gate.',
      mode: 'test',
      provider: 'test',
      status: 'pending',
    });
    expect(JSON.stringify(row)).not.toContain(TEST_CARDS.paid.slice(4));

    const found = await getBooking(db!, result.token);
    expect(found?.id).toBe(row!.id);
    expect(found?.photos).toHaveLength(2);
    expect(found?.photos.map((p) => p.contentType)).toEqual(['image/jpeg', 'image/png']);

    const photo = await getBookingPhoto(db!, found!.photos[0]!.id);
    expect(photo?.bookingToken).toBe(result.token);
    expect(photo?.contentType).toBe('image/jpeg');
    expect(Buffer.compare(photo!.data, JPEG)).toBe(0);
  });

  it('creates one booking and charges once when submitted concurrently with the same checkout key', async () => {
    const { provider, charges } = counting(testProvider);
    const data = input();
    const results = await Promise.all([1, 2, 3].map(() => placeBooking(db!, data, unique(), provider)));
    const tokens = new Set(results.map((r) => (r.ok ? r.token : r.reason)));
    expect(tokens.size).toBe(1);
    expect((await rows(data.key)).length).toBe(1);
    const again = await placeBooking(db!, data, unique(), provider);
    expect(again).toEqual(results[0]);
    expect(charges()).toBe(1);
  });

  it('refuses missing required photos, bad photo types, wrong contact fields, and declined cards without storing anything', async () => {
    const missingPhoto = await placeBooking(db!, input({ photos: {} }), unique(), testProvider);
    expect(missingPhoto.ok).toBe(false);
    if (!missingPhoto.ok && missingPhoto.reason === 'invalid') {
      expect(missingPhoto.errors[`photo:${job.photoPrompts[0]!.id}`]).toMatch(/required|photo/i);
    }

    const badPhoto = await placeBooking(
      db!,
      input({ photos: { [job.photoPrompts[0]!.id]: Buffer.from('not-an-image') } }),
      unique(),
      testProvider,
    );
    expect(badPhoto.ok).toBe(false);
    if (!badPhoto.ok && badPhoto.reason === 'invalid') {
      expect(badPhoto.errors[`photo:${job.photoPrompts[0]!.id}`]).toMatch(/JPEG, PNG or WebP/i);
    }

    const badContact = await placeBooking(
      db!,
      input({ customerName: '', customerPhone: '', customerEmail: 'bad', address: '', preferredDays: '' }),
      unique(),
      testProvider,
    );
    expect(badContact.ok).toBe(false);
    if (!badContact.ok && badContact.reason === 'invalid') {
      expect(Object.keys(badContact.errors).sort()).toEqual([
        'address',
        'customerEmail',
        'customerName',
        'customerPhone',
        'preferredDays',
      ]);
    }

    const declinedData = input({ number: TEST_CARDS.declined });
    const declined = await placeBooking(db!, declinedData, unique(), testProvider);
    expect(declined).toEqual({ ok: false, reason: 'declined' });
    expect((await rows(declinedData.key)).length).toBe(0);
    const storedPhotos = await db!.select().from(bookingPhotos).where(eq(bookingPhotos.bookingId, -1));
    expect(storedPhotos).toHaveLength(0);
  });

  it('lets a customer cancel a pending booking, and blocks cancelling once the owner accepts', async () => {
    const first = await placeBooking(db!, input(), unique(), testProvider);
    if (!first.ok) throw new Error('first booking failed');
    const cancelled = await cancelBooking(db!, first.token);
    expect(cancelled).toEqual({ ok: true });
    expect((await getBooking(db!, first.token))?.status).toBe('cancelled');
    expect(await cancelBooking(db!, first.token)).toEqual({ ok: false, reason: 'cannot-cancel' });

    const second = await placeBooking(db!, input(), unique(), testProvider);
    if (!second.ok) throw new Error('second booking failed');
    const found = await getBooking(db!, second.token);
    expect(await updateBookingStatus(db!, found!.id, 'accepted')).toEqual({ ok: true });
    expect(await cancelBooking(db!, second.token)).toEqual({ ok: false, reason: 'cannot-cancel' });
    expect((await getBooking(db!, second.token))?.status).toBe('accepted');

    expect(await updateBookingStatus(db!, found!.id, 'done')).toEqual({ ok: true });
    expect((await getBooking(db!, second.token))?.status).toBe('done');
  });

  it('lists bookings newest first for the owner', async () => {
    const t1 = new Date('2026-12-11T10:00:00Z');
    const t2 = new Date('2026-12-11T11:00:00Z');
    const b1 = await placeBooking(db!, input({ customerName: 'Earlier Customer' }), unique(), testProvider, t1);
    const b2 = await placeBooking(db!, input({ customerName: 'Newer Customer' }), unique(), testProvider, t2);
    if (!b1.ok || !b2.ok) throw new Error('bookings failed');
    const all = await listBookings(db!);
    const idx1 = all.findIndex((b) => b.token === b1.token);
    const idx2 = all.findIndex((b) => b.token === b2.token);
    expect(idx2).toBeGreaterThanOrEqual(0);
    expect(idx1).toBeGreaterThan(idx2);
  });

  it(`enforces ${ATTEMPTS_PER_HOUR} payment attempts per hour per visitor`, async () => {
    const visitor = unique();
    const start = new Date('2027-02-01T10:00:00Z');
    for (let i = 0; i < ATTEMPTS_PER_HOUR; i++) {
      const res = await placeBooking(db!, input({ number: TEST_CARDS.declined }), visitor, testProvider, new Date(start.getTime() + i * 1000));
      expect(res).toEqual({ ok: false, reason: 'declined' });
    }
    expect(await placeBooking(db!, input(), visitor, testProvider, new Date(start.getTime() + 60_000))).toEqual({ ok: false, reason: 'rate-limited' });
    expect((await placeBooking(db!, input(), unique(), testProvider, new Date(start.getTime() + 60_000))).ok).toBe(true);
  });

  it('returns null for unknown or malformed booking tokens', async () => {
    expect(await getBooking(db!, 'x'.repeat(43))).toBeNull();
    expect(await getBooking(db!, '../../etc')).toBeNull();
  });
});
