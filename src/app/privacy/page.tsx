import type { Metadata } from 'next';
import { Chrome } from '../chrome';

export const metadata: Metadata = { title: 'Privacy' };

export default function Privacy() {
  return (
    <Chrome>
      <div className="k-container k-section">
        <h1 className="k-h2">Privacy</h1>
        <div className="k-prose mt-8">
          <p>Snapquote stores only what the tradesperson needs to review your job photos and contact you for the visit.</p>
          <h2>What we store</h2>
          <ul>
            <li>For each booking: the job selected, its price range and call-out fee at booking, your name, phone number, email address, street address, preferred days, optional note, booking status, timestamp, and payment provider reference.</li>
            <li>Photos you upload for the job are stored in the database and served only to the signed-in trades owner and to your private confirmation link. They are never listed publicly.</li>
            <li>Card numbers and security codes are never stored: they go to the payment provider and nowhere else. In test mode, no money is taken.</li>
            <li>To limit payment and sign-in attempts, a salted hash of your network address is kept for up to 24 hours. It cannot be turned back into the address.</li>
          </ul>
          <h2>Deleting your booking</h2>
          <p>You can cancel a pending booking from your confirmation link. To have a booking and its photos deleted from the database, contact the trades owner directly.</p>
        </div>
      </div>
    </Chrome>
  );
}
