import { ButtonLink } from '@/factory/ui/ui';
import { Chrome } from './chrome';

export default function NotFound() {
  return (
    <Chrome>
      <div className="k-container k-section">
        <h1 className="k-h2">There is nothing at this address.</h1>
        <p className="k-lead mt-5">The link may be old or copied incompletely.</p>
        <div className="mt-8"><ButtonLink href="/">Go to the home page</ButtonLink></div>
      </div>
    </Chrome>
  );
}
