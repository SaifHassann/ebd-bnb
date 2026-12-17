import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test('seeded catalogue infinite loading, URL text/category filtering and detail through normal navigation', async ({
  page,
}) => {
  // The seeded catalogue fetch, infinite list and accessibility scan are slower on cold CI runners.
  test.setTimeout(60000);
  await page.goto('/');
  await expect(page.getByRole('status').filter({ hasText: '52 places' })).toBeVisible();
  await page.getByRole('button', { name: 'Load more stays' }).scrollIntoViewIfNeeded();
  await expect.poll(() => page.locator('.listing-card').count()).toBeGreaterThanOrEqual(24);
  await page.getByRole('heading', { name: /A little closer/ }).scrollIntoViewIfNeeded();
  await expect(page.getByRole('link', { name: /Nile View Apartment/ })).toBeVisible();
  await page.getByRole('button', { name: 'City', exact: true }).click();
  await page.getByLabel('City or listing name').fill('Berlin');
  await page.getByRole('button', { name: 'Find stays' }).click();
  await expect(page.getByRole('status').filter({ hasText: '8 places' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Load more stays' })).toHaveCount(0);
  await expect(page).toHaveURL(/\/s\?.*q=Berlin/);
  await expect(page.locator('.listing-card')).toHaveCount(8);
  await page.getByRole('button', { name: 'All stays', exact: true }).click();
  await expect(page.getByRole('button', { name: 'All stays', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  const destination = page.getByLabel('City or listing name');
  // Removing the category changes the URL and remounts the search form with its current query.
  await expect(destination).toHaveValue('Berlin');
  await destination.fill('Nile');
  await expect(destination).toHaveValue('Nile');
  const nileSearch = page.waitForResponse((response) => {
    const url = new URL(response.url());
    return url.pathname === '/api/listings' && url.searchParams.get('q') === 'Nile';
  });
  await page.getByRole('button', { name: 'Find stays' }).click();
  const response = await nileSearch;
  expect(response.status()).toBe(200);
  expect((await response.json()).total).toBeGreaterThan(0);
  await expect(page).toHaveURL(/\/s\?.*q=Nile/);
  await page.getByRole('link', { name: /Nile View Apartment/ }).click();
  await expect(page.getByRole('heading', { name: 'Nile View Apartment' })).toBeVisible();
  await expect(page.locator('.listing-detail strong').filter({ hasText: '$45.00' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'About your stay' })).toBeVisible();
  await expect(page.getByText('Private demo instructions', { exact: false })).toHaveCount(0);
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.filter(({ impact }) => ['serious', 'critical'].includes(impact))).toEqual([]);
  await page.getByRole('link', { name: 'Back to explore' }).click();
  await expect(page).toHaveURL('/');
});

test('catalogue loading, error/retry and empty states remain usable on mobile', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  let release;
  const pending = new Promise((resolve) => {
    release = resolve;
  });
  let mode = 'loading';
  await page.route('**/api/listings?*', async (route) => {
    if (mode === 'loading') await pending;
    if (mode === 'error')
      await route.fulfill({
        status: 503,
        json: { error: 'Please try again', code: 'UNAVAILABLE' },
      });
    else await route.continue();
  });
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('status', { name: 'Loading stays' })).toBeVisible();
  mode = 'error';
  release();
  await expect(page.getByRole('heading', { name: 'We couldn’t load stays' })).toBeVisible();
  mode = 'success';
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByRole('status').filter({ hasText: '52 places' })).toBeVisible();
  await page.getByLabel('City or listing name').fill('NothingMatchingThis');
  await page.getByRole('button', { name: 'Find stays' }).click();
  await expect(page.getByRole('heading', { name: 'No stays to show' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('detail handles missing listings and recoverable errors', async ({ page }) => {
  await page.goto('/rooms/00000000000000000000270f');
  await expect(page.getByRole('heading', { name: 'This stay is unavailable' })).toBeVisible();
  let fail = true;
  await page.route('**/api/listings/0000000000000000000003e9', (route) =>
    fail
      ? route.fulfill({ status: 503, json: { error: 'Unavailable', code: 'UNAVAILABLE' } })
      : route.continue(),
  );
  await page.goto('/rooms/0000000000000000000003e9');
  await expect(page.getByRole('heading', { name: 'We couldn’t load this stay' })).toBeVisible();
  fail = false;
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByRole('heading', { name: 'Nile View Apartment' })).toBeVisible();
});

test('failed photographs have an explicit fallback without blocking listing details', async ({
  page,
}) => {
  await page.route('**/uploads/**', (route) => route.abort('failed'));
  await page.goto('/rooms/0000000000000000000003e9');
  await expect(page.getByRole('heading', { name: 'Nile View Apartment' })).toBeVisible();
  await expect(page.getByText('Photo unavailable').first()).toBeVisible();
  await expect(page.getByRole('heading', { name: 'About your stay' })).toBeVisible();
});
