import { Badge, ButtonLink, CallToAction, Card, Faq, FeatureGrid, Hero, Section, Stats } from '@/factory/ui/ui';
import { store } from '@/content/jobs';
import { site } from '@/content/site';
import { formatMoney, formatRange } from '@/lib/money';
import { Chrome } from './chrome';
import { TestModeBanner } from './test-mode';

// Rendered per request: whether the test banner shows depends on the payment provider configured at run time.
export const dynamic = 'force-dynamic';

export default function Home() {
  return (
    <Chrome>
      <TestModeBanner />
      <Hero
        badge={site.hero.badge}
        title={site.hero.title}
        lead={site.hero.lead}
        actions={
          <>
            <a className="k-btn k-btn-lg k-tint-2" href={site.action.href}>
              {site.action.label}
            </a>
            <ButtonLink variant="secondary" size="lg" href={site.hero.secondary.href}>
              {site.hero.secondary.label}
            </ButtonLink>
          </>
        }
      />
      <section className="k-container py-12 sm:py-16" aria-label="In short">
        <Stats items={site.stats} />
      </section>
      <Section id="jobs" eyebrow={site.jobs.eyebrow} title={site.jobs.title} lead={site.jobs.lead}>
        <div className="grid items-stretch gap-4 sm:grid-cols-2 lg:grid-cols-3 lg:gap-6">
          {store.jobs.map((job) => (
            <Card
              key={job.id}
              tint={job.featured ? 1 : undefined}
              raised={job.featured}
              className="flex flex-col gap-5"
            >
              <div className="flex items-start justify-between gap-3">
                <h3 className="k-h3">{job.name}</h3>
                {job.badge ? <Badge>{job.badge}</Badge> : null}
              </div>
              <div>
                <p className="k-price">{formatRange(job.priceMin, job.priceMax)}</p>
                <p className={job.featured ? 'k-small mt-1 opacity-90' : 'k-small k-muted mt-1'}>
                  {formatMoney(job.calloutFee)} call-out fee · {job.duration}
                </p>
              </div>
              <p className={job.featured ? undefined : 'k-muted'}>{job.summary}</p>
              <ul className="k-ticks">
                {job.photoPrompts.map((prompt) => (
                  <li key={prompt.id}>
                    {prompt.label}
                    {prompt.required ? '' : ' (optional)'}
                  </li>
                ))}
              </ul>
              <div className="mt-auto pt-2">
                <a
                  className={`k-btn w-full ${job.featured ? 'k-tint-2' : 'k-btn-secondary'}`}
                  href={`/book?job=${job.id}`}
                  aria-label={`Book ${job.name}`}
                >
                  Book this job
                </a>
              </div>
            </Card>
          ))}
        </div>
      </Section>
      <Section
        id="how-it-works"
        eyebrow={site.howItWorks.eyebrow}
        title={site.howItWorks.title}
        lead={site.howItWorks.lead}
      >
        <FeatureGrid items={site.howItWorks.items} />
      </Section>
      <Section id="questions" eyebrow={site.questions.eyebrow} title={site.questions.title}>
        <Faq items={site.questions.items} />
      </Section>
      <CallToAction {...site.closing} />
    </Chrome>
  );
}
