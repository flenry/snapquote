'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { db } from '@/db/client';
import { clientAddress, isOwnerSignedIn, setOwnerSessionCookie, stopOwnerSession } from '@/lib/auth/current';
import { signInOwner } from '@/lib/auth/owner';
import { updateBookingStatus, type OwnerDecisionStatus } from '@/lib/bookings';

export interface OwnerSignInState {
  reason?: 'empty' | 'not-configured' | 'wrong' | 'rate-limited' | 'busy';
}

export async function signInOwnerAction(_: OwnerSignInState, form: FormData): Promise<OwnerSignInState> {
  const password = String(form.get('password') ?? '');
  if (!password) return { reason: 'empty' };
  const result = await signInOwner(db(), password, await clientAddress());
  if (!result.ok) return { reason: result.reason };
  await setOwnerSessionCookie(result.session);
  redirect('/owner');
}

export async function signOutOwnerAction(): Promise<void> {
  await stopOwnerSession();
  redirect('/owner');
}

const VALID_DECISIONS = new Set<OwnerDecisionStatus>(['accepted', 'declined', 'done']);

export async function updateBookingStatusAction(form: FormData): Promise<void> {
  if (!(await isOwnerSignedIn())) redirect('/owner');
  const id = Number(form.get('bookingId'));
  const status = String(form.get('status') ?? '') as OwnerDecisionStatus;
  const token = String(form.get('token') ?? '');
  if (!Number.isInteger(id) || !VALID_DECISIONS.has(status)) return;
  await updateBookingStatus(db(), id, status);
  revalidatePath('/owner');
  if (token) revalidatePath(`/bookings/${token}`);
}
