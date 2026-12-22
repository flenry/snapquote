import Image from 'next/image';
import DEMO_BOOKINGS from '../../../demo/bookings.json';
import breaker from '../../../demo/photos/breaker-or-panel-check.jpg';
import fan from '../../../demo/photos/ceiling-fan-or-light.jpg';
import faucet from '../../../demo/photos/faucet-or-leak-fix.jpg';
import outlet from '../../../demo/photos/outlet-or-switch.jpg';
import mount from '../../../demo/photos/tv-or-shelf-mount.jpg';
import type { Job } from '@/content/jobs';
import { ButtonLink, Card } from '@/factory/ui/ui';
import { formatMoney, formatRange } from '@/lib/money';
import { Chrome } from '../chrome';
import { TestModeBanner } from '../test-mode';

const photos = {
  'breaker-or-panel-check': breaker,
  'ceiling-fan-or-light': fan,
  'faucet-or-leak-fix': faucet,
  'outlet-or-switch': outlet,
  'tv-or-shelf-mount': mount,
};

export function SampleBooking({ job, confirmed }: { job: Job; confirmed: boolean }) {
  const sample = DEMO_BOOKINGS.find((item) => item.jobId === job.id);
  const prompt = job.photoPrompts.find((item) => item.id === sample?.promptId);
  if (!sample || !prompt || !(job.id in photos)) throw new Error('Missing job sample');
  const href = `/book?job=${job.id}`;

  return (
    <Chrome>
      <TestModeBanner />
      <div className="k-container k-section !pt-10">
        <h1 className="k-h2">{confirmed ? 'Simulated confirmation' : job.name}</h1>
        <p className="k-lead mt-3">
          {confirmed ? 'No visit was scheduled. No payment was taken.' : 'Review a sample booking with fictional details.'}
        </p>
        <div className="mt-8 grid items-start gap-8 lg:grid-cols-2">
          <figure>
            <Image src={photos[job.id as keyof typeof photos]} alt={prompt.label} unoptimized className="w-full rounded-2xl" />
            <figcaption className="mt-4">
              <p className="k-strong">One example photo · {prompt.label}</p>
              <p className="k-muted mt-1">{prompt.guidance}</p>
              {job.photoPrompts.some((p) => p.required && p.id !== prompt.id) && (
                <p className="mt-2">A full booking also requires another photo. Only one is shown here.</p>
              )}
            </figcaption>
          </figure>
          <Card className="grid min-w-0 gap-5">
            <h2 className="k-h3">{confirmed ? job.name : 'Sample details'}</h2>
            <div className="wrap-anywhere">
              <p className="k-strong">{sample.customerName}</p>
              <p>{sample.customerPhone} · {sample.customerEmail}</p>
              <p>{sample.address}</p>
              <p>{sample.preferredDays}</p>
            </div>
            <p>{sample.note}</p>
            <dl className="grid gap-3 border-t border-line pt-5">
              <div className="flex flex-wrap justify-between gap-2">
                <dt>Typical job range</dt>
                <dd>{formatRange(job.priceMin, job.priceMax)}</dd>
              </div>
              <div className="flex flex-wrap justify-between gap-2">
                <dt>Sample call-out fee</dt>
                <dd>{formatMoney(job.calloutFee)}</dd>
              </div>
            </dl>
            <ButtonLink href={confirmed ? '/#jobs' : `${href}&step=confirmation`}>
              {confirmed ? 'Try another job' : 'Simulate confirmation'}
            </ButtonLink>
            <ButtonLink variant="secondary" href={confirmed ? href : '/#jobs'}>
              {confirmed ? 'Back to sample' : 'Change job'}
            </ButtonLink>
          </Card>
        </div>
      </div>
    </Chrome>
  );
}
