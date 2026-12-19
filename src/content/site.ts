import type { BookingStatus } from '@/lib/bookings';

/**
 * Everything Snapquote says, in one file (jobs and prices are in jobs.ts).
 * Keep copy plain, short and specific (DESIGN.md, "Words"). No emoji.
 */
export const site = {
  name: 'Snapquote',
  description: 'Photo-first flat-rate booking for small domestic trade jobs. Send photos, see the price range, and book the visit.',
  nav: [
    { label: 'Jobs', href: '/#jobs' },
    { label: 'How it works', href: '/#how-it-works' },
    { label: 'Questions', href: '/#questions' },
    { label: 'Owner', href: '/owner' },
  ],
  action: { label: 'Book a job', href: '/#jobs' },
  hero: {
    badge: 'Photo-first flat-rate booking',
    title: 'Snap photos of the job. Book the visit up front.',
    lead: 'Pick a common repair, add 1 to 3 phone photos, and pay the minimum call-out fee. No wasted quote visits or back-and-forth calls.',
    secondary: { label: 'How it works', href: '/#how-it-works' },
  },
  stats: [
    { figure: '1–3', text: 'guided photos per job' },
    { figure: 'Upfront', text: 'price range before you pay' },
    { figure: '0', text: 'accounts needed to book' },
  ],
  jobs: {
    eyebrow: 'Common jobs',
    title: 'Pick your job to see photo prompts and book.',
    lead: 'Every job shows its typical price range and the minimum call-out fee paid today. The call-out fee is credited toward the final bill.',
  },
  howItWorks: {
    eyebrow: 'How it works',
    title: 'Three steps instead of an unpaid quote trip.',
    lead: 'Photos let the tradesperson bring the right parts and confirm the job before driving over.',
    items: [
      {
        title: '1. Pick a common job',
        text: 'See the realistic price range and the minimum call-out fee before you start.',
      },
      {
        title: '2. Snap 1 to 3 guided photos',
        text: 'Each job tells you exactly what to photograph, like your fuse box with the door open.',
        tint: 2 as const,
      },
      {
        title: '3. Pay the call-out fee and confirm',
        text: 'You get a private confirmation link where you can track status or cancel until accepted.',
      },
    ],
  },
  questions: {
    eyebrow: 'Questions',
    title: 'Asked before booking.',
    items: [
      {
        question: 'What does the call-out fee cover?',
        answer: 'The call-out fee reserves the visit and is credited toward the final job price. You see the typical total range before booking.',
      },
      {
        question: 'What if I cancel or the tradesperson cannot take the job?',
        answer: 'You can cancel from your confirmation link any time before the booking is accepted. If you cancel or the booking is declined, the call-out fee would be refunded (in test mode, no money is taken).',
      },
      {
        question: 'Who can see my photos and address?',
        answer: 'Only the trades owner after signing in and anyone with your private booking link. Photos are never listed publicly.',
      },
      {
        question: 'Is my card charged right now?',
        answer: 'No. Snapquote runs in test mode right now and accepts only test card numbers. No real money is taken.',
      },
    ],
  },
  closing: {
    title: 'Ready to get that repair booked?',
    action: 'See jobs and prices',
    href: '/#jobs',
  },
  footer: {
    note: 'Photo-first flat-rate booking for solo trades.',
    columns: [
      {
        title: 'Booking',
        links: [
          { label: 'Jobs', href: '/#jobs' },
          { label: 'How it works', href: '/#how-it-works' },
          { label: 'Questions', href: '/#questions' },
        ],
      },
      {
        title: 'Trades owner',
        links: [
          { label: 'Owner sign-in', href: '/owner' },
          { label: 'Privacy', href: '/privacy' },
        ],
      },
    ],
    legal: '© Snapquote',
  },
  booking: {
    title: 'Book your visit',
    summary: 'Job summary',
    photosHeading: 'Job photos',
    photosLead: 'JPEG, PNG or WebP up to 8 MB each. On a phone, tapping Choose photo lets you use your camera.',
    detailsHeading: 'Your details',
    paymentHeading: 'Call-out fee payment',
    payPrefix: 'Pay',
    paySuffix: 'and book',
    refused: {
      'demo-only': 'Demo only. Booking is disabled. Return to the jobs list to try a sample.',
      invalid: 'Booking not placed. Fix what is marked below.',
      declined: 'The card was declined. No money was taken. Try another card.',
      'not-a-test-card': 'Test mode takes only the test cards shown above. No money was taken.',
      'rate-limited': 'Too many payment attempts from here in the last hour. Wait an hour and try again.',
    },
    noJob: {
      title: 'Pick a job first.',
      text: 'This booking page needs a job from the list before it can show photo prompts and pricing.',
      action: 'See jobs',
    },
  },
  confirmation: {
    lead: 'Save this private page address to check status or cancel before the tradesperson accepts.',
    refundNotice: 'In test mode, the call-out fee would be refunded.',
    cancelHelp: 'You can cancel this booking until the tradesperson accepts it.',
    cancelAction: 'Cancel booking',
    deleteHeading: 'Remove your booking',
    deleteHelp: 'You can permanently delete this booking and all of its photos.',
    deleteAction: 'Delete this booking and its photos',
    deleteConfirmText: 'This permanently deletes your booking details and uploaded photos. This cannot be undone.',
    deleteConfirmAction: 'Confirm delete',
    statusLabels: {
      pending: 'Pending review',
      accepted: 'Accepted',
      declined: 'Declined',
      done: 'Done',
      cancelled: 'Cancelled',
    } satisfies Record<BookingStatus, string>,
    statusTitles: {
      pending: 'Your booking is in.',
      accepted: 'Your booking is accepted.',
      declined: 'This booking was declined.',
      done: 'This job is done.',
      cancelled: 'Your booking is cancelled.',
    } satisfies Record<BookingStatus, string>,
    statusMessages: {
      pending: 'The tradesperson will review your photos and mark the booking accepted or declined.',
      accepted: 'The tradesperson accepted your booking and will follow up to confirm your arrival window.',
      declined: 'The tradesperson could not take this booking. In test mode, the call-out fee would be refunded.',
      done: 'The tradesperson marked this booking complete.',
      cancelled: 'You cancelled this booking. In test mode, the call-out fee would be refunded.',
    } satisfies Record<BookingStatus, string>,
  },
  owner: {
    title: 'Owner bookings',
    signInTitle: 'Owner sign-in',
    signInLead: 'Sign in with the owner password set on the server to review bookings and photos.',
    notConfigured: 'Owner password is not set yet. Run pnpm owner:password on the server to set it.',
    wrongPassword: 'That password did not match. Try again.',
    rateLimited: 'Too many sign-in attempts from here. Wait 15 minutes and try again.',
    busy: 'Sign-in is busy right now. Try again in a moment.',
    emptyTitle: 'No bookings yet.',
    emptyText: 'Customer bookings will appear here newest first with their photos and contact details.',
  },
  testMode: {
    banner: 'Test mode: no money is taken.',
    cards: 'Pay with test card 4242 4242 4242 4242, any future expiry and any 3 digits. 4000 0000 0000 0002 is declined.',
    order: 'Test booking: no money was taken.',
  },
};
