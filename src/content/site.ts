import { store } from './plans';
import { formatMoney } from '@/lib/money';

/**
 * Everything the site says, in one file (prices and plans are in plans.ts). Replace the placeholder copy with the product's own; the pages only
 * arrange it. Keep sentences short and specific (DESIGN.md, "Words").
 */
export const site = {
  name: 'snapquote',
  description: 'One sentence that says what snapquote does and for whom.',
  nav: [
    { label: 'Features', href: '/#features' },
    { label: 'Pricing', href: '/pricing' },
    { label: 'Questions', href: '/#questions' },
  ],
  action: { label: 'See plans', href: '/pricing' },
  hero: {
    badge: 'New',
    title: 'Say the one thing snapquote does.',
    lead: 'Then one or two lines on who it is for and what changes for them. Name the outcome, not the technology.',
    secondary: { label: 'See how it works', href: '/#features' },
  },
  stats: [
    { figure: '3 min', text: 'to set up' },
    { figure: '0', text: 'accounts needed to try it' },
    { figure: '24/7', text: 'it keeps working' },
  ],
  features: {
    eyebrow: 'Features',
    title: 'What you can do with it.',
    lead: 'Three to six things, each one sentence. Lead with the one people came for.',
    items: [
      { title: 'The main thing', text: 'Say what it lets someone do, in their words.' },
      { title: 'The second thing', text: 'One sentence. A fact beats an adjective.' },
      { title: 'The third thing', text: 'What it saves, prevents or makes possible.' },
      { title: 'Works where you are', text: 'Phone, laptop, with or without an account.' },
      { title: 'Yours to keep', text: 'What happens to their data, said plainly.' },
      { title: 'The one to notice', text: 'A tinted card draws the eye. Use it once.', tint: 2 as const },
    ],
  },
  testimonial: {
    quote: 'Replace this with something a real person said about a real result.',
    name: 'Their name',
    role: 'Their role, their company',
    initials: 'TN',
  },
  pricing: {
    eyebrow: 'Pricing',
    title: 'Simple pricing.',
    lead: 'Say what each plan is for. Prices include everything except tax.',
    // From plans.ts, monthly; /pricing also shows yearly prices.
    tiers: store.plans.map((plan) => ({
      name: plan.name, price: formatMoney(plan.prices.monthly), note: `per month, ${plan.note}`, points: [...plan.points],
      action: `Choose ${plan.name}`, href: `/checkout?plan=${plan.id}&period=monthly`,
      ...('featured' in plan ? { featured: plan.featured, badge: plan.badge } : {}),
    })),
  },
  questions: {
    eyebrow: 'Questions',
    title: 'Asked before signing up.',
    items: [
      { question: 'What does it cost?', answer: 'Answer in one or two sentences. Link to the pricing section if it helps.' },
      { question: 'What happens to my data?', answer: 'Say what is stored, where, and how to delete it.' },
      { question: 'Can I stop at any time?', answer: 'Say yes or no first, then the detail.' },
    ],
  },
  closing: { title: 'One sentence that asks for the action.', action: 'See plans', href: '/pricing' },
  footer: {
    note: 'A line about who makes snapquote.',
    columns: [
      { title: 'Product', links: [{ label: 'Features', href: '/#features' }, { label: 'Pricing', href: '/pricing' }, { label: 'Questions', href: '/#questions' }] },
      { title: 'About', links: [{ label: 'Privacy', href: '/privacy' }] },
    ],
    legal: '© snapquote',
  },
  pricingPage: {
    title: 'Plans and prices.',
    lead: 'Pay monthly, or yearly for two months free. Change or stop at any time.',
  },
  checkout: {
    title: 'Checkout',
    summary: 'Your order',
    code: { label: 'Discount code', action: 'Apply', unknown: 'That code is not known. Check it, or pay without one.', refused: 'Discount not applied.', remove: 'Remove code' },
    contact: 'Contact',
    payment: 'Payment',
    emailHelp: 'Your receipt goes here.',
    pay: 'Pay',
    refused: {
      invalid: 'Payment not taken. Fix what is marked below.',
      declined: 'The card was declined. No money was taken. Try another card.',
      'not-a-test-card': 'Test mode takes only the test cards shown above. No money was taken.',
      'rate-limited': 'Too many payment attempts from here in the last hour. Wait an hour and try again.',
    },
    noPlan: { title: 'Choose a plan first.', text: 'This checkout does not know which plan you want.', action: 'See plans' },
  },
  receipt: {
    title: 'Thank you. Your order is in.',
    lead: 'A copy goes to the address below.',
  },
  testMode: {
    banner: 'Test mode: no money is taken.',
    cards: 'Pay with the test card 4242 4242 4242 4242, any future expiry and any 3 digits. 4000 0000 0000 0002 is declined.',
    order: 'Test order: no money was taken.',
  },
};
