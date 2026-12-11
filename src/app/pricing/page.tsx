import type { Metadata } from 'next';
import { ButtonLink, PricingTiers } from '@/factory/ui/ui';
import { site } from '@/content/site';
import { store, type Period } from '@/content/plans';
import { describeYearly, formatMoney } from '@/lib/money';
import { Chrome } from '../chrome';
import { TestModeBanner } from '../test-mode';

export const metadata: Metadata = { title: 'Pricing' };
export const dynamic = 'force-dynamic';

const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

export default async function Pricing({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const period: Period = one((await searchParams).period) === 'yearly' ? 'yearly' : 'monthly';
  const tiers = store.plans.map((plan) => ({
    name: plan.name,
    price: formatMoney(plan.prices[period]),
    // Yearly says what it saves: that is the reason to pick it.
    note: period === 'yearly' ? `a year (${describeYearly(plan.prices, { year: false })}), ${plan.note}` : `per month, ${plan.note}`,
    points: [...plan.points],
    action: `Choose ${plan.name}`,
    href: `/checkout?plan=${plan.id}&period=${period}`,
    ...('featured' in plan ? { featured: plan.featured, badge: plan.badge } : {}),
  }));
  return (
    <Chrome>
      <TestModeBanner />
      <div className="k-container k-section">
        <h1 className="k-h2">{site.pricingPage.title}</h1>
        <p className="k-lead mt-5 max-w-[40rem]">{site.pricingPage.lead}</p>
        {/* Links, not a toggle: the choice is in the address, so it works without JavaScript and can be shared. */}
        <nav aria-label="Billing period" className="mt-8 inline-flex gap-1 rounded-[var(--radius-control)] border border-line p-1">
          {(Object.keys(store.periods) as Period[]).map((p) => (
            <ButtonLink key={p} href={`/pricing?period=${p}`} aria-current={p === period ? 'page' : undefined}
              variant={p === period ? 'primary' : 'secondary'} className={p === period ? undefined : '!border-transparent !bg-transparent'}>{store.periods[p]}</ButtonLink>
          ))}
        </nav>
        <div className="mt-10"><PricingTiers tiers={tiers} /></div>
      </div>
    </Chrome>
  );
}
