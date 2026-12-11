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
import postgres from 'postgres';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

const DEMO_BOOKINGS = [
  {
    checkoutKey: 'demo-seed-v1-outlet-or-switch',
    jobId: 'outlet-or-switch',
    jobName: 'Outlet or switch repair',
    priceMin: 12000,
    priceMax: 22000,
    calloutFee: 6500,
    promptId: 'outlet-plate',
    promptLabel: 'Photo of the outlet or switch',
    customerName: 'Alex Rivera (Demo)',
    customerPhone: '555-0101',
    customerEmail: 'demo-outlet@example.com',
    address: '101 Example Street, Apt 2A',
    preferredDays: 'Weekday mornings',
    note: 'Kitchen wall outlet feels loose when plugging in the kettle.',
    offsetMinutes: 45,
  },
  {
    checkoutKey: 'demo-seed-v1-ceiling-fan-or-light',
    jobId: 'ceiling-fan-or-light',
    jobName: 'Ceiling fan or light fixture',
    priceMin: 16000,
    priceMax: 32000,
    calloutFee: 7500,
    promptId: 'ceiling-spot',
    promptLabel: 'Photo of the ceiling mounting spot',
    customerName: 'Priya Nair (Demo)',
    customerPhone: '555-0102',
    customerEmail: 'demo-fan@example.com',
    address: '204 Sample Avenue',
    preferredDays: 'Tue or Thu after 2pm',
    note: 'Replacing an older dining pendant on a 9 ft ceiling.',
    offsetMinutes: 35,
  },
  {
    checkoutKey: 'demo-seed-v1-breaker-or-panel-check',
    jobId: 'breaker-or-panel-check',
    jobName: 'Tripping breaker check',
    priceMin: 15000,
    priceMax: 35000,
    calloutFee: 8500,
    promptId: 'fuse-box',
    promptLabel: 'Photo of your fuse box, door open',
    customerName: 'Jordan Brooks (Demo)',
    customerPhone: '555-0103',
    customerEmail: 'demo-breaker@example.com',
    address: '318 Test Court',
    preferredDays: 'Any afternoon this week',
    note: 'Hallway circuit trips whenever the vacuum runs.',
    offsetMinutes: 25,
  },
  {
    checkoutKey: 'demo-seed-v1-faucet-or-leak-fix',
    jobId: 'faucet-or-leak-fix',
    jobName: 'Leaky faucet or under-sink repair',
    priceMin: 13000,
    priceMax: 26000,
    calloutFee: 6500,
    promptId: 'faucet-top',
    promptLabel: 'Photo of the faucet and sink top',
    customerName: 'Morgan Patel (Demo)',
    customerPhone: '555-0104',
    customerEmail: 'demo-faucet@example.com',
    address: '412 Placeholder Road',
    preferredDays: 'Wed or Fri mornings',
    note: 'Slow drip from the cold handle even when shut tight.',
    offsetMinutes: 15,
  },
  {
    checkoutKey: 'demo-seed-v1-tv-or-shelf-mount',
    jobId: 'tv-or-shelf-mount',
    jobName: 'TV or heavy shelf mounting',
    priceMin: 14000,
    priceMax: 28000,
    calloutFee: 6500,
    promptId: 'wall-view',
    promptLabel: 'Photo of the wall where it will hang',
    customerName: 'Casey Morgan (Demo)',
    customerPhone: '555-0105',
    customerEmail: 'demo-mount@example.com',
    address: '509 Demo Lane, Unit 4',
    preferredDays: 'Saturday morning',
    note: '55-inch TV on drywall with wood studs; mount bracket is on site.',
    offsetMinutes: 5,
  },
];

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
