import { demoOnly } from '@/lib/demo-only';
import { site } from '@/content/site';
import { paymentProvider } from '@/lib/payments';

/** Whether payments are taken for real. Pages that sell or show an order say so when they are not. */
export const isTestMode = () => paymentProvider().mode === 'test';

/**
 * Shown on every page that sells or shows an order while the test provider is in use, so nobody mistakes a test
 * for a real sale, also on a public address.
 */
export function TestModeBanner({ cards = false }: { cards?: boolean }) {
  const demo = demoOnly();
  if (!demo && !isTestMode()) return null;
  return (
    <div className="k-container pt-6" data-test-mode>
      <div className="k-card k-tint-3 !py-4" role="note" aria-label="Test mode">
        <p className="k-strong">{demo ? 'Demo only · New bookings are disabled.' : site.testMode.banner}</p>
        {demo ? (
          <p className="mt-1">Samples only. No uploads, appointments or payments. No new booking is sent or saved.</p>
        ) : cards ? <p className="mt-1">{site.testMode.cards}</p> : null}
      </div>
    </div>
  );
}
