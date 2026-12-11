import { ButtonLink, CallToAction, Faq, FeatureGrid, Hero, PricingTiers, Section, Stats, Testimonial } from '@/factory/ui/ui';
import { site } from '@/content/site';
import { Chrome } from './chrome';
import { TestModeBanner } from './test-mode';

// Rendered per request: whether the test banner shows depends on the payment provider configured at run time.
export const dynamic = 'force-dynamic';

export default function Home() {
  return (
    <Chrome>
      {/* The home page shows prices and "Choose" links, so it says test mode too. */}
      <TestModeBanner />
      <Hero
        badge={site.hero.badge}
        title={site.hero.title}
        lead={site.hero.lead}
        actions={<>
          <a className="k-btn k-btn-lg k-tint-2" href={site.action.href}>{site.action.label}</a>
          <ButtonLink variant="secondary" size="lg" href={site.hero.secondary.href}>{site.hero.secondary.label}</ButtonLink>
        </>}
      />
      <section className="k-container py-12 sm:py-16" aria-label="In short"><Stats items={site.stats} /></section>
      <Section id="features" eyebrow={site.features.eyebrow} title={site.features.title} lead={site.features.lead}>
        <FeatureGrid items={site.features.items} />
      </Section>
      <section className="k-container k-section !pt-0" aria-label="What people say"><Testimonial {...site.testimonial} /></section>
      <Section id="pricing" eyebrow={site.pricing.eyebrow} title={site.pricing.title} lead={site.pricing.lead}>
        <PricingTiers tiers={site.pricing.tiers} />
      </Section>
      <Section id="questions" eyebrow={site.questions.eyebrow} title={site.questions.title}>
        <Faq items={site.questions.items} />
      </Section>
      <CallToAction {...site.closing} />
    </Chrome>
  );
}
