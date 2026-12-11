import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Badge, Button, ButtonLink, Card } from '@/factory/ui/ui';
import { store } from '@/content/jobs';
import { site } from '@/content/site';
import { db } from '@/db/client';
import { getBooking, type BookingStatus } from '@/lib/bookings';
import { formatMoney, formatRange } from '@/lib/money';
import { Chrome } from '../../chrome';
import { TestModeBanner } from '../../test-mode';
import { cancelBookingAction, deleteBookingAction } from './actions';

export const metadata: Metadata = { title: 'Booking confirmation', robots: { index: false } };
export const dynamic = 'force-dynamic';

const when = new Intl.DateTimeFormat(store.locale, { dateStyle: 'long', timeStyle: 'short', timeZone: 'UTC' });

export default async function BookingConfirmation({ params }: { params: Promise<{ token: string }> }) {
  const booking = await getBooking(db(), (await params).token);
  if (!booking) notFound();

  const status = booking.status as BookingStatus;
  const statusLabel = site.confirmation.statusLabels[status] ?? booking.status;
  const statusTitle = site.confirmation.statusTitles[status] ?? site.confirmation.statusTitles.pending;
  const statusMessage = site.confirmation.statusMessages[status] ?? '';
  const canDelete = status === 'cancelled' || status === 'declined';

  const rows: [string, string][] = [
    ['Job', booking.jobName],
    ['Typical price range', formatRange(booking.priceMin, booking.priceMax)],
    ['Call-out fee paid', formatMoney(booking.calloutFee)],
    ['Status', statusLabel],
    ['Name', booking.customerName],
    ['Phone', booking.customerPhone],
    ['Email', booking.customerEmail],
    ['Address', booking.address],
    ['Preferred days', booking.preferredDays],
    ...(booking.note ? [['Note', booking.note] as [string, string]] : []),
    ['Booked', `${when.format(booking.createdAt)} UTC`],
    ['Booking reference', booking.token.slice(0, 8).toUpperCase()],
  ];

  return (
    <Chrome>
      <TestModeBanner />
      <div className="k-container k-section !pt-10">
        <div className="flex flex-wrap items-center gap-3">
          <Badge data-booking-status={status}>{statusLabel}</Badge>
          {booking.mode === 'test' ? (
            <p className="k-strong" data-booking-mode="test">
              {site.testMode.order}
            </p>
          ) : null}
        </div>
        <h1 className="k-h2 mt-4">{statusTitle}</h1>
        <p className="k-lead mt-4 max-w-[44rem]">{statusMessage}</p>
        {status === 'pending' ? (
          <p className="k-small k-muted mt-3 max-w-[44rem]">{site.confirmation.lead}</p>
        ) : null}

        <div className="mt-8 grid items-start gap-8 lg:grid-cols-[1.1fr_0.9fr]">
          <Card>
            <h2 className="k-h3 mb-5">Booking details</h2>
            <dl className="grid gap-3">
              {rows.map(([label, value]) => (
                <div
                  key={label}
                  className={`flex items-baseline justify-between gap-4 ${
                    label === 'Call-out fee paid' ? 'k-strong border-t border-line pt-3' : ''
                  }`}
                >
                  <dt className={label === 'Call-out fee paid' ? '' : 'k-muted'}>{label}</dt>
                  <dd className="text-right tabular-nums [overflow-wrap:anywhere]">{value}</dd>
                </div>
              ))}
            </dl>
          </Card>

          <div className="grid gap-6">
            <Card>
              <h2 className="k-h3 mb-5">Your photos</h2>
              {booking.photos.length === 0 ? (
                <p className="k-muted">No photos attached.</p>
              ) : (
                <div className="grid gap-5">
                  {booking.photos.map((photo) => (
                    <figure key={photo.id} className="grid gap-2">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={`/api/photos/${photo.id}?token=${booking.token}`}
                        alt={photo.promptLabel}
                        className="aspect-[4/3] w-full rounded-card bg-surface-2 object-cover"
                      />
                      <figcaption className="k-small k-muted">{photo.promptLabel}</figcaption>
                    </figure>
                  ))}
                </div>
              )}
            </Card>

            {status === 'pending' ? (
              <Card quiet className="grid gap-4">
                <h2 className="k-h3">Need to cancel?</h2>
                <p className="k-small k-muted">
                  {site.confirmation.cancelHelp} {site.confirmation.refundNotice}
                </p>
                <form action={cancelBookingAction}>
                  <input type="hidden" name="token" value={booking.token} />
                  <Button type="submit" variant="secondary">
                    {site.confirmation.cancelAction}
                  </Button>
                </form>
              </Card>
            ) : null}

            {canDelete ? (
              <Card quiet className="grid gap-4">
                <h2 className="k-h3">{site.confirmation.deleteHeading}</h2>
                <p className="k-small k-muted">{site.confirmation.deleteHelp}</p>
                <details>
                  <summary className="k-btn k-btn-secondary w-fit whitespace-normal text-center list-none [&::-webkit-details-marker]:hidden">
                    {site.confirmation.deleteAction}
                  </summary>
                  <div className="mt-4 grid gap-4">
                    <p className="k-small k-muted">{site.confirmation.deleteConfirmText}</p>
                    <form action={deleteBookingAction}>
                      <input type="hidden" name="token" value={booking.token} />
                      <Button type="submit">{site.confirmation.deleteConfirmAction}</Button>
                    </form>
                  </div>
                </details>
              </Card>
            ) : null}
          </div>
        </div>

        <div className="mt-8">
          <ButtonLink variant="secondary" href="/">
            Back to jobs
          </ButtonLink>
        </div>
      </div>
    </Chrome>
  );
}
