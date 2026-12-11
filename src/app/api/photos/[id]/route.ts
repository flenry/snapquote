import { timingSafeEqual } from 'node:crypto';
import type { NextRequest } from 'next/server';
import { db } from '@/db/client';
import { isOwnerSignedIn } from '@/lib/auth/current';
import { getBookingPhoto, TOKEN_PATTERN } from '@/lib/bookings';

export const dynamic = 'force-dynamic';

function tokensMatch(provided: string, expected: string): boolean {
  if (!TOKEN_PATTERN.test(provided) || provided.length !== expected.length) return false;
  return timingSafeEqual(Buffer.from(provided, 'utf8'), Buffer.from(expected, 'utf8'));
}

export async function GET(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  if (!/^\d+$/.test(id)) {
    return new Response('Not found', { status: 404, headers: { 'Cache-Control': 'no-store' } });
  }
  const photo = await getBookingPhoto(db(), Number(id));
  if (!photo) {
    return new Response('Not found', { status: 404, headers: { 'Cache-Control': 'no-store' } });
  }

  const token = request.nextUrl.searchParams.get('token') ?? '';
  const authorized = tokensMatch(token, photo.bookingToken) || (await isOwnerSignedIn());
  if (!authorized) {
    return new Response('Not found', { status: 404, headers: { 'Cache-Control': 'no-store' } });
  }

  return new Response(new Uint8Array(photo.data), {
    status: 200,
    headers: {
      'Content-Type': photo.contentType,
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
      'Content-Disposition': 'inline',
    },
  });
}
