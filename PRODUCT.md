# snapquote

Scaffolded from the factory's pricing-checkout template: a landing site with plans and prices, a checkout that takes an order end to end, and a receipt. Payment goes through a small provider interface; the template ships only the `test` provider, which takes no money.

## Goals

- G1: A visitor compares plans, monthly or yearly, and starts checkout for one, on a phone or a laptop, with or without JavaScript.
- G2: At checkout they see exactly what they will pay (plan, discount, tax, total) and pay with one button that names the amount; anything wrong is explained next to the field it concerns.
- G3: Paying twice, or twice at once, places one order and charges once. An order keeps the prices it was placed at.
- G4: Nobody can mistake a test for a sale: while the test provider is in use every page that sells or shows an order says "Test mode: no money is taken", and every order is stored as a test and says so on its receipt.

## Acceptance checks

- G1: `/pricing` shows every plan in `src/content/plans.ts` with its monthly or yearly price; each plan's button opens `/checkout` for that plan and period. At 390 wide nothing scrolls sideways.
- G2: `/checkout?plan=pro&period=yearly` lists the plan, a subtotal, a tax line and the total; the code `SAVE10` adds a discount line and lowers the total; an unknown code is explained at the field. Paying with 4242 4242 4242 4242 opens a receipt with the same total; 4000 0000 0000 0002 is declined and nothing is stored; wrong fields are listed in a summary and marked at each field; the card number is never sent back into the page.
- G3: `tests/integration/orders.test.ts`: the same checkout sent three times at once stores one order and charges once; totals always add up (`tests/unit/money.test.ts`, seeded property test, and a database check).
- G4: With `PAYMENT_PROVIDER` unset or `test`, the home page, `/pricing`, `/checkout` and every receipt carry the banner; orders have `mode = 'test'`. An unknown `PAYMENT_PROVIDER` stops the page with an error instead of falling back to test.

## Core journey

Home → pricing (yearly) → checkout → wrong code → right code → wrong fields → declined card → paid → receipt → paying the same checkout again → a phone → a wrong receipt address. (`tests/e2e/core-journey.spec.ts`)

## First-release scope

Replace the plans, prices, codes and tax in `src/content/plans.ts` and the copy in `src/content/site.ts`, then rewrite this brief. Real payments need a provider in `src/lib/payments/` (for example Stripe Checkout) and the owner's approval of an account; until then the site stays in test mode. Not included: accounts, subscriptions that renew, refunds, invoices, sending the receipt email, express payment buttons.

## Reuse decisions

- Reused the factory landing template, the UI kit with its theme, the hosted accessibility gate and the pinned CI workflow; the hourly attempt limit follows the waiting-list template.
