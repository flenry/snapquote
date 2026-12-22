import { resolve } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { expectAccessible, expectHouseTypeface } from './a11y';
import { store } from '../../src/content/jobs';
import { site } from '../../src/content/site';
import { formatMoney, formatRange } from '../../src/lib/money';

const job = store.jobs[0]!; // outlet-or-switch: 1 required photo, 1 optional photo
const card = { paid: '4242 4242 4242 4242', declined: '4000 0000 0000 0002' };

const DEMO_PHOTO = resolve(process.cwd(), `demo/photos/${job.id}.jpg`);

test.skip(process.env.SNAPQUOTE_JOURNEY !== 'booking', 'the public site is a demo; this journey writes bookings');

const banner = (page: Page) => page.getByRole('note', { name: 'Test mode' });

async function fillCustomerAndCard(
  page: Page,
  values: {
    customerName?: string;
    customerPhone?: string;
    customerEmail?: string;
    address?: string;
    preferredDays?: string;
    note?: string;
    number?: string;
    expiry?: string;
    cvc?: string;
  } = {},
) {
  await page.getByLabel('Your name').fill(values.customerName ?? 'Mara Lind');
  await page.getByLabel('Phone number').fill(values.customerPhone ?? '555-0192');
  await page.getByLabel('Email').fill(values.customerEmail ?? `journey-${Date.now()}@example.com`);
  await page.getByLabel('Street address').fill(values.address ?? '412 Oak Street, Apt 3B');
  await page.getByLabel('Preferred days and times').fill(values.preferredDays ?? 'Tue or Thu mornings');
  await page.getByLabel('Note for the tradesperson (optional)').fill(values.note ?? 'Buzz 3B at the gate.');
  await page.getByLabel('Name on card').fill('Mara Lind');
  await page.getByLabel('Card number').fill(values.number ?? card.paid);
  await page.getByLabel('Expiry date').fill(values.expiry ?? '12 / 39');
  await page.getByLabel('Security code').fill(values.cvc ?? '123');
}

test('customer books with photos, pays call-out fee, confirms, cancels, and owner manages bookings', async ({
  page,
  request,
}) => {
  test.setTimeout(300_000);

  // 1. Home page lists jobs with price range and call-out fee.
  await page.goto('/');
  await expectHouseTypeface(page);
  await expect(banner(page)).toContainText(site.testMode.banner);
  for (const item of store.jobs) {
    await expect(page.getByRole('heading', { name: item.name })).toBeVisible();
  }
  await expect(page.getByText(formatRange(job.priceMin, job.priceMax)).first()).toBeVisible();
  await expect(page.getByText(`${formatMoney(job.calloutFee)} call-out fee`).first()).toBeVisible();
  await expectAccessible(page, 'home');

  // Start booking for the first job.
  await page.getByRole('link', { name: `Book ${job.name}` }).click();
  await expect(page).toHaveURL(new RegExp(`/book\\?job=${job.id}$`));
  await expect(banner(page)).toContainText(site.testMode.banner);
  await expect(banner(page)).toContainText(site.testMode.cards);
  await expect(page.locator('dl').first()).toContainText(formatRange(job.priceMin, job.priceMax));
  await expect(page.locator('dl').first()).toContainText(formatMoney(job.calloutFee));
  const payButton = page.getByRole('button', {
    name: `${site.booking.payPrefix} ${formatMoney(job.calloutFee)} ${site.booking.paySuffix}`,
  });
  await expect(payButton).toBeVisible();
  await expectAccessible(page, 'booking page');

  // 2. Photo prompts: accept="image/*", refused file says why next to it, valid photo can be replaced/removed.
  const requiredPrompt = job.photoPrompts[0]!;
  const photoInput = page.locator(`#photo-input-${requiredPrompt.id}`);
  await expect(photoInput).toHaveAttribute('accept', 'image/*');

  // Upload invalid file (plain text) -> refused right next to prompt.
  await photoInput.setInputFiles({
    name: 'not-a-photo.txt',
    mimeType: 'text/plain',
    buffer: Buffer.from('just some text'),
  });
  const promptCard = page.locator(`[data-photo-prompt="${requiredPrompt.id}"]`);
  await expect(promptCard).toContainText(/JPEG, PNG or WebP/i);

  // Upload valid sample JPEG -> preview + Replace/Remove appear; Remove clears it; re-upload for checkout.
  await photoInput.setInputFiles(DEMO_PHOTO);
  await expect(promptCard.getByRole('button', { name: 'Replace photo' })).toBeVisible();
  await expect(promptCard.getByRole('button', { name: 'Remove photo' })).toBeVisible();
  await promptCard.getByRole('button', { name: 'Remove photo' }).click();
  await expect(promptCard.getByRole('button', { name: 'Remove photo' })).toBeHidden();
  await photoInput.setInputFiles(DEMO_PHOTO);

  // 3. Invalid fields show top error summary + field messages, never echo card number.
  await fillCustomerAndCard(page, {
    customerEmail: 'not-an-email',
    number: '4242 4242 4242 4241',
    cvc: '1',
  });
  await payButton.click();
  await expect(page.locator('.k-alert')).toContainText(site.booking.refused.invalid);
  for (const label of ['Email', 'Card number', 'Security code']) {
    await expect(page.getByLabel(label)).toHaveAttribute('aria-invalid', 'true');
  }
  await expect(page.getByLabel('Card number')).toHaveValue('');
  expect(await page.content()).not.toContain('4242 4242 4242 4241');
  await expectAccessible(page, 'booking with errors');

  // 4. Declined test card stores nothing and says no money was taken.
  await fillCustomerAndCard(page, { number: card.declined });
  await payButton.click();
  await expect(page.locator('.k-alert')).toContainText(site.booking.refused.declined);

  // 5. Paid test booking -> unguessable confirmation URL with job, range, fee, photo, status.
  const email = `journey-${Date.now()}@example.com`;
  await fillCustomerAndCard(page, { customerEmail: email });
  await payButton.click();
  await expect(page).toHaveURL(/\/bookings\/[A-Za-z0-9_-]{43}$/);
  const confirmationUrl = page.url();
  const bookingToken = confirmationUrl.split('/bookings/')[1]!;
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(site.confirmation.statusTitles.pending);
  await expect(page.getByText(site.testMode.order)).toBeVisible();
  await expect(banner(page)).toBeVisible();
  await expect(page.locator('[data-booking-status="pending"]')).toHaveText('Pending review');
  await expect(page.locator('dl')).toContainText(job.name);
  await expect(page.locator('dl')).toContainText(formatRange(job.priceMin, job.priceMax));
  await expect(page.locator('dl')).toContainText(formatMoney(job.calloutFee));
  await expect(page.locator('dl')).toContainText(email);

  const confirmImgs = page.locator('figure img');
  const confirmImgCount = await confirmImgs.count();
  expect(confirmImgCount).toBeGreaterThan(0);
  const img = confirmImgs.first();
  await expect(img).toBeVisible();
  const imgSrc = await img.getAttribute('src');
  expect(imgSrc).toMatch(/^\/api\/photos\/\d+\?token=/);
  const photoId = imgSrc!.match(/^\/api\/photos\/(\d+)/)![1]!;
  for (let i = 0; i < confirmImgCount; i++) {
    const item = confirmImgs.nth(i);
    await expect(item).toBeVisible();
    await expect.poll(() => item.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0)).toBe(true);
  }
  await expectAccessible(page, 'confirmation');

  // Photo access control: denied without token or with wrong token, allowed with booking token.
  expect((await request.get(`/api/photos/${photoId}`)).status()).toBe(404);
  expect((await request.get(`/api/photos/${photoId}?token=${'a'.repeat(43)}`)).status()).toBe(404);
  const authedPhoto = await request.get(`/api/photos/${photoId}?token=${bookingToken}`);
  expect(authedPhoto.status()).toBe(200);
  expect(authedPhoto.headers()['content-type']).toBe('image/jpeg');
  expect(authedPhoto.headers()['cache-control']).toContain('private');

  // Idempotency: going back and submitting the same checkout again leads to the same booking URL.
  await page.goBack();
  await expect(payButton).toBeVisible();
  await photoInput.setInputFiles(DEMO_PHOTO);
  await fillCustomerAndCard(page, { customerEmail: email });
  await payButton.click();
  await expect(page).toHaveURL(confirmationUrl);

  // Customer can cancel a pending booking until the owner accepts, then permanently delete it and its photos.
  await page.goto(`/book?job=${job.id}`);
  await page.locator(`#photo-input-${requiredPrompt.id}`).setInputFiles(DEMO_PHOTO);
  await fillCustomerAndCard(page, { customerName: 'Cancel Test', customerEmail: `cancel-${Date.now()}@example.com` });
  await payButton.click();
  await expect(page).toHaveURL(/\/bookings\/[A-Za-z0-9_-]{43}$/);
  const cancelUrl = page.url();
  const cancelToken = cancelUrl.split('/bookings/')[1]!;
  const cancelPhotoSrc = await page.locator('figure img').first().getAttribute('src');
  const cancelPhotoId = cancelPhotoSrc!.match(/^\/api\/photos\/(\d+)/)![1]!;
  await page.getByRole('button', { name: site.confirmation.cancelAction }).click();
  await expect(page.locator('[data-booking-status="cancelled"]')).toHaveText('Cancelled');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(site.confirmation.statusTitles.cancelled);
  await expect(page.getByText(/would be refunded/i)).toBeVisible();
  await expect(page.getByRole('button', { name: site.confirmation.cancelAction })).toBeHidden();
  await expectAccessible(page, 'cancelled confirmation');

  await page.getByText(site.confirmation.deleteAction).click();
  await page.getByRole('button', { name: site.confirmation.deleteConfirmAction }).click();
  await expect(page).toHaveURL(/\/$/);
  expect((await request.get(cancelUrl)).status()).toBe(404);
  expect((await request.get(`/api/photos/${cancelPhotoId}?token=${cancelToken}`)).status()).toBe(404);

  // 6. Owner sign-in page (no sign-up page) and optional full owner accept/done/decline flow when OWNER_PASSWORD is set.
  await page.goto('/owner');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(site.owner.signInTitle);
  await expect(page.getByRole('link', { name: /sign up/i })).toHaveCount(0);
  await expectAccessible(page, 'owner sign-in');

  const ownerPassword = process.env.OWNER_PASSWORD;
  if (ownerPassword) {
    await page.getByLabel('Owner password').fill('definitely-wrong-password');
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page.locator('.k-alert')).toContainText(site.owner.wrongPassword);

    await page.getByLabel('Owner password').fill(ownerPassword);
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(site.owner.title);

    const cardForFirst = page.locator(`[data-owner-booking="${bookingToken}"]`);
    await expect(cardForFirst).toBeVisible();
    await expect(cardForFirst).toContainText(email);
    const ownerImgs = page.locator('figure img');
    const ownerImgCount = await ownerImgs.count();
    expect(ownerImgCount).toBeGreaterThan(0);
    for (let i = 0; i < ownerImgCount; i++) {
      const item = ownerImgs.nth(i);
      await expect(item).toBeVisible();
      await expect.poll(() => item.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0)).toBe(true);
    }
    await expectAccessible(page, 'owner dashboard');

    // Accept -> verify confirmation heading and that Cancel is hidden.
    await cardForFirst.getByRole('button', { name: 'Accept' }).click();
    await expect(cardForFirst.locator('[data-booking-status="accepted"]')).toHaveText('Accepted');
    await page.goto(confirmationUrl);
    await expect(page.locator('[data-booking-status="accepted"]')).toHaveText('Accepted');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(site.confirmation.statusTitles.accepted);
    await expect(page.getByRole('button', { name: site.confirmation.cancelAction })).toBeHidden();

    // Mark done -> verify confirmation heading.
    await page.goto('/owner');
    await cardForFirst.getByRole('button', { name: 'Mark done' }).click();
    await expect(cardForFirst.locator('[data-booking-status="done"]')).toHaveText('Done');
    await page.goto(confirmationUrl);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(site.confirmation.statusTitles.done);

    // Mark declined -> verify refund notice & confirmation heading, then sign out.
    await page.goto('/owner');
    await cardForFirst.getByRole('button', { name: 'Decline' }).click();
    await expect(cardForFirst.locator('[data-booking-status="declined"]')).toHaveText('Declined');
    await expect(cardForFirst).toContainText(/would be refunded/i);
    await page.getByRole('button', { name: 'Sign out' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(site.owner.signInTitle);

    // Customer deletes the declined booking so the journey leaves no bookings behind.
    await page.goto(confirmationUrl);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(site.confirmation.statusTitles.declined);
    await page.getByText(site.confirmation.deleteAction).click();
    await page.getByRole('button', { name: site.confirmation.deleteConfirmAction }).click();
    await expect(page).toHaveURL(/\/$/);
  } else {
    // Without owner sign-in, cancel and delete the first booking so the live site stays clean.
    await page.goto(confirmationUrl);
    await page.getByRole('button', { name: site.confirmation.cancelAction }).click();
    await expect(page.locator('[data-booking-status="cancelled"]')).toHaveText('Cancelled');
    await page.getByText(site.confirmation.deleteAction).click();
    await page.getByRole('button', { name: site.confirmation.deleteConfirmAction }).click();
    await expect(page).toHaveURL(/\/$/);
  }

  expect((await request.get(confirmationUrl)).status()).toBe(404);
  expect((await request.get(`/api/photos/${photoId}?token=${bookingToken}`)).status()).toBe(404);

  // 7. Phone viewport (390px): no horizontal overflow, refusal alert scrolls into view and takes focus.
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
  await page.goto(`/book?job=${job.id}`);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
  await page.locator(`#photo-input-${requiredPrompt.id}`).setInputFiles(DEMO_PHOTO);
  await fillCustomerAndCard(page, { number: card.declined });
  await payButton.click();
  const refusal = page.locator('.k-alert');
  await expect(refusal).toContainText(site.booking.refused.declined);
  await expect(refusal).toBeInViewport({ ratio: 1 });
  await expect(page.locator('[data-refusal]')).toBeFocused();
  await expectAccessible(page, 'booking on phone');
  await page.setViewportSize({ width: 1280, height: 800 });

  // 8. Missing routes, /book without a job (with real h1), and /api/health.
  const missing = await page.goto(`/bookings/${'x'.repeat(43)}`);
  expect(missing!.status()).toBe(404);
  await page.goto('/book');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(site.booking.title);
  await expect(page.getByText(site.booking.noJob.title)).toBeVisible();
  await expectAccessible(page, 'book without job');
  await page.goto('/book?job=nonexistent');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(site.booking.title);
  await expect(page.getByText(site.booking.noJob.title)).toBeVisible();

  const health = await request.get('/api/health');
  expect(await health.json()).toMatchObject({ status: 'ok', commit: expect.stringMatching(/\S/) });
});
