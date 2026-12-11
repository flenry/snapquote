import { expect, test, type Page } from '@playwright/test';
import { expectAccessible, expectHouseTypeface } from './a11y';
import { site } from '../../src/content/site';
import { store } from '../../src/content/plans';
import { describeYearly, formatMoney, quote } from '../../src/lib/money';

const plan = store.plans[1]!;
const code = store.codes[0]!;
const card = { paid: '4242 4242 4242 4242', declined: '4000 0000 0000 0002' };

async function fillPayment(page: Page, values: { email?: string; number?: string; expiry?: string; cvc?: string } = {}) {
  await page.getByLabel('Email').fill(values.email ?? `journey-${Date.now()}@example.com`);
  await page.getByLabel('Name on card').fill('Mara Lind');
  await page.getByLabel('Card number').fill(values.number ?? card.paid);
  await page.getByLabel('Expiry date').fill(values.expiry ?? '12 / 39');
  await page.getByLabel('Security code').fill(values.cvc ?? '123');
}

const banner = (page: Page) => page.getByRole('note', { name: 'Test mode' });

test('a visitor picks a plan, sees what they pay, is refused politely, pays once, and the test is never mistaken for a sale', async ({ page, request }) => {
  test.setTimeout(300_000);
  const yearly = quote(plan.id, 'yearly', '');
  const discounted = quote(plan.id, 'yearly', code.code);
  if (!yearly.ok || !discounted.ok) throw new Error('the journey needs a priced plan');

  await page.goto('/');
  await expectHouseTypeface(page);
  await expect(banner(page)).toContainText(site.testMode.banner); // the home page shows prices too
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Pricing' }).click();
  await expect(page).toHaveURL(/\/pricing$/);
  await expect(banner(page)).toContainText(site.testMode.banner);
  await page.getByRole('link', { name: store.periods.yearly }).click();
  await expect(page.getByText(formatMoney(plan.prices.yearly), { exact: true })).toBeVisible();
  await expect(page.getByText(describeYearly(plan.prices, { year: false }), { exact: false }).first()).toBeVisible();
  await expectAccessible(page, 'pricing, yearly');
  await page.getByRole('link', { name: `Choose ${plan.name}` }).click();

  // What they pay, before paying: subtotal, tax, total, and a button that names the amount.
  await expect(page).toHaveURL(new RegExp(`/checkout\\?plan=${plan.id}&period=yearly`));
  await expect(banner(page)).toContainText(site.testMode.cards);
  const summary = page.locator('dl').first();
  await expect(summary).toContainText(formatMoney(yearly.totals.subtotal));
  await expect(summary).toContainText(formatMoney(yearly.totals.tax));
  await expect(summary).toContainText(formatMoney(yearly.totals.total));
  await expect(page.getByRole('button', { name: `${site.checkout.pay} ${formatMoney(yearly.totals.total)}` })).toBeVisible();
  await expect(page.getByText(describeYearly(plan.prices), { exact: true })).toBeVisible();
  await expectAccessible(page, 'checkout');

  // A code that is not known is explained at the field; the right one lowers the total.
  await page.getByLabel(site.checkout.code.label).fill('NOPE');
  await page.getByRole('button', { name: site.checkout.code.action }).click();
  await expect(page.getByLabel(site.checkout.code.label)).toHaveAccessibleDescription(new RegExp(site.checkout.code.unknown.replace(/[.]/g, '\\.')));
  await expect(page.locator('.k-alert')).toContainText(site.checkout.code.refused);
  await expect(page.locator('.k-alert').getByRole('link', { name: new RegExp(site.checkout.code.label) })).toHaveAttribute('href', '#code');
  await expect(page.getByLabel(site.checkout.code.label)).toHaveAttribute('aria-invalid', 'true');
  await page.getByLabel(site.checkout.code.label).fill(code.code.toLowerCase());
  await page.getByRole('button', { name: site.checkout.code.action }).click();
  await expect(page.getByText(`${code.code} · ${code.label}`)).toBeVisible();
  await expect(summary).toContainText(`−${formatMoney(discounted.totals.discount)}`);
  const pay = page.getByRole('button', { name: `${site.checkout.pay} ${formatMoney(discounted.totals.total)}` });
  await expect(pay).toBeVisible();

  // Wrong fields: a summary that links to each, a message at each, and the card number never sent back.
  await fillPayment(page, { email: 'not-an-address', number: '4242 4242 4242 4241', cvc: '1' });
  await pay.click();
  await expect(page.locator('.k-alert')).toContainText(site.checkout.refused.invalid);
  for (const label of ['Email', 'Card number', 'Security code']) await expect(page.getByLabel(label)).toHaveAttribute('aria-invalid', 'true');
  await expect(page.getByLabel('Card number')).toHaveValue('');
  expect(await page.content()).not.toContain('4242 4242 4242 4241');
  await expect(page.getByLabel('Email')).toHaveValue('not-an-address');
  await expectAccessible(page, 'checkout with errors');

  // A declined card stores nothing and says no money was taken.
  await fillPayment(page, { number: card.declined });
  await pay.click();
  await expect(page.locator('.k-alert')).toContainText(site.checkout.refused.declined);

  // Paid: the receipt shows the same total and says it was a test.
  const email = `journey-${Date.now()}@example.com`;
  await fillPayment(page, { email });
  await pay.click();
  await expect(page).toHaveURL(/\/orders\/[A-Za-z0-9_-]{43}$/);
  const receipt = page.url();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(site.receipt.title);
  await expect(page.getByText(site.testMode.order)).toBeVisible();
  await expect(banner(page)).toBeVisible();
  await expect(page.locator('dl')).toContainText(formatMoney(discounted.totals.total));
  await expect(page.locator('dl')).toContainText(email);
  await expectAccessible(page, 'receipt');

  // Sending the same checkout again leads to the same order, not a second one.
  await page.goBack();
  await expect(pay).toBeVisible();
  await fillPayment(page, { email });
  await pay.click();
  await expect(page).toHaveURL(receipt);

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`/checkout?plan=${plan.id}&period=monthly`);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
  // A refusal must be seen by whoever pressed Pay, at the bottom of a long phone page (found 6 Dec: it was 330px
  // above the screen and focus was lost, so the form looked reset).
  await fillPayment(page, { number: card.declined });
  await page.getByRole('button', { name: new RegExp(`^${site.checkout.pay} `) }).click();
  const refusal = page.locator('.k-alert');
  await expect(refusal).toContainText(site.checkout.refused.declined);
  await expect(refusal).toBeInViewport({ ratio: 1 });
  await expect(page.locator('[data-refusal]')).toBeFocused();
  await expectAccessible(page, 'checkout on a phone');
  await page.setViewportSize({ width: 1280, height: 800 });

  // Addresses that are not an order, or not a plan.
  const missing = await page.goto(`/orders/${'x'.repeat(43)}`);
  expect(missing!.status()).toBe(404);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await page.goto('/checkout?plan=gold&period=monthly');
  await expect(page.getByText(site.checkout.noPlan.title)).toBeVisible();

  const health = await request.get('/api/health');
  expect(await health.json()).toMatchObject({ status: 'ok', commit: expect.stringMatching(/\S/) });
});

test('choosing, paying and reading the receipt work without JavaScript', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  await page.goto(`/pricing?period=monthly`);
  await page.getByRole('link', { name: `Choose ${plan.name}` }).click();
  await page.getByLabel(site.checkout.code.label).fill(code.code);
  await page.getByRole('button', { name: site.checkout.code.action }).click();
  await expect(page.getByText(`${code.code} · ${code.label}`)).toBeVisible();
  await fillPayment(page, { number: card.declined });
  await page.getByRole('button', { name: new RegExp(`^${site.checkout.pay} `) }).click();
  await expect(page.locator('.k-alert')).toContainText(site.checkout.refused.declined);
  await expect(page.locator('.k-alert')).toBeInViewport({ ratio: 1 }); // the answer page opens at its top
  await fillPayment(page);
  await page.getByRole('button', { name: new RegExp(`^${site.checkout.pay} `) }).click();
  await expect(page).toHaveURL(/\/orders\//);
  await expect(page.getByText(site.testMode.order)).toBeVisible();
  await context.close();
});
