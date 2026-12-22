import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { OWNER_ATTEMPTS_PER_WINDOW, hasOwnerPassword, setOwnerPassword, signInOwner } from '@/lib/auth/owner';
import { endSession, isValidSession } from '@/lib/auth/sessions';
import { createTempDb, type TempDb } from './temp-db';

const url = process.env.DATABASE_URL;

let n = 0;
const unique = () => `owner-test-${process.pid}-${Date.now()}-${n++}`;

describe.skipIf(!url)('owner auth against Postgres', () => {
  let temp: TempDb;

  beforeAll(async () => {
    temp = await createTempDb(url!);
  });

  afterAll(async () => {
    await temp?.cleanup();
  });

  it('sets the owner password, verifies it, creates and ends sessions, and invalidates old sessions on password change', async () => {
    const firstPass = 'trades-owner-pass-1';
    const secondPass = 'trades-owner-pass-2';

    const set1 = await setOwnerPassword(temp.db, firstPass);
    expect(set1).toEqual({ ok: true });
    expect(await hasOwnerPassword(temp.db)).toBe(true);

    const wrong = await signInOwner(temp.db, 'wrong-password-here', unique());
    expect(wrong).toEqual({ ok: false, reason: 'wrong' });

    const ok = await signInOwner(temp.db, firstPass, unique());
    expect(ok.ok).toBe(true);
    if (!ok.ok) throw new Error('expected sign-in');
    expect(await isValidSession(temp.db, ok.session.token)).toBe(true);

    // Changing the password ends every existing session.
    const set2 = await setOwnerPassword(temp.db, secondPass);
    expect(set2).toEqual({ ok: true });
    expect(await isValidSession(temp.db, ok.session.token)).toBe(false);

    const ok2 = await signInOwner(temp.db, secondPass, unique());
    expect(ok2.ok).toBe(true);
    if (!ok2.ok) throw new Error('expected second sign-in');
    await endSession(temp.db, ok2.session.token);
    expect(await isValidSession(temp.db, ok2.session.token)).toBe(false);
  });

  it('refuses passwords that are too short and rate-limits repeated failed sign-ins', async () => {
    expect(await setOwnerPassword(temp.db, 'short')).toEqual({ ok: false, reason: 'password' });

    await setOwnerPassword(temp.db, 'valid-owner-password-99');
    const visitor = unique();
    const start = new Date('2027-03-01T10:00:00Z');
    for (let i = 0; i < OWNER_ATTEMPTS_PER_WINDOW; i++) {
      const res = await signInOwner(temp.db, 'wrong-pass-attempt', visitor, new Date(start.getTime() + i * 1000));
      expect(res).toEqual({ ok: false, reason: 'wrong' });
    }
    const limited = await signInOwner(temp.db, 'valid-owner-password-99', visitor, new Date(start.getTime() + 60_000));
    expect(limited).toEqual({ ok: false, reason: 'rate-limited' });
  }, 20_000);
});
