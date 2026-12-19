import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { eq } from 'drizzle-orm';
import { bookAction } from '@/app/book/actions';
import { attempts, bookingPhotos, bookings } from '@/db/schema';
import { store } from '@/content/jobs';
import {
  ATTEMPTS_PER_HOUR,
  cancelBooking,
  deleteBooking,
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
import { createTempDb, type TempDb } from './temp-db';

const url = process.env.DATABASE_URL;

// Real minimal decodable 1x1 JPEG and 1x1 PNG images.
const JPEG = Buffer.from(
  '/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=',
  'base64',
);
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64',
);

let n = 0;
const unique = () => `${process.pid}-${Date.now()}-${n++}`;
const job = store.jobs[0]!; // outlet-or-switch: 1 required photo (outlet-plate), 1 optional (breaker-panel)

const input = (overrides: Partial<BookingInput> = {}): BookingInput => ({
  jobId: job.id,
  key: newCheckoutKey(),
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

describe.skipIf(!url)('bookings against Postgres', () => {
  let temp: TempDb;
  const rows = async (key: string) => temp.db.select().from(bookings).where(eq(bookings.checkoutKey, key));

  beforeAll(async () => {
    temp = await createTempDb(url!);
  });

  afterAll(async () => {
    await temp?.cleanup();
  });

  it('blocks demo submissions before reading multipart fields or returning an existing booking', async () => {
    const prior = input();
    expect((await placeBooking(temp.db, prior, unique(), testProvider)).ok).toBe(true);
    const snapshot = async () => JSON.stringify([
      await temp.db.select().from(bookings),
      await temp.db.select().from(bookingPhotos),
      await temp.db.select().from(attempts),
    ]);
    const before = await snapshot();
    const { provider, charges } = counting(testProvider);
    const fresh = input();
    const form = new FormData();
    for (const [key, value] of Object.entries(fresh)) {
      if (typeof value === 'string') form.set(key, value);
    }
    form.set('SNAPQUOTE_DEMO_ONLY', '0');
    form.set(`photo:${job.photoPrompts[0]!.id}`, new File([JPEG], 'sample.jpg', { type: 'image/jpeg' }));
    const read = vi.spyOn(form, 'get');
    try {
      for (const mode of ['1', 'unexpected', '']) {
        vi.stubEnv('SNAPQUOTE_DEMO_ONLY', mode);
        for (const data of [fresh, prior, fresh]) {
          const result = await placeBooking(temp.db, data, unique(), provider);
          expect(result.ok).toBe(false);
          expect(result).toEqual({ ok: false, reason: 'demo-only' });
        }
        expect(await bookAction({}, form)).toEqual({ reason: 'demo-only' });
        expect(read.mock.calls.length).toBe(0);
        expect(charges()).toBe(0);
        expect((await snapshot()) === before).toBe(true);
      }
      vi.stubEnv('SNAPQUOTE_DEMO_ONLY', '0');
      expect((await placeBooking(temp.db, fresh, unique(), provider)).ok).toBe(true);
      expect(charges()).toBe(1);
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it('stores a paid booking with job snapshot, photos, pending status, test mode, and no card digits', async () => {
    const data = input({
      photos: {
        [job.photoPrompts[0]!.id]: JPEG,
        [job.photoPrompts[1]!.id]: PNG,
      },
    });
    const result = await placeBooking(temp.db, data, unique(), testProvider);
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

    const found = await getBooking(temp.db, result.token);
    expect(found?.id).toBe(row!.id);
    expect(found?.photos).toHaveLength(2);
    expect(found?.photos.map((p) => p.contentType)).toEqual(['image/jpeg', 'image/png']);

    const photo = await getBookingPhoto(temp.db, found!.photos[0]!.id);
    expect(photo?.bookingToken).toBe(result.token);
    expect(photo?.contentType).toBe('image/jpeg');
    expect(Buffer.compare(photo!.data, JPEG)).toBe(0);
  });

  it('creates one booking and charges once when submitted concurrently with the same checkout key', async () => {
    const { provider, charges } = counting(testProvider);
    const data = input();
    const results = await Promise.all([1, 2, 3].map(() => placeBooking(temp.db, data, unique(), provider)));
    const tokens = new Set(results.map((r) => (r.ok ? r.token : r.reason)));
    expect(tokens.size).toBe(1);
    expect((await rows(data.key)).length).toBe(1);
    const again = await placeBooking(temp.db, data, unique(), provider);
    expect(again).toEqual(results[0]);
    expect(charges()).toBe(1);
  });

  it('refuses missing required photos, bad photo types, wrong contact fields, and declined cards without storing anything', async () => {
    const missingPhoto = await placeBooking(temp.db, input({ photos: {} }), unique(), testProvider);
    expect(missingPhoto.ok).toBe(false);
    if (!missingPhoto.ok && missingPhoto.reason === 'invalid') {
      expect(missingPhoto.errors[`photo:${job.photoPrompts[0]!.id}`]).toMatch(/required|photo/i);
    }

    const badPhoto = await placeBooking(
      temp.db,
      input({ photos: { [job.photoPrompts[0]!.id]: Buffer.from('not-an-image') } }),
      unique(),
      testProvider,
    );
    expect(badPhoto.ok).toBe(false);
    if (!badPhoto.ok && badPhoto.reason === 'invalid') {
      expect(badPhoto.errors[`photo:${job.photoPrompts[0]!.id}`]).toMatch(/JPEG, PNG or WebP/i);
    }

    const badContact = await placeBooking(
      temp.db,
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
    const declined = await placeBooking(temp.db, declinedData, unique(), testProvider);
    expect(declined).toEqual({ ok: false, reason: 'declined' });
    expect((await rows(declinedData.key)).length).toBe(0);
    const storedPhotos = await temp.db.select().from(bookingPhotos).where(eq(bookingPhotos.bookingId, -1));
    expect(storedPhotos).toHaveLength(0);
  });

  it('lets a customer cancel a pending booking, and blocks cancelling once the owner accepts', async () => {
    const first = await placeBooking(temp.db, input(), unique(), testProvider);
    if (!first.ok) throw new Error('first booking failed');
    const cancelled = await cancelBooking(temp.db, first.token);
    expect(cancelled).toEqual({ ok: true });
    expect((await getBooking(temp.db, first.token))?.status).toBe('cancelled');
    expect(await cancelBooking(temp.db, first.token)).toEqual({ ok: false, reason: 'cannot-cancel' });

    const second = await placeBooking(temp.db, input(), unique(), testProvider);
    if (!second.ok) throw new Error('second booking failed');
    const found = await getBooking(temp.db, second.token);
    expect(await updateBookingStatus(temp.db, found!.id, 'accepted')).toEqual({ ok: true });
    expect(await cancelBooking(temp.db, second.token)).toEqual({ ok: false, reason: 'cannot-cancel' });
    expect((await getBooking(temp.db, second.token))?.status).toBe('accepted');

    expect(await updateBookingStatus(temp.db, found!.id, 'done')).toEqual({ ok: true });
    expect((await getBooking(temp.db, second.token))?.status).toBe('done');
  });

  it('deletes a cancelled or declined booking and its photos, and refuses deleting pending, accepted or done bookings', async () => {
    const b1 = await placeBooking(temp.db, input(), unique(), testProvider);
    if (!b1.ok) throw new Error('b1 failed');
    const b1Loaded = await getBooking(temp.db, b1.token);
    const b1PhotoId = b1Loaded!.photos[0]!.id;

    // Cannot delete while pending.
    expect(await deleteBooking(temp.db, b1.token)).toEqual({ ok: false, reason: 'cannot-delete' });

    // Cancel -> can delete, cascades to photos.
    expect(await cancelBooking(temp.db, b1.token)).toEqual({ ok: true });
    expect(await deleteBooking(temp.db, b1.token)).toEqual({ ok: true });
    expect(await getBooking(temp.db, b1.token)).toBeNull();
    expect(await getBookingPhoto(temp.db, b1PhotoId)).toBeNull();
    expect(await deleteBooking(temp.db, b1.token)).toEqual({ ok: false, reason: 'not-found' });

    // Declined -> can delete; accepted/done -> cannot delete.
    const b2 = await placeBooking(temp.db, input(), unique(), testProvider);
    if (!b2.ok) throw new Error('b2 failed');
    const b2Loaded = await getBooking(temp.db, b2.token);
    const b2PhotoId = b2Loaded!.photos[0]!.id;
    expect(await updateBookingStatus(temp.db, b2Loaded!.id, 'accepted')).toEqual({ ok: true });
    expect(await deleteBooking(temp.db, b2.token)).toEqual({ ok: false, reason: 'cannot-delete' });
    expect(await updateBookingStatus(temp.db, b2Loaded!.id, 'done')).toEqual({ ok: true });
    expect(await deleteBooking(temp.db, b2.token)).toEqual({ ok: false, reason: 'cannot-delete' });
    expect(await updateBookingStatus(temp.db, b2Loaded!.id, 'declined')).toEqual({ ok: true });
    expect(await deleteBooking(temp.db, b2.token)).toEqual({ ok: true });
    expect(await getBooking(temp.db, b2.token)).toBeNull();
    expect(await getBookingPhoto(temp.db, b2PhotoId)).toBeNull();
  });

  it('lists bookings newest first for the owner', async () => {
    const t1 = new Date('2026-12-11T10:00:00Z');
    const t2 = new Date('2026-12-11T11:00:00Z');
    const b1 = await placeBooking(temp.db, input({ customerName: 'Earlier Customer' }), unique(), testProvider, t1);
    const b2 = await placeBooking(temp.db, input({ customerName: 'Newer Customer' }), unique(), testProvider, t2);
    if (!b1.ok || !b2.ok) throw new Error('bookings failed');
    const all = await listBookings(temp.db);
    const idx1 = all.findIndex((b) => b.token === b1.token);
    const idx2 = all.findIndex((b) => b.token === b2.token);
    expect(idx2).toBeGreaterThanOrEqual(0);
    expect(idx1).toBeGreaterThan(idx2);
  });

  it(`enforces ${ATTEMPTS_PER_HOUR} payment attempts per hour per visitor`, async () => {
    const visitor = unique();
    const start = new Date('2027-02-01T10:00:00Z');
    for (let i = 0; i < ATTEMPTS_PER_HOUR; i++) {
      const res = await placeBooking(temp.db, input({ number: TEST_CARDS.declined }), visitor, testProvider, new Date(start.getTime() + i * 1000));
      expect(res).toEqual({ ok: false, reason: 'declined' });
    }
    expect(await placeBooking(temp.db, input(), visitor, testProvider, new Date(start.getTime() + 60_000))).toEqual({ ok: false, reason: 'rate-limited' });
    expect((await placeBooking(temp.db, input(), unique(), testProvider, new Date(start.getTime() + 60_000))).ok).toBe(true);
  });

  it('returns null for unknown or malformed booking tokens', async () => {
    expect(await getBooking(temp.db, 'x'.repeat(43))).toBeNull();
    expect(await getBooking(temp.db, '../../etc')).toBeNull();
  });
});
