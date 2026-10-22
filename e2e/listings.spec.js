import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test.beforeEach(async ({ page }) => {
  // Provider-independent browser assertions; the live photo URLs remain in seed data.
  await page.route('https://picsum.photos/**', (route) =>
    route.fulfill({
      contentType: 'image/svg+xml',
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="800"><rect width="1200" height="800" fill="#faf7f2"/></svg>',
    }),
  );
});

test('seeded catalogue pagination, text/category filtering and detail through normal navigation', async ({
  page,
}) => {
  await page.goto('/');
  await expect(page.getByRole('status').filter({ hasText: '53 places' })).toBeVisible();
  await page.getByRole('button', { name: 'Next', exact: true }).click();
  await expect(page.getByText('Page 2 of 5')).toBeVisible();
  await page.getByRole('button', { name: 'Previous', exact: true }).click();
  await expect(page.getByRole('link', { name: /Nile View Apartment/ })).toBeVisible();
  await page.getByLabel('City or listing name').fill('Berlin');
  await page.getByLabel('Category', { exact: true }).selectOption('City');
  await page.getByRole('button', { name: 'Find stays' }).click();
  await expect(page.getByRole('status').filter({ hasText: '8 places' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Next', exact: true })).toBeDisabled();
  await page.getByLabel('City or listing name').fill('Nile');
  await page.getByLabel('Category', { exact: true }).selectOption('');
  await page.getByRole('button', { name: 'Find stays' }).click();
  await page.getByRole('link', { name: /Nile View Apartment/ }).click();
  await expect(page.getByRole('heading', { name: 'Nile View Apartment' })).toBeVisible();
  await expect(page.getByText('$45.00', { exact: true })).toBeVisible();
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
  await expect(page.getByRole('status').filter({ hasText: '53 places' })).toBeVisible();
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

test('failed external photographs have an explicit fallback without blocking listing details', async ({
  page,
}) => {
  await page.route('https://picsum.photos/**', (route) => route.abort('failed'));
  await page.goto('/rooms/0000000000000000000003e9');
  await expect(page.getByRole('heading', { name: 'Nile View Apartment' })).toBeVisible();
  await expect(page.getByText('Photo unavailable').first()).toBeVisible();
  await expect(page.getByRole('heading', { name: 'About your stay' })).toBeVisible();
});
