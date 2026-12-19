import { demoOnly } from '@/lib/demo-only';
import { NextResponse, type NextRequest } from 'next/server';

/**
 * An address with a broken percent-escape (`/docs/%E0%A4%A`, `/app/%`) cannot be decoded, and Next.js answers
 * dynamic routes like that with HTTP 500. It is a wrong address: rewrite it to a path no route matches, so the
 * product's not-found page answers with HTTP 404.
 */
export function proxy(request: NextRequest) {
  if (request.method === 'POST' && request.nextUrl.pathname === '/book' && demoOnly()) {
    return new NextResponse('Demo only. Booking is disabled.', { status: 403 });
  }
  try {
    decodeURIComponent(request.nextUrl.pathname);
    return NextResponse.next();
  } catch {
    return NextResponse.rewrite(new URL('/no-page-at-this-address', request.url), { status: 404 });
  }
}

export const config = { matcher: ['/((?!_next/static|_next/image|api/health).*)'] };
