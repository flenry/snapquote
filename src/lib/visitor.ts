import { headers } from 'next/headers';

/**
 * Who a per-visitor limit counts: the address exe.dev's proxy saw, which is the LAST X-Forwarded-For entry.
 * exe.dev appends the address it saw to whatever X-Forwarded-For the visitor sent (measured on a factory product's
 * VM, 6 Dec: a forged "203.0.113.7, 198.51.100.9" arrived as "203.0.113.7, 198.51.100.9, <real>, <real>"), so
 * every earlier entry, and X-Real-IP, which the proxy passes through untouched, is the visitor's to choose. Taking
 * the first entry let anyone dodge a limit with one header: do not change this back.
 *
 * A request that reaches the app without the header (only off exe.dev, such as a local run; the live container is
 * reachable only through the proxy) gets one from Next.js, which sets X-Forwarded-For to the connection's address
 * when it is missing and leaves it alone otherwise; "direct" is the bucket for the case where even that is absent.
 * If a product is ever served behind another proxy, check what that proxy sends before relying on this.
 */
export function visitorFrom(header: (name: string) => string | null): string {
  const hops = (header('x-forwarded-for') ?? '').split(',').map((s) => s.trim()).filter(Boolean);
  return hops.at(-1) ?? 'direct';
}

/** The visitor's address for this request, used only (hashed) for attempt limits. */
export async function clientAddress(): Promise<string> {
  const h = await headers();
  return visitorFrom((name) => h.get(name));
}
