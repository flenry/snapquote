import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ButtonLink, Card } from '@/factory/ui/ui';
import { site } from '@/content/site';
import { store } from '@/content/plans';
import { db } from '@/db/client';
import { formatMoney } from '@/lib/money';
import { getOrder } from '@/lib/orders';
import { Chrome } from '../../chrome';
import { TestModeBanner } from '../../test-mode';

export const metadata: Metadata = { title: 'Your order', robots: { index: false } };
export const dynamic = 'force-dynamic';

const when = new Intl.DateTimeFormat(store.locale, { dateStyle: 'long', timeStyle: 'short', timeZone: 'UTC' });

export default async function Receipt({ params }: { params: Promise<{ token: string }> }) {
  const order = await getOrder(db(), (await params).token);
  if (!order) notFound();
  const rows: [string, string][] = [
    ['Plan', `${order.planName}, ${store.periods[order.period as keyof typeof store.periods] ?? order.period}`],
    ['Subtotal', formatMoney(order.subtotal)],
    ...(order.discount ? [[`Discount (${order.discountCode})`, `−${formatMoney(order.discount)}`] as [string, string]] : []),
    ['Tax', formatMoney(order.tax)],
    ['Total paid', formatMoney(order.total)],
    ['Receipt sent to', order.email],
    ['Placed', `${when.format(order.createdAt)} UTC`],
    ['Order number', order.token.slice(0, 8).toUpperCase()],
  ];
  return (
    <Chrome>
      <TestModeBanner />
      <div className="k-container k-section !pt-10">
        <h1 className="k-h2">{site.receipt.title}</h1>
        <p className="k-lead mt-4">{site.receipt.lead}</p>
        {/* The order itself says whether money was taken, whatever the site is set to now. */}
        {order.mode === 'test' ? <p className="k-strong mt-6" data-order-mode="test">{site.testMode.order}</p> : null}
        <Card className="mt-8 max-w-[36rem]">
          <dl className="grid gap-3">
            {rows.map(([label, value]) => (
              <div key={label} className={`flex items-baseline justify-between gap-4 ${label === 'Total paid' ? 'k-strong border-t border-line pt-3' : ''}`}>
                <dt className={label === 'Total paid' ? '' : 'k-muted'}>{label}</dt>
                <dd className="text-right tabular-nums [overflow-wrap:anywhere]">{value}</dd>
              </div>
            ))}
          </dl>
        </Card>
        <div className="mt-8"><ButtonLink variant="secondary" href="/">Back to the home page</ButtonLink></div>
      </div>
    </Chrome>
  );
}
