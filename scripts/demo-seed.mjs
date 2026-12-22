#!/usr/bin/env node
/**
 * Idempotently seeds one pending test booking per job with its sample photo from demo/photos/.
 * Usage: DATABASE_URL=... pnpm demo:seed
 * Inside the runtime container: node scripts/demo-seed.mjs
 */
import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import DEMO_BOOKINGS from '../demo/bookings.json' with { type: 'json' };
import postgres from 'postgres';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

export const DEMO_CHECKOUT_KEYS = DEMO_BOOKINGS.map((b) => b.checkoutKey);

export async function seedDemoBookings(sql, { photosDir = resolve(ROOT, 'demo/photos'), now = new Date() } = {}) {
  let inserted = 0;
  let skipped = 0;

  for (const item of DEMO_BOOKINGS) {
    const photoBytes = readFileSync(resolve(photosDir, `${item.jobId}.jpg`));
    const createdAt = new Date(now.getTime() - item.offsetMinutes * 60_000).toISOString();
    const token = randomBytes(32).toString('base64url');
    const providerReference = `test_demo_${item.jobId}`;

    const didInsert = await sql.begin(async (tx) => {
      const [row] = await tx`
        insert into bookings (
          token, checkout_key, job_id, job_name, price_min, price_max, callout_fee, currency,
          customer_name, customer_phone, customer_email, address, preferred_days, note,
          mode, provider, provider_reference, status, created_at, updated_at
        ) values (
          ${token}, ${item.checkoutKey}, ${item.jobId}, ${item.jobName}, ${item.priceMin}, ${item.priceMax},
          ${item.calloutFee}, 'USD', ${item.customerName}, ${item.customerPhone}, ${item.customerEmail},
          ${item.address}, ${item.preferredDays}, ${item.note},
          'test', 'test', ${providerReference}, 'pending', ${createdAt}, ${createdAt}
        )
        on conflict (checkout_key) do nothing
        returning id
      `;
      if (!row) return false;

      await tx`
        insert into booking_photos (
          booking_id, prompt_id, prompt_label, content_type, byte_size, data, created_at
        ) values (
          ${row.id}, ${item.promptId}, ${item.promptLabel}, 'image/jpeg', ${photoBytes.byteLength}, ${photoBytes}, ${createdAt}
        )
      `;
      return true;
    });

    if (didInsert) inserted += 1;
    else skipped += 1;
  }

  return { inserted, skipped };
}

const isMain = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const url = process.env.DATABASE_URL;
  if (!url) {
    process.stderr.write('DATABASE_URL is required.\n');
    process.exit(1);
  }
  const sql = postgres(url, { max: 1, connect_timeout: 5 });
  try {
    const { inserted, skipped } = await seedDemoBookings(sql);
    process.stdout.write(`Demo seed complete: ${inserted} inserted, ${skipped} skipped.\n`);
  } finally {
    await sql.end();
  }
}
