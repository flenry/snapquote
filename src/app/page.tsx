import { demoOnly } from '@/lib/demo-only';
import { ButtonLink, CallToAction, Card, Faq, FeatureGrid, Hero, Section, Stats } from '@/factory/ui/ui';
import { store } from '@/content/jobs';
import { demoHome } from '@/content/demo-home';
import { site as normalHome } from '@/content/site';
import { formatMoney, formatRange } from '@/lib/money';
import { Chrome } from './chrome';
import { TestModeBanner } from './test-mode';

// Rendered per request: whether the test banner shows depends on the payment provider configured at run time.
export const dynamic = 'force-dynamic';

export default function Home() {
  const demo = demoOnly();
  const site = demo ? demoHome : normalHome;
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
      {!demo && (
        <section className="k-container py-12 sm:py-16" aria-label="In short">
          <Stats items={site.stats} />
        </section>
      )}
      <Section id="jobs" eyebrow={site.jobs.eyebrow} title={site.jobs.title} lead={site.jobs.lead}>
        <div className="grid items-stretch gap-4 sm:grid-cols-2 lg:grid-cols-3 lg:gap-6">
          {store.jobs.map((job) => (
            <Card key={job.id} className="flex flex-col gap-5">
              <h3 className="k-h3">{job.name}</h3>
              <div>
                <p className="k-price">{formatRange(job.priceMin, job.priceMax)}</p>
                <p className="k-small k-muted mt-1">
                  {formatMoney(job.calloutFee)} call-out fee · {job.duration}
                </p>
              </div>
              <p className="k-muted">{job.summary}</p>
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
                  className="k-btn k-btn-secondary w-full"
                  href={`/book?job=${job.id}`}
                  aria-label={`${demo ? 'Preview' : 'Book'} ${job.name}`}
                >
                  {demo ? 'Preview sample' : 'Book this job'}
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
