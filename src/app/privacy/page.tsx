import { demoOnly } from '@/lib/demo-only';
import type { Metadata } from 'next';
import { Chrome } from '../chrome';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Privacy' };

export default function Privacy() {
  return (
    <Chrome>
      <div className="k-container k-section">
        <h1 className="k-h2">Privacy</h1>
        <div className="k-prose mt-8">
          {demoOnly() ? (
            <>
              <h2>New bookings are disabled</h2>
              <p>The demo uses fictional details and example photos. It accepts no uploads or payment details and saves no new booking. Existing bookings and owner sign-in are covered below.</p>
            </>
          ) : null}
          <p>Snapquote stores only what the tradesperson needs to review your job photos and contact you for the visit.</p>
          <h2>What we store</h2>
          <ul>
            <li>For each booking: the job selected, its price range and call-out fee at booking, your name, phone number, email address, street address, preferred days, optional note, booking status, timestamp, and payment provider reference.</li>
            <li>Photos you upload for the job are stored in the database and served only to the signed-in trades owner and to your private confirmation link. They are never listed publicly.</li>
            <li>Card numbers and security codes are never stored: they go to the payment provider and nowhere else. In test mode, no money is taken.</li>
            <li>To limit payment and sign-in attempts, a salted hash of your network address is kept for up to 24 hours. It cannot be turned back into the address.</li>
          </ul>
          <h2>Deleting your booking</h2>
          <p>You can cancel a pending booking from your confirmation link, and permanently delete a cancelled or declined booking and its photos from that same page.</p>
        </div>
      </div>
    </Chrome>
  );
}
