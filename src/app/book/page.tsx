import { demoOnly } from '@/lib/demo-only';
import type { Metadata } from 'next';
import Link from 'next/link';
import { ButtonLink, Card, EmptyState } from '@/factory/ui/ui';
import { findJob } from '@/content/jobs';
import { site } from '@/content/site';
import { newCheckoutKey } from '@/lib/bookings';
import { formatMoney, formatRange } from '@/lib/money';
import { Chrome } from '../chrome';
import { TestModeBanner } from '../test-mode';
import { SampleBooking } from './sample-booking';
import { BookForm } from './book-form';

export const metadata: Metadata = { title: 'Book a job' };
export const dynamic = 'force-dynamic';

const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value) ?? '';

export default async function BookPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const job = findJob(one(params.job));

  if (!job) {
    return (
      <Chrome>
        <TestModeBanner />
        <div className="k-container k-section !pt-10">
          <h1 className="k-h2 mb-8">{demoOnly() ? 'Preview a sample' : site.booking.title}</h1>
          <EmptyState
            title={site.booking.noJob.title}
            text={site.booking.noJob.text}
            action={<ButtonLink href="/#jobs">{site.booking.noJob.action}</ButtonLink>}
          />
        </div>
      </Chrome>
    );
  }

  if (demoOnly()) return <SampleBooking job={job} confirmed={params.step === 'confirmation'} />;

  const fee = formatMoney(job.calloutFee);
  const summary = (
    <Card className="grid gap-6" aria-labelledby="summary">
      <div className="flex items-baseline justify-between gap-4">
        <h2 id="summary" className="k-h3">
          {site.booking.summary}
        </h2>
        <Link className="k-link k-small inline-flex min-h-11 items-center" href="/#jobs">
          Change job
        </Link>
      </div>
      <div>
        <p className="k-strong">{job.name}</p>
        <p className="k-small k-muted mt-1">{job.summary}</p>
      </div>
      <dl className="grid gap-3 border-t border-line pt-5">
        <div className="flex items-baseline justify-between gap-4">
          <dt className="k-muted">Typical job range</dt>
          <dd className="tabular-nums">{formatRange(job.priceMin, job.priceMax)}</dd>
        </div>
        <div className="flex items-baseline justify-between gap-4">
          <dt className="k-muted">Typical time</dt>
          <dd>{job.duration}</dd>
        </div>
        <div className="flex items-baseline justify-between gap-4 border-t border-line pt-3 k-strong">
          <dt>Call-out fee due today</dt>
          <dd className="tabular-nums">{fee}</dd>
        </div>
      </dl>
      <p className="k-small k-muted">
        The call-out fee is credited toward the final job price. You can cancel from your confirmation link until the
        tradesperson accepts.
      </p>
    </Card>
  );

  return (
    <Chrome>
      <TestModeBanner cards />
      <div className="k-container k-section !pt-10">
        <h1 className="k-h2">{job.name}</h1>
        <p className="k-lead mt-3">{site.booking.title}</p>
        <div className="mt-8">
          <BookForm
            jobId={job.id}
            prompts={job.photoPrompts}
            checkoutKey={newCheckoutKey()}
            amount={fee}
            summary={summary}
          />
        </div>
      </div>
    </Chrome>
  );
}
