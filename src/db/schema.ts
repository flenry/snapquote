import { char, check, index, integer, pgTable, serial, text, timestamp } from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';

/**
 * Paid orders. Each keeps the prices it was placed at, so changing src/content/plans.ts never changes an order
 * already taken. `mode` says whether money was taken: `test` orders were paid with a test card and took none.
 * No card details are stored, only the provider's reference.
 */
export const orders = pgTable('orders', {
  id: serial('id').primaryKey(),
  /** The receipt's address: long and random, so receipts cannot be found by guessing. */
  token: text('token').notNull().unique(),
  /** One per checkout page: sending the same checkout again returns this order instead of charging again. */
  checkoutKey: text('checkout_key').notNull().unique(),
  planId: text('plan_id').notNull(),
  planName: text('plan_name').notNull(),
  period: text('period').notNull(),
  currency: char('currency', { length: 3 }).notNull(),
  subtotal: integer('subtotal').notNull(),
  discount: integer('discount').notNull(),
  discountCode: text('discount_code'),
  tax: integer('tax').notNull(),
  total: integer('total').notNull(),
  email: text('email').notNull(),
  mode: text('mode').notNull(),
  provider: text('provider').notNull(),
  providerReference: text('provider_reference').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
}, (t) => [
  check('orders_mode', sql`${t.mode} in ('test', 'live')`),
  check('orders_total_adds_up', sql`${t.total} = ${t.subtotal} - ${t.discount} + ${t.tax} and ${t.discount} between 0 and ${t.subtotal} and ${t.tax} >= 0`),
]);

/** One row per payment attempt, for the hourly limit. Holds a hash of the visitor's address, never the address. */
export const attempts = pgTable('attempts', {
  id: serial('id').primaryKey(),
  visitor: char('visitor', { length: 64 }).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
}, (t) => [index('attempts_visitor_time').on(t.visitor, t.createdAt)]);
