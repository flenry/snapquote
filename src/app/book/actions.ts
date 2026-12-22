'use server';

import { demoOnly } from '@/lib/demo-only';
import { redirect } from 'next/navigation';
import { findJob } from '@/content/jobs';
import { db } from '@/db/client';
import { placeBooking, type BookingField } from '@/lib/bookings';
import { paymentProvider } from '@/lib/payments';
import { MAX_PHOTO_BYTES } from '@/lib/photos';
import { clientAddress } from '@/lib/visitor';

export interface BookState {
  reason?: 'invalid' | 'declined' | 'not-a-test-card' | 'rate-limited' | 'demo-only';
  errors?: Partial<Record<BookingField, string>>;
  values?: {
    customerName: string;
    customerPhone: string;
    customerEmail: string;
    address: string;
    preferredDays: string;
    note: string;
    name: string;
    expiry: string;
  };
}

const field = (form: FormData, name: string, max = 300) => {
  const value = form.get(name);
  return typeof value === 'string' ? value.slice(0, max) : '';
};

export async function bookAction(_: BookState, form: FormData): Promise<BookState> {
  if (demoOnly()) return { reason: 'demo-only' };
  const jobId = field(form, 'jobId', 100);
  const job = findJob(jobId);

  const photos: Record<string, Uint8Array> = {};
  const photoSizeErrors: Partial<Record<BookingField, string>> = {};

  if (job) {
    for (const prompt of job.photoPrompts) {
      const entry = form.get(`photo:${prompt.id}`);
      if (entry instanceof File && entry.size > 0) {
        if (entry.size > MAX_PHOTO_BYTES) {
          photoSizeErrors[`photo:${prompt.id}`] = 'Photo is larger than 8 MB. Choose a smaller photo.';
          continue;
        }
        photos[prompt.id] = new Uint8Array(await entry.arrayBuffer());
      }
    }
  }

  const input = {
    jobId,
    key: field(form, 'key', 100),
    customerName: field(form, 'customerName', 120),
    customerPhone: field(form, 'customerPhone', 60),
    customerEmail: field(form, 'customerEmail', 260),
    address: field(form, 'address', 260),
    preferredDays: field(form, 'preferredDays', 180),
    note: field(form, 'note', 1000),
    name: field(form, 'name', 120),
    number: field(form, 'number', 40),
    expiry: field(form, 'expiry', 20),
    cvc: field(form, 'cvc', 10),
    photos,
  };

  const keptValues = {
    customerName: input.customerName,
    customerPhone: input.customerPhone,
    customerEmail: input.customerEmail,
    address: input.address,
    preferredDays: input.preferredDays,
    note: input.note,
    name: input.name,
    expiry: input.expiry,
  };

  if (Object.keys(photoSizeErrors).length > 0) {
    return { reason: 'invalid', errors: photoSizeErrors, values: keptValues };
  }

  const result = await placeBooking(db(), input, await clientAddress(), paymentProvider());
  if (!result.ok && result.reason === 'demo-only') return { reason: result.reason };
  if (result.ok) redirect(`/bookings/${result.token}`);

  return {
    reason: result.reason,
    errors: result.reason === 'invalid' ? result.errors : undefined,
    values: keptValues,
  };
}
