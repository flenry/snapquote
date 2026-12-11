#!/usr/bin/env node
/**
 * Sets or rotates the trades owner password for /owner.
 * Reads the password from stdin only (never from arguments, never printed or logged).
 * Usage: printf 'your-strong-password\n' | pnpm owner:password
 * Inside the runtime container: printf 'your-strong-password\n' | node scripts/owner-password.mjs
 */
import { randomBytes, scrypt } from 'node:crypto';
import postgres from 'postgres';

const PASSWORD_MIN = 10;
const PASSWORD_MAX = 200;
const N = 2 ** 15;
const R = 8;
const P = 3;
const KEY_LENGTH = 32;
const SALT_LENGTH = 16;

if (process.argv.length > 2) {
  process.stderr.write('Do not pass the password as an argument. Pipe it on stdin instead.\n');
  process.exit(2);
}

const url = process.env.DATABASE_URL;
if (!url) {
  process.stderr.write('DATABASE_URL is required.\n');
  process.exit(1);
}

async function readStdin() {
  const chunks = [];
  for await (const chunk of process.stdin) chunks.push(chunk);
  return Buffer.concat(chunks).toString('utf8').replace(/\r?\n$/, '');
}

function hashPassword(password) {
  const salt = randomBytes(SALT_LENGTH);
  return new Promise((resolve, reject) => {
    scrypt(password.normalize('NFKC'), salt, KEY_LENGTH, { N, r: R, p: P, maxmem: 256 * N * R }, (err, key) => {
      if (err) reject(err);
      else resolve(['scrypt', N, R, P, salt.toString('base64url'), key.toString('base64url')].join('$'));
    });
  });
}

const password = await readStdin();
if (password.length < PASSWORD_MIN || password.length > PASSWORD_MAX) {
  process.stderr.write(`Password must be between ${PASSWORD_MIN} and ${PASSWORD_MAX} characters.\n`);
  process.exit(1);
}

const hash = await hashPassword(password);
const sql = postgres(url, { max: 1, connect_timeout: 5 });
try {
  const now = new Date();
  await sql.begin(async (tx) => {
    await tx`
      insert into owner_auth (id, password_hash, updated_at)
      values (1, ${hash}, ${now})
      on conflict (id) do update set password_hash = ${hash}, updated_at = ${now}
    `;
    await tx`delete from owner_sessions`;
  });
  process.stdout.write('Owner password updated and existing owner sessions cleared.\n');
} finally {
  await sql.end();
}
