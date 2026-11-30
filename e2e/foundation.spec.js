import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test('static home page exposes the project name before JavaScript or API data', async ({
  browser,
}) => {
  const page = await browser.newPage({ javaScriptEnabled: false });
  await page.goto('/');
  const project = page.locator('#project-name');
  await expect(project).toHaveCount(1);
  await expect(project).toBeVisible();
  await expect(project).toHaveText('ebdnb');
  await page.close();
});

test('home shell, proxy health, native dialog keyboard behavior and 404 navigation', async ({
  page,
  request,
}) => {
  const errors = [];
  // Preserve the original empty-state coverage now that normal startup auto-seeds listings.
  await page.route('**/api/listings?*', (route) =>
    route.fulfill({ json: { data: [], page: 1, limit: 20, total: 0 } }),
  );
  page.on('pageerror', (error) => errors.push(error.message));
  const health = await request.get('/api/health');
  expect(health.status()).toBe(200);
  expect(await health.json()).toEqual({ status: 'ok' });
  expect((await (await request.get('/api/diagnostics')).json()).db).toBe('up');
  await page.goto('/');
  await expect(page.locator('#project-name')).toHaveCount(1);
  await expect(page.locator('#project-name')).toHaveText('ebdnb');
  await expect(page.getByRole('link', { name: "ebdnb, ebd bn'b home" })).toBeVisible();
  await expect(page.getByRole('heading', { name: /A little closer/ })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'No stays to show' })).toBeVisible();
  const trigger = page.getByRole('button', { name: 'Our story', exact: true });
  await trigger.click();
  const dialog = page.getByRole('dialog', { name: 'A little more at home' });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Close dialog' })).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(dialog.getByRole('button', { name: 'Back to exploring' })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(dialog.getByRole('button', { name: 'Close dialog' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(dialog).not.toBeVisible();
  await expect(trigger).toBeFocused();
  await page.goto('/nope');
  await expect(page.getByRole('heading', { name: 'This place is off the map.' })).toBeVisible();
  await page.getByRole('link', { name: 'Back to explore' }).click();
  await expect(page).toHaveURL('/');
  expect(errors).toEqual([]);
});
test('mobile shell has no horizontal overflow and uses working navigation', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  const nav = page.getByRole('navigation', { name: 'Mobile navigation' });
  await expect(nav).toBeVisible();
  await nav.getByRole('button', { name: 'Profile' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Log in', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Close dialog' }).click();
  await page.getByRole('button', { name: /About ebd/ }).click();
  await page.getByRole('button', { name: 'Back to exploring' }).click();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );
});
test('config has visible loading, failure and successful retry states', async ({ page }) => {
  let fail = true;
  await page.route('**/api/config', async (route) => {
    if (fail)
      await route.fulfill({ status: 503, json: { error: 'Unavailable', code: 'UNAVAILABLE' } });
    else await route.continue();
  });
  await page.goto('/');
  await expect(page.getByRole('alert')).toBeVisible();
  fail = false;
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByRole('heading', { name: /A little closer/ })).toBeVisible();
});
test('home and dialog have no serious or critical accessibility violations', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: /A little closer/ })).toBeVisible();
  for (const open of [false, true]) {
    if (open) await page.getByRole('button', { name: 'Our story', exact: true }).click();
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(violations.filter((item) => ['serious', 'critical'].includes(item.impact))).toEqual([]);
  }
});
