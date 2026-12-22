import { site } from './site';

export const demoHome = {
  ...site,
  action: { ...site.action, label: 'Try a sample' },
  hero: {
    ...site.hero,
    title: 'See how a photo helps price a repair.',
    lead: 'Choose a job to explore an example photo, a typical price range and a simulated confirmation.',
  },
  jobs: {
    ...site.jobs,
    title: 'Pick a sample job.',
    lead: 'The prompts below show what a tradesperson would ask for. Each demo includes one example photo.',
  },
  howItWorks: {
    eyebrow: 'How it works',
    title: 'From job to sample confirmation.',
    items: [
      site.howItWorks.items[0]!,
      { title: '2. Review a sample', text: 'See one example photo and a fictional customer’s request.', tint: 2 as const },
      { title: '3. Simulate confirmation', text: 'Preview the result without sending a request or paying a fee.' },
    ],
    lead: 'You can repeat the demo for any job.',
  },
  questions: {
    eyebrow: 'Questions',
    title: 'About this demo',
    items: [
      { question: 'Can I book a visit?', answer: 'No. No appointment is made and no payment is taken.' },
      { question: 'Can I use my own photos?', answer: 'No. The demo uses fixed photos and fictional details only.' },
    ],
  },
  closing: { ...site.closing, title: 'Try another sample job.' },
};
