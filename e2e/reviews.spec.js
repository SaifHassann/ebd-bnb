import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
const listingId = '0000000000000000000003e9';
const guestText =
  'We loved the comfortable apartment and the helpful neighbourhood tips. Arrival was easy and everything was clean.';
const hostText =
  'Nour communicated clearly, respected the house rules and left the apartment in excellent condition.';
async function login(page, email, password, destination) {
  await page.goto('/login');
  await page.getByLabel('Email', { exact: true }).fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Log in', exact: true }).click();
  const landing =
    destination === '/admin/users'
      ? '/admin'
      : destination === '/hosting/listings' && email === 'host@ebdbnb.test'
        ? '/hosting'
        : destination;
  await expect(page).toHaveURL(landing);
  if (landing !== destination)
    await page
      .getByRole('navigation', {
        name: landing === '/admin' ? 'Admin navigation' : 'Hosting navigation',
        exact: true,
      })
      .getByRole('link', { name: landing === '/admin' ? 'Users' : 'Listings', exact: true })
      .click();
  await expect(page).toHaveURL(destination);
}
test('J7 guest and host submit through trips/reviews, remain double-blind, publish together and respond/report', async ({
  page,
  browser,
}) => {
  test.setTimeout(90000);
  await login(page, 'guest@ebdbnb.test', 'Nile!Stay602', '/');
  await page
    .getByRole('navigation', { name: 'Main navigation', exact: true })
    .getByRole('link', { name: 'Trips', exact: true })
    .click();
  await page.getByRole('button', { name: 'Past', exact: true }).click();
  await page.getByRole('link', { name: 'Nile View Apartment', exact: true }).click();
  await page.getByRole('link', { name: 'Review this stay', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Review your stay', exact: true })).toBeVisible();
  await page.setViewportSize({ width: 375, height: 900 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(375);
  for (const label of [
    'Overall',
    'Cleanliness',
    'Accuracy',
    'Check-in',
    'Communication',
    'Location',
    'Value',
  ])
    await page.getByLabel(label, { exact: true }).selectOption('5');
  await page.getByLabel('Your review', { exact: true }).fill(guestText);
  const axe = await new AxeBuilder({ page }).analyze();
  expect(axe.violations.filter((item) => ['serious', 'critical'].includes(item.impact))).toEqual(
    [],
  );
  await page.getByRole('button', { name: 'Submit review', exact: true }).click();
  await expect(
    page.getByRole('status').filter({ hasText: 'Your review is submitted' }),
  ).toBeVisible();
  const hidden = await page.request.get(`/api/listings/${listingId}/reviews?limit=50`);
  expect((await hidden.json()).data.some((review) => review.comment === guestText)).toBe(false);
  const hostContext = await browser.newContext();
  const host = await hostContext.newPage();
  await login(host, 'host@ebdbnb.test', 'Cedar!Home602', '/hosting/listings');
  await host
    .getByRole('navigation', { name: 'Hosting navigation', exact: true })
    .getByRole('link', { name: 'Reviews', exact: true })
    .click();
  await host.getByRole('button', { name: 'To write', exact: true }).click();
  const pendingReview = host.locator('.reviews-grid > .ui-card').filter({
    has: host.getByRole('heading', { name: 'Nour Adel', exact: true }),
  });
  await expect(pendingReview.getByText('Nile View Apartment', { exact: true })).toBeVisible();
  await pendingReview.getByRole('link', { name: 'Review guest', exact: true }).click();
  await expect(host.getByRole('heading', { name: 'Review your guest', exact: true })).toBeVisible();
  await expect(host.getByText(guestText, { exact: true })).toHaveCount(0);
  await host.getByLabel('Overall', { exact: true }).selectOption('5');
  await host.getByLabel('Your review', { exact: true }).fill(hostText);
  await host.getByRole('button', { name: 'Submit review', exact: true }).click();
  await expect(
    host.getByRole('status').filter({ hasText: 'Your review is published' }),
  ).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole('status').filter({ hasText: 'Your review is published' }),
  ).toBeVisible();
  await host
    .getByRole('navigation', { name: 'Hosting navigation', exact: true })
    .getByRole('link', { name: 'Reviews', exact: true })
    .click();
  const received = host.getByRole('article').filter({ hasText: guestText });
  await received.getByRole('button', { name: 'Respond to review', exact: true }).click();
  await host
    .getByLabel('Public response', { exact: true })
    .fill('Thank you, Nour. We would love to welcome you back!');
  await host.getByRole('button', { name: 'Post response', exact: true }).click();
  await expect(
    received.getByText('Thank you, Nour. We would love to welcome you back!'),
  ).toBeVisible();
  await page.goto(`/rooms/${listingId}`);
  await expect(
    page.getByRole('heading', { name: 'Nile View Apartment', exact: true }),
  ).toBeVisible();
  await page.getByRole('button', { name: /^Show all \d+ reviews$/ }).click();
  await expect(page.getByRole('dialog').getByText(guestText, { exact: true })).toBeVisible();
  const review = page.getByRole('dialog').getByRole('article').filter({ hasText: guestText });
  await review.getByRole('button', { name: 'Report review', exact: true }).click();
  await page
    .getByRole('dialog', { name: 'Contact support', exact: true })
    .getByLabel('Details')
    .fill('Please review the wording of this feedback.');
  await page.getByRole('button', { name: 'Submit report', exact: true }).click();
  await expect(
    page.getByRole('status').filter({ hasText: 'Your report was submitted' }),
  ).toBeVisible();
  await hostContext.close();
});
test('reviews retain loading, empty and retry states and public profile links', async ({
  page,
}) => {
  await page.route('**/api/listings/*/reviews?*', (route) =>
    route.fulfill({
      status: 500,
      contentType: 'application/json',
      body: JSON.stringify({ error: 'Review service unavailable', code: 'TEST_ERROR' }),
    }),
  );
  await page.goto(`/rooms/${listingId}`);
  await expect(page.getByText('Review service unavailable')).toBeVisible();
  await page.unroute('**/api/listings/*/reviews?*');
  await page.getByRole('button', { name: 'Try again', exact: true }).click();
  await expect(page.getByRole('button', { name: /^Show all \d+ reviews$/ })).toBeVisible();
  await page.getByRole('link', { name: 'Hosted by Salma', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Salma Hassan', exact: true })).toBeVisible();
  const axe = await new AxeBuilder({ page }).analyze();
  expect(axe.violations.filter((item) => ['serious', 'critical'].includes(item.impact))).toEqual(
    [],
  );
  const empty = { data: [], page: 1, limit: 3, total: 0 };
  await page.route('**/api/users/*/reviews?*', (route) => route.fulfill({ json: empty }));
  await page.reload();
  await expect(
    page.getByRole('heading', { name: 'No published reviews yet', exact: true }),
  ).toBeVisible();
  expect((await page.request.get('/api/users/000000000000000000000002')).status()).toBe(200);
});
