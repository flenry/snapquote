/** Password hashing with scrypt from Node's own crypto: no dependency, no service. Copied from factory web-app template. */
import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { PASSWORD_MAX } from './limits';

// OWASP's scrypt setting that fits a small server: N=2^15, r=8, p=3 (about 32 MB and well under a second).
export const SCRYPT_N = 2 ** 15;
export const SCRYPT_R = 8;
export const SCRYPT_P = 3;
const KEY_LENGTH = 32;
const SALT_LENGTH = 16;

/** Settings a stored hash may name. Add the new one first when raising the cost; old hashes keep verifying. */
const PROFILES = new Set([`${SCRYPT_N}$${SCRYPT_R}$${SCRYPT_P}`]);

// At most this many hashes are computed at once and this many wait; more are refused, so a flood of sign-ins
// cannot pile up memory-hard work on a small server.
const MAX_RUNNING = 4;
const MAX_WAITING = 32;
let running = 0;
const waiting: (() => void)[] = [];
export class BusyError extends Error {
  constructor() {
    super('too much sign-in work in progress');
    this.name = 'BusyError';
  }
}

async function admitted<T>(work: () => Promise<T>): Promise<T> {
  if (running >= MAX_RUNNING) {
    if (waiting.length >= MAX_WAITING) throw new BusyError();
    await new Promise<void>((resolve) => waiting.push(resolve));
  }
  running += 1;
  try {
    return await work();
  } finally {
    running -= 1;
    waiting.shift()?.();
  }
}

const derive = (password: string, salt: Buffer, n: number, r: number, p: number) =>
  admitted(
    () =>
      new Promise<Buffer>((resolve, reject) =>
        scrypt(password.normalize('NFKC'), salt, KEY_LENGTH, { N: n, r, p, maxmem: 256 * n * r }, (error, key) =>
          error ? reject(error) : resolve(key),
        ),
      ),
  );

/** Returns `scrypt$N$r$p$salt$key`, so the settings can be raised later and old hashes still verify. */
export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(SALT_LENGTH);
  const key = await derive(password, salt, SCRYPT_N, SCRYPT_R, SCRYPT_P);
  return ['scrypt', SCRYPT_N, SCRYPT_R, SCRYPT_P, salt.toString('base64url'), key.toString('base64url')].join('$');
}

/** False for a wrong password, for one outside the length limits (never shortened to fit), and for a stored value this code did not write. */
export async function verifyPassword(password: unknown, stored: string): Promise<boolean> {
  const parts = stored.split('$');
  const [scheme, n, r, p, salt, key] = parts;
  if (parts.length !== 6 || scheme !== 'scrypt' || !PROFILES.has(`${n}$${r}$${p}`)) return false;
  const saltBytes = Buffer.from(salt!, 'base64url');
  const expected = Buffer.from(key!, 'base64url');
  if (saltBytes.length !== SALT_LENGTH || expected.length !== KEY_LENGTH) return false;
  // Out-of-range input still costs one hash, so a refusal takes as long as a wrong password.
  const inRange = typeof password === 'string' && password.length >= 1 && password.length <= PASSWORD_MAX;
  const actual = await derive(inRange ? password : 'out of range', saltBytes, Number(n), Number(r), Number(p));
  return inRange && timingSafeEqual(actual, expected);
}

/** A hash of a password nobody has, verified when no password is set so both cases take the same time. */
export const DUMMY_HASH = hashPassword(randomBytes(24).toString('base64url'));
