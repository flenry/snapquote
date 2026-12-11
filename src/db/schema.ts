import { char, check, customType, index, integer, pgTable, serial, text, timestamp } from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';

const bytea = customType<{ data: Buffer; driverData: Buffer }>({
  dataType() {
    return 'bytea';
  },
});

/**
 * Paid job bookings. Each keeps a snapshot of the job name, price range and call-out fee at the time
 * it was booked, so updating src/content/jobs.ts never changes an existing booking.
 * `mode` says whether money was taken: `test` bookings took none. No card details are stored.
 */
export const bookings = pgTable('bookings', {
  id: serial('id').primaryKey(),
  /** Confirmation address: long and random, so bookings cannot be found by guessing. */
  token: text('token').notNull().unique(),
  /** One per booking form load: submitting twice returns this booking instead of charging again. */
  checkoutKey: text('checkout_key').notNull().unique(),
  jobId: text('job_id').notNull(),
  jobName: text('job_name').notNull(),
  priceMin: integer('price_min').notNull(),
  priceMax: integer('price_max').notNull(),
  calloutFee: integer('callout_fee').notNull(),
  currency: char('currency', { length: 3 }).notNull(),
  customerName: text('customer_name').notNull(),
  customerPhone: text('customer_phone').notNull(),
  customerEmail: text('customer_email').notNull(),
  address: text('address').notNull(),
  preferredDays: text('preferred_days').notNull(),
  note: text('note').notNull(),
  mode: text('mode').notNull(),
  provider: text('provider').notNull(),
  providerReference: text('provider_reference').notNull(),
  status: text('status').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull(),
}, (t) => [
  check('bookings_mode', sql`${t.mode} in ('test', 'live')`),
  check('bookings_status', sql`${t.status} in ('pending', 'accepted', 'declined', 'done', 'cancelled')`),
  check('bookings_prices', sql`${t.calloutFee} > 0 and ${t.priceMin} > 0 and ${t.priceMax} >= ${t.priceMin}`),
  index('bookings_created_at').on(t.createdAt),
]);

/**
 * Photos attached to a booking, stored as PostgreSQL bytea so everything backs up in one store.
 * Served only to a signed-in owner or with the booking's own unguessable token.
 */
export const bookingPhotos = pgTable('booking_photos', {
  id: serial('id').primaryKey(),
  bookingId: integer('booking_id').notNull().references(() => bookings.id, { onDelete: 'cascade' }),
  promptId: text('prompt_id').notNull(),
  promptLabel: text('prompt_label').notNull(),
  contentType: text('content_type').notNull(),
  byteSize: integer('byte_size').notNull(),
  data: bytea('data').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
}, (t) => [
  check('booking_photos_type', sql`${t.contentType} in ('image/jpeg', 'image/png', 'image/webp')`),
  check('booking_photos_size', sql`${t.byteSize} > 0 and ${t.byteSize} <= 8388608`),
  index('booking_photos_booking').on(t.bookingId),
]);

/** Single trades owner password hash (scrypt), set via `pnpm owner:password`. */
export const ownerAuth = pgTable('owner_auth', {
  id: integer('id').primaryKey(),
  passwordHash: text('password_hash').notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull(),
}, (t) => [
  check('owner_auth_singleton', sql`${t.id} = 1`),
]);

/** Signed-in owner browser sessions. Stores only a SHA-256 hash of the cookie token. */
export const ownerSessions = pgTable('owner_sessions', {
  id: serial('id').primaryKey(),
  tokenHash: char('token_hash', { length: 64 }).notNull().unique(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
}, (t) => [
  index('owner_sessions_expiry').on(t.expiresAt),
]);

/** One row per rate-limited attempt (booking payment or owner sign-in). Holds a salted hash, never the raw address. */
export const attempts = pgTable('attempts', {
  id: serial('id').primaryKey(),
  visitor: char('visitor', { length: 64 }).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
}, (t) => [index('attempts_visitor_time').on(t.visitor, t.createdAt)]);
