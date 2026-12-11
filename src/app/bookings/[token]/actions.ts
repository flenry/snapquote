'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { db } from '@/db/client';
import { cancelBooking, deleteBooking } from '@/lib/bookings';

export async function cancelBookingAction(form: FormData): Promise<void> {
  const token = String(form.get('token') ?? '');
  if (!token) return;
  await cancelBooking(db(), token);
  revalidatePath(`/bookings/${token}`);
  revalidatePath('/owner');
}

export async function deleteBookingAction(form: FormData): Promise<void> {
  const token = String(form.get('token') ?? '');
  if (!token) return;
  const result = await deleteBooking(db(), token);
  if (!result.ok) {
    revalidatePath(`/bookings/${token}`);
    return;
  }
  revalidatePath('/owner');
  redirect('/');
}
