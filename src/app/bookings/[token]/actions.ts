'use server';

import { revalidatePath } from 'next/cache';
import { db } from '@/db/client';
import { cancelBooking } from '@/lib/bookings';

export async function cancelBookingAction(form: FormData): Promise<void> {
  const token = String(form.get('token') ?? '');
  if (!token) return;
  await cancelBooking(db(), token);
  revalidatePath(`/bookings/${token}`);
  revalidatePath('/owner');
}
