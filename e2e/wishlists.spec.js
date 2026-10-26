import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
const listingId = '0000000000000000000003e9';
async function login(page) {
  await page.goto('/login');
  await page.getByLabel('Email', { exact: true }).fill('guest@ebdbnb.test');
  await page.getByLabel('Password', { exact: true }).fill('Nile!Stay602');
  await page.getByRole('button', { name: 'Log in', exact: true }).click();
  await expect(page).toHaveURL('/');
}
test('heart → create and save → wishlist grid/map → rename → remove → delete', async ({ page }) => {
  await login(page);
  await page.setViewportSize({ width: 375, height: 900 });
  const heart = page.getByRole('button', {
    name: 'Save Nile View Apartment to wishlist',
    exact: true,
  });
  await heart.click();
  await page.getByRole('button', { name: 'Create a new wishlist', exact: true }).click();
  await page.getByLabel('Wishlist name', { exact: true }).fill('A quiet weekend');
  await page.getByRole('button', { name: 'Create wishlist', exact: true }).click();
  await expect(
    page.getByRole('button', { name: 'Remove from A quiet weekend', exact: true }),
  ).toBeVisible();
  await expect(heart).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('link', { name: 'View your wishlists', exact: true }).click();
  await page.getByRole('link', { name: 'A quiet weekend', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'A quiet weekend', exact: true })).toBeVisible();
  await expect(page.locator('.leaflet-container')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(375);
  const axe = await new AxeBuilder({ page }).analyze();
  expect(axe.violations.filter((item) => ['serious', 'critical'].includes(item.impact))).toEqual(
    [],
  );
  await page.getByRole('button', { name: 'Rename', exact: true }).click();
  await page.getByLabel('Wishlist name').fill('Cairo favourites');
  await page.getByRole('button', { name: 'Save name', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Cairo favourites', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Remove Nile View Apartment', exact: true }).click();
  await expect(
    page.getByRole('heading', { name: 'Room for your next adventure', exact: true }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Delete wishlist', exact: true }).click();
  await page.getByRole('button', { name: 'Confirm delete', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Wishlists', exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Cairo favourites', exact: true })).toHaveCount(0);
  await page
    .getByRole('navigation', { name: 'Mobile navigation' })
    .getByRole('link', { name: 'Explore', exact: true })
    .click();
  await expect(
    page.getByRole('button', { name: 'Save Nile View Apartment to wishlist', exact: true }),
  ).toHaveAttribute('aria-pressed', 'false');
});
test('failed optimistic save rolls back shared hearts and keeps a useful retry', async ({
  page,
}) => {
  await login(page);
  await page.goto(`/rooms/${listingId}`);
  await expect(
    page.getByRole('heading', { name: 'Nile View Apartment', exact: true }),
  ).toBeVisible();
  const heart = page.getByRole('button', {
    name: 'Save Nile View Apartment to wishlist',
    exact: true,
  });
  await heart.click();
  let release;
  const held = new Promise((resolve) => {
    release = resolve;
  });
  await page.route('**/api/wishlists/*/listings/*', async (route) => {
    if (route.request().method() !== 'PUT') return route.continue();
    await held;
    await route.fulfill({
      status: 500,
      json: { error: 'Save failed. Try again.', code: 'TEST_FAILURE' },
    });
  });
  await page.getByRole('button', { name: 'Save to Next escapes', exact: true }).click();
  await expect(heart).toHaveAttribute('aria-pressed', 'true');
  release();
  await expect(
    page.getByRole('alert').filter({ hasText: 'Save failed. Try again.' }),
  ).toBeVisible();
  await expect(heart).toHaveAttribute('aria-pressed', 'false');
  await page.unroute('**/api/wishlists/*/listings/*');
  await page.getByRole('button', { name: 'Save to Next escapes', exact: true }).click();
  await expect(
    page.getByRole('button', { name: 'Remove from Next escapes', exact: true }),
  ).toBeVisible();
});
