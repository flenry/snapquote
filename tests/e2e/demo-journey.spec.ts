import { expect, test } from '@playwright/test';
import { store } from '../../src/content/jobs';
import { site } from '../../src/content/site';
import { expectAccessible, expectHouseTypeface } from './a11y';

test.skip(process.env.SNAPQUOTE_JOURNEY === 'booking', 'the server under test accepts bookings');

test('the public demo shows samples and accepts no booking', async ({ page, request }) => {
  test.setTimeout(180_000);
  const writes: string[] = [];
  page.on('request', (sent) => {
    if (!['GET', 'HEAD'].includes(sent.method())) writes.push(`${sent.method()} ${sent.url()}`);
  });
  const banner = page.getByRole('note', { name: 'Test mode' });

  await page.goto('/');
  await expectHouseTypeface(page);
  await expect(banner).toContainText('New bookings are disabled');
  await expectAccessible(page, 'demo home');

  for (const job of store.jobs) {
    await page.goto('/');
    await page.getByRole('link', { name: `Preview ${job.name}` }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(job.name);
    await expect(banner).toContainText('New bookings are disabled');
    await expect(page.locator('form, input, textarea')).toHaveCount(0);
    await page.getByRole('link', { name: 'Simulate confirmation' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Simulated confirmation');
    await expect(page.getByText('No visit was scheduled. No payment was taken.')).toBeVisible();
    await expect(page).not.toHaveURL(/\/bookings\//);
  }
  await expectAccessible(page, 'simulated confirmation');

  const refused = await request.post(`/book?job=${store.jobs[0]!.id}`, {
    multipart: { jobId: store.jobs[0]!.id, customerName: 'Journey check' },
  });
  expect(refused.status()).toBe(403);
  expect(await refused.text()).toContain('Booking is disabled');

  await page.setViewportSize({ width: 390, height: 844 });
  for (const path of ['/', `/book?job=${store.jobs[0]!.id}`, `/book?job=${store.jobs[0]!.id}&step=confirmation`]) {
    await page.goto(path);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
  }

  await page.goto('/book');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Preview a sample');
  await page.goto('/privacy');
  await expect(page.getByRole('heading', { name: 'New bookings are disabled' })).toBeVisible();
  await page.goto('/owner');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(site.owner.signInTitle);
  expect((await page.goto(`/bookings/${'x'.repeat(43)}`))!.status()).toBe(404);
  expect(await (await request.get('/api/health')).json()).toMatchObject({ status: 'ok', commit: expect.stringMatching(/\S/) });
  expect(writes).toEqual([]);
});
