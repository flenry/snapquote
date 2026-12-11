import type { Metadata } from 'next';
import { Alert, Badge, ButtonLink, Card, EmptyState, Field } from '@/factory/ui/ui';
import { site } from '@/content/site';
import { store } from '@/content/plans';
import { describeYearly, formatMoney, quote } from '@/lib/money';
import { newCheckoutKey } from '@/lib/orders';
import { Chrome } from '../chrome';
import { TestModeBanner } from '../test-mode';
import { PayForm } from './pay-form';

export const metadata: Metadata = { title: 'Checkout' };
export const dynamic = 'force-dynamic';

const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value) ?? '';

function Line({ label, value, strong }: { label: React.ReactNode; value: string; strong?: boolean }) {
  return (
    <div className={`flex items-baseline justify-between gap-4 ${strong ? 'k-strong text-[1.125rem]' : ''}`}>
      <dt>{label}</dt>
      <dd className="tabular-nums">{value}</dd>
    </div>
  );
}

export default async function Checkout({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const plan = one(params.plan), period = one(params.period), typed = one(params.code);
  const priced = quote(plan, period, typed);
  if (!priced.ok) {
    return (
      <Chrome>
        <TestModeBanner />
        <div className="k-container k-section">
          <EmptyState title={site.checkout.noPlan.title} text={site.checkout.noPlan.text} action={<ButtonLink href="/pricing">{site.checkout.noPlan.action}</ButtonLink>} />
        </div>
      </Chrome>
    );
  }
  const { totals, code } = priced;
  const other = period === 'monthly' ? 'yearly' : 'monthly';
  const base = `/checkout?plan=${priced.plan.id}&period=${period}`;
  const applied = code.status === 'applied' ? code.code : '';
  const summary = (
    <Card className="grid gap-6" aria-labelledby="summary">
      <h2 id="summary" className="k-h3">{site.checkout.summary}</h2>
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="k-strong">{priced.plan.name}</p>
          <p className="k-small k-muted mt-1">{store.periods[priced.period]}, {priced.plan.note}</p>
          {priced.period === 'yearly' ? <p className="k-small mt-1" data-yearly-savings>{describeYearly(priced.plan.prices)}</p> : null}
          <a className="k-link k-small mt-2 inline-flex min-h-11 items-center" href={`/checkout?plan=${priced.plan.id}&period=${other}${applied ? `&code=${applied}` : ''}`}>
            Switch to {store.periods[other].toLowerCase()} ({formatMoney(priced.plan.prices[other])})
          </a>
        </div>
        <p className="tabular-nums">{formatMoney(totals.subtotal)}</p>
      </div>
      {/* A plain GET form: the code goes into the address, so it works without JavaScript. */}
      {code.status === 'applied' ? (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Badge>{code.code} · {code.label}</Badge>
          <a className="k-link k-small inline-flex min-h-11 items-center" href={base}>{site.checkout.code.remove}</a>
        </div>
      ) : (
        <>
        {code.status === 'unknown' ? (
          <Alert title={site.checkout.code.refused}><a className="k-link" href="#code">{site.checkout.code.label}: {site.checkout.code.unknown}</a></Alert>
        ) : null}
        <form action="/checkout" method="get" className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
          <input type="hidden" name="plan" value={priced.plan.id} />
          <input type="hidden" name="period" value={period} />
          <Field id="code" name="code" label={site.checkout.code.label} autoCapitalize="characters" spellCheck={false} maxLength={40}
            defaultValue={code.status === 'unknown' ? code.code : ''} error={code.status === 'unknown' ? site.checkout.code.unknown : undefined} />
          <button type="submit" className="k-btn k-btn-secondary sm:mb-[2px]">{site.checkout.code.action}</button>
        </form>
        </>
      )}
      <dl className="grid gap-3 border-t border-line pt-5">
        <Line label="Subtotal" value={formatMoney(totals.subtotal)} />
        {totals.discount ? <Line label={`Discount (${applied})`} value={`−${formatMoney(totals.discount)}`} /> : null}
        <Line label={store.tax.label} value={formatMoney(totals.tax)} />
        <div className="border-t border-line pt-3"><Line label="Total due today" value={formatMoney(totals.total)} strong /></div>
      </dl>
    </Card>
  );
  return (
    <Chrome>
      <TestModeBanner cards />
      <div className="k-container k-section !pt-10">
        <h1 className="k-h2">{site.checkout.title}</h1>
        <div className="mt-8">
          <PayForm plan={priced.plan.id} period={period} code={applied} checkoutKey={newCheckoutKey()} amount={formatMoney(totals.total)} summary={summary} />
        </div>
      </div>
    </Chrome>
  );
}
