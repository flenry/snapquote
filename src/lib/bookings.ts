/** Placing, reading, cancelling and managing Snapquote bookings. Built on the template's orders.ts pattern. */
import { demoOnly } from '@/lib/demo-only';
import { createHash, randomBytes } from 'node:crypto';
import { and, desc, eq, gt, inArray, lt, sql } from 'drizzle-orm';
import type { PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import { findJob, store } from '@/content/jobs';
import { attempts, bookingPhotos, bookings } from '@/db/schema';
import { parseCard, type CardField, type PaymentProvider } from '@/lib/payments';
import { validatePhotoBytes, type AllowedPhotoType } from '@/lib/photos';

type Db = PostgresJsDatabase<Record<string, unknown>>;
export type BookingRow = typeof bookings.$inferSelect;
export type BookingStatus = 'pending' | 'accepted' | 'declined' | 'done' | 'cancelled';
export type OwnerDecisionStatus = 'accepted' | 'declined' | 'done';

export interface BookingPhotoMeta {
  id: number;
  bookingId: number;
  promptId: string;
  promptLabel: string;
  contentType: string;
  byteSize: number;
}

export interface BookingWithPhotos extends BookingRow {
  photos: BookingPhotoMeta[];
}

/** Payment attempts one visitor may make in an hour. */
export const ATTEMPTS_PER_HOUR = 20;

export interface BookingInput {
  jobId: string;
  key: string;
  customerName: string;
  customerPhone: string;
  customerEmail: string;
  address: string;
  preferredDays: string;
  note: string;
  name: string;
  number: string;
  expiry: string;
  cvc: string;
  /** Map of promptId -> raw photo bytes (only entries where a file was supplied). */
  photos: Record<string, Uint8Array>;
}

export type BookingField =
  | CardField
  | 'customerName'
  | 'customerPhone'
  | 'customerEmail'
  | 'address'
  | 'preferredDays'
  | 'note'
  | 'booking'
  | `photo:${string}`;

export type BookingResult =
  | { ok: true; token: string }
  | { ok: false; reason: 'invalid'; errors: Partial<Record<BookingField, string>> }
  | { ok: false; reason: 'declined' | 'not-a-test-card' | 'rate-limited' | 'demo-only' };

const KEY = /^[A-Za-z0-9_-]{22,64}$/;
export const TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;

/** A fresh idempotency key for one booking form load. */
export const newCheckoutKey = () => randomBytes(18).toString('base64url');

/** A trimmed, lower-cased email address, or null when invalid. */
export function parseEmail(input: unknown): string | null {
  if (typeof input !== 'string') return null;
  const email = input.trim().toLowerCase();
  if (email.length > 254 || !/^[^\s@]+@[^\s@.]+(\.[^\s@.]+)+$/.test(email)) return null;
  return email;
}

const cleanText = (value: unknown, max: number) =>
  (typeof value === 'string' ? value : '').trim().replace(/\s+/g, ' ').slice(0, max);

const cleanMultiline = (value: unknown, max: number) =>
  (typeof value === 'string' ? value : '').trim().slice(0, max);

const salt = process.env.VISITOR_SALT ?? randomBytes(32).toString('hex');
const visitorHash = (visitor: string) => createHash('sha256').update(`${salt}:booking:${visitor}`).digest('hex');

async function allowAttempt(db: Db, visitor: string, now: Date): Promise<boolean> {
  const hash = visitorHash(visitor);
  return db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${hash}))`);
    const [recent] = await tx
      .select({ n: sql<number>`count(*)::int` })
      .from(attempts)
      .where(and(eq(attempts.visitor, hash), gt(attempts.createdAt, new Date(now.getTime() - 3_600_000))));
    if ((recent?.n ?? 0) >= ATTEMPTS_PER_HOUR) return false;
    await tx.insert(attempts).values({ visitor: hash, createdAt: now });
    await tx.delete(attempts).where(lt(attempts.createdAt, new Date(now.getTime() - 24 * 3_600_000)));
    return true;
  });
}

/**
 * Validates the job, photos, customer details and card, takes payment for the call-out fee,
 * and stores the booking and photos atomically. Sending the same checkout key twice (even at once)
 * creates one booking and charges once.
 */
export async function placeBooking(
  db: Db,
  input: BookingInput,
  visitor: string,
  provider: PaymentProvider,
  now: Date = new Date(),
): Promise<BookingResult> {
  if (demoOnly()) return { ok: false, reason: 'demo-only' };
  const job = findJob(input.jobId);
  const errors: Partial<Record<BookingField, string>> = {};

  if (!job || !KEY.test(input.key)) {
    errors.booking = 'This booking form has expired or the job is no longer available. Start again from the jobs list.';
  }

  const customerName = cleanText(input.customerName, 100);
  if (!customerName) errors.customerName = 'Enter your name.';

  const customerPhone = cleanText(input.customerPhone, 40);
  if (!customerPhone || customerPhone.replace(/\D/g, '').length < 7) {
    errors.customerPhone = 'Enter a phone number where the tradesperson can reach you.';
  }

  const customerEmail = parseEmail(input.customerEmail);
  if (!customerEmail) errors.customerEmail = 'Enter an email address like name@example.com.';

  const address = cleanText(input.address, 240);
  if (!address) errors.address = 'Enter the street address for the visit.';

  const preferredDays = cleanText(input.preferredDays, 160);
  if (!preferredDays) errors.preferredDays = 'Say which days or times work for you.';

  const note = cleanMultiline(input.note, 1000);

  const validPhotos: { promptId: string; promptLabel: string; contentType: AllowedPhotoType; byteSize: number; data: Buffer }[] = [];
  if (job) {
    for (const prompt of job.photoPrompts) {
      const raw = input.photos[prompt.id];
      if (!raw || raw.byteLength === 0) {
        if (prompt.required) {
          errors[`photo:${prompt.id}`] = `Add a photo for "${prompt.label}".`;
        }
        continue;
      }
      const checked = validatePhotoBytes(raw);
      if (!checked.ok) {
        errors[`photo:${prompt.id}`] = checked.error;
      } else {
        validPhotos.push({
          promptId: prompt.id,
          promptLabel: prompt.label,
          contentType: checked.contentType,
          byteSize: checked.byteSize,
          data: Buffer.from(raw),
        });
      }
    }
  }

  const card = parseCard(input, now);
  if (!card.ok) Object.assign(errors, card.errors);

  if (!job || !card.ok || !customerEmail || Object.keys(errors).length > 0) {
    return { ok: false, reason: 'invalid', errors };
  }

  if (!(await allowAttempt(db, visitor, now))) return { ok: false, reason: 'rate-limited' };

  return db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`checkout:${input.key}`}))`);
    const [existing] = await tx
      .select({ token: bookings.token })
      .from(bookings)
      .where(eq(bookings.checkoutKey, input.key));
    if (existing) return { ok: true, token: existing.token } as const;

    const charged = await provider.charge({
      amount: job.calloutFee,
      currency: store.currency,
      key: input.key,
      card: card.card,
    });
    if (!charged.ok) return { ok: false, reason: charged.reason } as const;

    const token = randomBytes(32).toString('base64url');
    const [inserted] = await tx
      .insert(bookings)
      .values({
        token,
        checkoutKey: input.key,
        jobId: job.id,
        jobName: job.name,
        priceMin: job.priceMin,
        priceMax: job.priceMax,
        calloutFee: job.calloutFee,
        currency: store.currency,
        customerName,
        customerPhone,
        customerEmail,
        address,
        preferredDays,
        note,
        mode: provider.mode,
        provider: provider.id,
        providerReference: charged.reference,
        status: 'pending',
        createdAt: now,
        updatedAt: now,
      })
      .returning({ id: bookings.id });

    if (validPhotos.length > 0 && inserted) {
      await tx.insert(bookingPhotos).values(
        validPhotos.map((p) => ({
          bookingId: inserted.id,
          promptId: p.promptId,
          promptLabel: p.promptLabel,
          contentType: p.contentType,
          byteSize: p.byteSize,
          data: p.data,
          createdAt: now,
        })),
      );
    }

    return { ok: true, token } as const;
  });
}

export async function getBooking(db: Db, token: string): Promise<BookingWithPhotos | null> {
  if (!TOKEN_PATTERN.test(token)) return null;
  const [row] = await db.select().from(bookings).where(eq(bookings.token, token)).limit(1);
  if (!row) return null;
  const photos = await db
    .select({
      id: bookingPhotos.id,
      bookingId: bookingPhotos.bookingId,
      promptId: bookingPhotos.promptId,
      promptLabel: bookingPhotos.promptLabel,
      contentType: bookingPhotos.contentType,
      byteSize: bookingPhotos.byteSize,
    })
    .from(bookingPhotos)
    .where(eq(bookingPhotos.bookingId, row.id))
    .orderBy(bookingPhotos.id);
  return { ...row, photos };
}

/** Customer cancels a booking while it is still pending (before the owner accepts). */
export async function cancelBooking(
  db: Db,
  token: string,
  now: Date = new Date(),
): Promise<{ ok: true } | { ok: false; reason: 'not-found' | 'cannot-cancel' }> {
  if (!TOKEN_PATTERN.test(token)) return { ok: false, reason: 'not-found' };
  const [updated] = await db
    .update(bookings)
    .set({ status: 'cancelled', updatedAt: now })
    .where(and(eq(bookings.token, token), eq(bookings.status, 'pending')))
    .returning({ id: bookings.id });
  if (updated) return { ok: true };
  const [existing] = await db
    .select({ id: bookings.id })
    .from(bookings)
    .where(eq(bookings.token, token))
    .limit(1);
  return { ok: false, reason: existing ? 'cannot-cancel' : 'not-found' };
}

/**
 * Customer permanently deletes a cancelled or declined booking and its cascaded photos.
 * Refuses deleting pending, accepted, or done bookings.
 */
export async function deleteBooking(
  db: Db,
  token: string,
): Promise<{ ok: true } | { ok: false; reason: 'not-found' | 'cannot-delete' }> {
  if (!TOKEN_PATTERN.test(token)) return { ok: false, reason: 'not-found' };
  const [deleted] = await db
    .delete(bookings)
    .where(and(eq(bookings.token, token), inArray(bookings.status, ['cancelled', 'declined'])))
    .returning({ id: bookings.id });
  if (deleted) return { ok: true };
  const [existing] = await db
    .select({ id: bookings.id })
    .from(bookings)
    .where(eq(bookings.token, token))
    .limit(1);
  return { ok: false, reason: existing ? 'cannot-delete' : 'not-found' };
}

/** Lists all bookings newest first, with their photo metadata (no bytea payload). */
export async function listBookings(db: Db): Promise<BookingWithPhotos[]> {
  const rows = await db.select().from(bookings).orderBy(desc(bookings.createdAt), desc(bookings.id));
  if (rows.length === 0) return [];
  const ids = rows.map((r) => r.id);
  const allPhotos = await db
    .select({
      id: bookingPhotos.id,
      bookingId: bookingPhotos.bookingId,
      promptId: bookingPhotos.promptId,
      promptLabel: bookingPhotos.promptLabel,
      contentType: bookingPhotos.contentType,
      byteSize: bookingPhotos.byteSize,
    })
    .from(bookingPhotos)
    .where(inArray(bookingPhotos.bookingId, ids))
    .orderBy(bookingPhotos.id);
  const byBooking = new Map<number, BookingPhotoMeta[]>();
  for (const photo of allPhotos) {
    const list = byBooking.get(photo.bookingId) ?? [];
    list.push(photo);
    byBooking.set(photo.bookingId, list);
  }
  return rows.map((r) => ({ ...r, photos: byBooking.get(r.id) ?? [] }));
}

export async function updateBookingStatus(
  db: Db,
  id: number,
  status: OwnerDecisionStatus,
  now: Date = new Date(),
): Promise<{ ok: true } | { ok: false; reason: 'not-found' }> {
  if (!Number.isInteger(id) || id <= 0) return { ok: false, reason: 'not-found' };
  const [updated] = await db
    .update(bookings)
    .set({ status, updatedAt: now })
    .where(eq(bookings.id, id))
    .returning({ id: bookings.id });
  return updated ? { ok: true } : { ok: false, reason: 'not-found' };
}

export interface StoredPhoto {
  id: number;
  bookingId: number;
  bookingToken: string;
  contentType: string;
  data: Buffer;
}

export async function getBookingPhoto(db: Db, photoId: number): Promise<StoredPhoto | null> {
  if (!Number.isInteger(photoId) || photoId <= 0) return null;
  const [row] = await db
    .select({
      id: bookingPhotos.id,
      bookingId: bookingPhotos.bookingId,
      bookingToken: bookings.token,
      contentType: bookingPhotos.contentType,
      data: bookingPhotos.data,
    })
    .from(bookingPhotos)
    .innerJoin(bookings, eq(bookings.id, bookingPhotos.bookingId))
    .where(eq(bookingPhotos.id, photoId))
    .limit(1);
  return row ?? null;
}
