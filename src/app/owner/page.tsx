import type { Metadata } from 'next';
import { Badge, Button, Card, EmptyState, PageHeader } from '@/factory/ui/ui';
import { store } from '@/content/jobs';
import { site } from '@/content/site';
import { db } from '@/db/client';
import { isOwnerSignedIn } from '@/lib/auth/current';
import { hasOwnerPassword } from '@/lib/auth/owner';
import { listBookings, type BookingStatus } from '@/lib/bookings';
import { formatMoney, formatRange } from '@/lib/money';
import { Chrome } from '../chrome';
import { TestModeBanner } from '../test-mode';
import { signOutOwnerAction, updateBookingStatusAction } from './actions';
import { OwnerSignInForm } from './sign-in-form';

export const metadata: Metadata = { title: 'Owner bookings', robots: { index: false } };
export const dynamic = 'force-dynamic';

const when = new Intl.DateTimeFormat(store.locale, { dateStyle: 'medium', timeStyle: 'short', timeZone: 'UTC' });

export default async function OwnerPage() {
  const signedIn = await isOwnerSignedIn();

  if (!signedIn) {
    const configured = await hasOwnerPassword(db());
    return (
      <Chrome>
        <TestModeBanner />
        <div className="k-container k-section !pt-10">
          <h1 className="k-h2">{site.owner.signInTitle}</h1>
          <p className="k-lead mt-3 max-w-[40rem]">{site.owner.signInLead}</p>
          <div className="mt-8">
            <OwnerSignInForm configured={configured} />
          </div>
        </div>
      </Chrome>
    );
  }

  const all = await listBookings(db());

  return (
    <Chrome>
      <TestModeBanner />
      <div className="k-container k-section !pt-10">
        <PageHeader
          title={site.owner.title}
          lead={all.length === 1 ? '1 booking, newest first.' : `${all.length} bookings, newest first.`}
          action={
            <form action={signOutOwnerAction}>
              <Button type="submit" variant="secondary">
                Sign out
              </Button>
            </form>
          }
        />

        {all.length === 0 ? (
          <EmptyState title={site.owner.emptyTitle} text={site.owner.emptyText} />
        ) : (
          <div className="grid gap-6">
            {all.map((booking) => {
              const status = booking.status as BookingStatus;
              const statusLabel = site.confirmation.statusLabels[status] ?? booking.status;
              return (
                <Card key={booking.id} className="grid gap-6" data-owner-booking={booking.token}>
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <div className="flex flex-wrap items-center gap-3">
                        <h2 className="k-h3">{booking.jobName}</h2>
                        <Badge data-booking-status={status}>{statusLabel}</Badge>
                      </div>
                      <p className="k-small k-muted mt-2">
                        {formatRange(booking.priceMin, booking.priceMax)} · {formatMoney(booking.calloutFee)} call-out
                        fee · {when.format(booking.createdAt)} UTC · Ref {booking.token.slice(0, 8).toUpperCase()}
                      </p>
                    </div>
                    <a
                      className="k-link k-small inline-flex min-h-11 items-center"
                      href={`/bookings/${booking.token}`}
                    >
                      Confirmation page
                    </a>
                  </div>

                  {status === 'declined' ? (
                    <p className="k-small k-strong">
                      Declined. {site.confirmation.refundNotice}
                    </p>
                  ) : null}
                  {status === 'cancelled' ? (
                    <p className="k-small k-muted">
                      Cancelled by customer. {site.confirmation.refundNotice}
                    </p>
                  ) : null}

                  <dl className="grid gap-x-8 gap-y-3 border-t border-line pt-5 sm:grid-cols-2">
                    <div>
                      <dt className="k-small k-muted">Customer</dt>
                      <dd className="mt-1 [overflow-wrap:anywhere]">{booking.customerName}</dd>
                    </div>
                    <div>
                      <dt className="k-small k-muted">Phone</dt>
                      <dd className="mt-1 [overflow-wrap:anywhere]">{booking.customerPhone}</dd>
                    </div>
                    <div>
                      <dt className="k-small k-muted">Email</dt>
                      <dd className="mt-1 [overflow-wrap:anywhere]">{booking.customerEmail}</dd>
                    </div>
                    <div>
                      <dt className="k-small k-muted">Address</dt>
                      <dd className="mt-1 [overflow-wrap:anywhere]">{booking.address}</dd>
                    </div>
                    <div>
                      <dt className="k-small k-muted">Preferred days</dt>
                      <dd className="mt-1 [overflow-wrap:anywhere]">{booking.preferredDays}</dd>
                    </div>
                    {booking.note ? (
                      <div>
                        <dt className="k-small k-muted">Note</dt>
                        <dd className="mt-1 [overflow-wrap:anywhere]">{booking.note}</dd>
                      </div>
                    ) : null}
                  </dl>

                  {booking.photos.length > 0 ? (
                    <div className="border-t border-line pt-5">
                      <h3 className="k-small k-strong mb-3">Photos ({booking.photos.length})</h3>
                      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                        {booking.photos.map((photo) => (
                          <figure key={photo.id} className="grid gap-2">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={`/api/photos/${photo.id}`}
                              alt={photo.promptLabel}
                              className="aspect-[4/3] w-full rounded-card bg-surface-2 object-cover"
                            />
                            <figcaption className="k-small k-muted">{photo.promptLabel}</figcaption>
                          </figure>
                        ))}
                      </div>
                    </div>
                  ) : null}

                  {status !== 'cancelled' ? (
                    <div className="flex flex-wrap gap-3 border-t border-line pt-5">
                      {status !== 'accepted' ? (
                        <form action={updateBookingStatusAction}>
                          <input type="hidden" name="bookingId" value={booking.id} />
                          <input type="hidden" name="token" value={booking.token} />
                          <input type="hidden" name="status" value="accepted" />
                          <Button type="submit" variant={status === 'pending' ? 'primary' : 'secondary'}>
                            Accept
                          </Button>
                        </form>
                      ) : null}
                      {status !== 'declined' ? (
                        <form action={updateBookingStatusAction}>
                          <input type="hidden" name="bookingId" value={booking.id} />
                          <input type="hidden" name="token" value={booking.token} />
                          <input type="hidden" name="status" value="declined" />
                          <Button type="submit" variant="secondary">
                            Decline
                          </Button>
                        </form>
                      ) : null}
                      {status !== 'done' ? (
                        <form action={updateBookingStatusAction}>
                          <input type="hidden" name="bookingId" value={booking.id} />
                          <input type="hidden" name="token" value={booking.token} />
                          <input type="hidden" name="status" value="done" />
                          <Button type="submit" variant="secondary">
                            Mark done
                          </Button>
                        </form>
                      ) : null}
                    </div>
                  ) : null}
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </Chrome>
  );
}
