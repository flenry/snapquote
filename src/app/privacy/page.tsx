import type { Metadata } from 'next';
import { Chrome } from '../chrome';

export const metadata: Metadata = { title: 'Privacy' };

export default function Privacy() {
  return (
    <Chrome>
      <div className="k-container k-section">
        <h1 className="k-h2">Privacy</h1>
        <div className="k-prose mt-8">
          <p>Check this page against what the product really does before launch, and say how someone can have their data deleted.</p>
          <h2>What we store</h2>
          <ul>
            <li>For each order: the plan, the prices and any discount it was placed at, the email address for the receipt, the time, and the payment provider&apos;s reference.</li>
            <li>Card numbers and security codes are never stored: they go to the payment provider and nowhere else.</li>
            <li>To limit payment attempts, a scrambled form of your network address for up to a day. It cannot be turned back into the address.</li>
          </ul>
          <h2>Contact</h2>
          <p>Give a way to reach a person.</p>
        </div>
      </div>
    </Chrome>
  );
}
