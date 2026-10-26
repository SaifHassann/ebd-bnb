import { test, expect } from '@playwright/test';
import {
  auditRoles,
  auditRoutes,
  auditIdentity,
  settleAuditPage,
  inspectAuditPage,
} from './ui-routes.js';

for (const role of auditRoles) {
  test(`UI contract: all built routes at 375 px as ${role}`, async ({ page, context, baseURL }) => {
    test.setTimeout(240000);
    const draft = await auditIdentity(context, role, baseURL);
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.setViewportSize({ width: 375, height: 900 });
    for (const [name, path] of auditRoutes(draft)) {
      await test.step(name, async () => {
        await page.goto(path);
        await settleAuditPage(page);
        const metrics = await inspectAuditPage(page);
        expect.soft(metrics.containers, `${role} ${path}: PageContainer`).toBe(1);
        expect.soft(metrics.h1, `${role} ${path}: page heading`).toHaveLength(1);
        expect.soft(metrics.title, `${role} ${path}: tab title`).toMatch(/.+ \| ebd bn'b$/);
        expect
          .soft(metrics.scrollWidth, `${role} ${path}: horizontal scroll`)
          .toBeLessThanOrEqual(375);
        expect.soft(metrics.smallTargets, `${role} ${path}: mobile targets`).toEqual([]);
      });
    }
    expect(errors).toEqual([]);
  });
}

test('UI contract: shell positions and utility order match at mobile and desktop widths', async ({
  browser,
  baseURL,
}) => {
  for (const [role, route, mode] of [
    ['guest', '/', 'traveling'],
    ['host', '/hosting/listings', 'hosting'],
    ['admin', '/admin/users', 'admin'],
  ]) {
    const context = await browser.newContext();
    await auditIdentity(context, role, baseURL);
    const page = await context.newPage();
    await page.goto(`${baseURL}${route}`);
    await settleAuditPage(page);
    for (const width of [375, 1280]) {
      await page.setViewportSize({ width, height: 900 });
      await expect(page.locator(`[data-shell="${mode}"]`)).toBeVisible();
      expect(
        await page
          .locator('[data-shell-slot]')
          .evaluateAll((nodes) => nodes.map((node) => node.dataset.shellSlot)),
      ).toEqual(['brand', 'primary', 'utilities']);
      expect(
        await page
          .locator('[data-utility]')
          .evaluateAll((nodes) => nodes.map((node) => node.dataset.utility)),
      ).toEqual(['mode-switch', 'notifications', 'inbox', 'avatar']);
      const brand = await page.locator('[data-shell-slot="brand"]').boundingBox();
      const utilities = await page.locator('[data-shell-slot="utilities"]').boundingBox();
      expect(brand.x).toBeLessThanOrEqual(32);
      expect(utilities.x).toBeGreaterThan(brand.x + brand.width);
      expect(width - utilities.x - utilities.width).toBeLessThanOrEqual(32);
      if (width === 375) {
        await expect(page.locator('.shell-primary')).toBeHidden();
        await expect(page.getByRole('navigation', { name: 'Mobile navigation' })).toBeVisible();
      } else {
        const primary = await page.locator('[data-shell-slot="primary"]').boundingBox();
        expect(primary.x).toBeGreaterThanOrEqual(brand.x + brand.width);
        expect(primary.x + primary.width).toBeLessThanOrEqual(utilities.x);
        await expect(page.locator('.shell-mobile-nav')).toBeHidden();
      }
    }
    await context.close();
  }
});
