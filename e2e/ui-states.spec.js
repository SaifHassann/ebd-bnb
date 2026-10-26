import { mkdir } from 'node:fs/promises';
import { test, expect } from '@playwright/test';
import {
  auditIdentity,
  inspectAuditPage,
  settleAuditPage,
  seedListing,
  seedTrip,
} from './ui-routes.js';

const directory = 'docs/screenshots/ui-audit/states';
async function capture(page, name) {
  await mkdir(directory, { recursive: true });
  const metrics = await inspectAuditPage(page);
  expect(metrics.containers).toBe(1);
  expect(metrics.h1).toHaveLength(1);
  expect(metrics.scrollWidth).toBeLessThanOrEqual(375);
  expect(metrics.smallTargets).toEqual([]);
  await page.screenshot({
    path: `${directory}/${name}-375.jpg`,
    type: 'jpeg',
    quality: 85,
    animations: 'disabled',
  });
}

test('UI data states retain their page heading, context and recovery feedback', async ({
  page,
  context,
  baseURL,
}) => {
  await page.setViewportSize({ width: 375, height: 900 });
  await auditIdentity(context, 'guest', baseURL);
  let release;
  const pending = new Promise((resolve) => {
    release = resolve;
  });
  let state = 'loading';
  await page.route('**/api/bookings?*', async (route) => {
    if (state === 'loading') await pending;
    await route.fulfill(
      state === 'error'
        ? {
            status: 503,
            json: {
              error: 'The connection is unavailable. Please try again.',
              code: 'UNAVAILABLE',
            },
          }
        : { json: { data: [], page: 1, limit: 20, total: 0 } },
    );
  });
  await page.goto('/trips');
  await expect(page.getByRole('heading', { name: 'Your trips', exact: true })).toBeVisible();
  await expect(page.locator('main [aria-busy=true]')).toBeVisible();
  await capture(page, 'trips-loading');
  state = 'empty';
  release();
  await expect(page.getByText('No reservations in this tab yet.')).toBeVisible();
  await capture(page, 'trips-empty');
  state = 'error';
  await page.reload();
  await expect(page.getByRole('alert')).toContainText('The connection is unavailable');
  await capture(page, 'trips-error');
  state = 'empty';
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByText('No reservations in this tab yet.')).toBeVisible();
  const unreadResponse = await page.request.get('/api/notifications/unread-count');
  expect(unreadResponse.status()).toBe(200);
  const unread = await unreadResponse.json();
  expect(unread.total).toBeGreaterThan(0);
  await expect(page).toHaveTitle(`(${unread.total}) Your trips | ebd bn'b`);
  await page.goto('/forgot-password');
  await page.getByLabel('Email', { exact: true }).fill('guest@ebdbnb.test');
  await page.getByRole('button', { name: 'Send reset link', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'You’re all set' })).toBeVisible();
  await capture(page, 'auth-confirmation');
  await page.route('**/api/auth/me', (route) =>
    route.fulfill({
      status: 503,
      json: { error: 'The connection is unavailable. Please try again.', code: 'UNAVAILABLE' },
    }),
  );
  await page.goto('/trips');
  await expect(page.getByRole('heading', { name: 'Account unavailable' })).toBeVisible();
  await capture(page, 'auth-session-error');
});

test('UI dialogs and below-fold controls remain usable on mobile', async ({
  page,
  context,
  baseURL,
}) => {
  test.setTimeout(90000);
  await page.setViewportSize({ width: 375, height: 900 });
  await auditIdentity(context, 'guest', baseURL);
  await page.goto('/s?q=Berlin');
  await settleAuditPage(page);
  await page.getByRole('button', { name: 'Filters', exact: true }).click();
  await expect(page.getByRole('dialog', { name: 'Filters', exact: true })).toBeVisible();
  await capture(page, 'filters-dialog');
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Map', exact: true }).click();
  await page.locator('.results-map').scrollIntoViewIfNeeded();
  await expect
    .poll(() =>
      page
        .locator('.results-map .leaflet-tile')
        .evaluateAll((tiles) => tiles.length > 0 && tiles.every((tile) => tile.complete)),
    )
    .toBe(true);
  await capture(page, 'search-map');
  await page.goto(`/rooms/${seedListing}`);
  await settleAuditPage(page);
  await page.locator('.two-months').scrollIntoViewIfNeeded();
  await capture(page, 'availability-calendar');
  await page.locator('.quote-widget').scrollIntoViewIfNeeded();
  await capture(page, 'quote-form');
  await page.goto(`/trips/${seedTrip}`);
  await settleAuditPage(page);
  await page.getByRole('button', { name: 'Cancel reservation', exact: true }).click();
  await expect(page.getByLabel('Cancellation reason')).toBeVisible();
  await capture(page, 'cancellation-dialog');
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: /Account menu/ }).click();
  await capture(page, 'account-dialog');
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: /^Notifications/ }).click();
  await expect(
    page.getByRole('dialog', { name: 'Latest notifications' }).locator('[aria-busy=true]'),
  ).toHaveCount(0);
  await capture(page, 'notifications-dialog');
  await page.keyboard.press('Escape');
  await page.locator('.site-footer').scrollIntoViewIfNeeded();
  await capture(page, 'footer');
  await auditIdentity(context, 'host', baseURL);
  await page.goto(`/hosting/listings/${seedListing}/edit/photos`);
  await settleAuditPage(page);
  await page.getByLabel('Caption 1', { exact: true }).scrollIntoViewIfNeeded();
  await capture(page, 'photo-captions');
  await page.goto(`/hosting/listings/${seedListing}/calendar`);
  await settleAuditPage(page);
  await page.getByLabel('First night', { exact: true }).scrollIntoViewIfNeeded();
  await capture(page, 'calendar-range');
  await auditIdentity(context, 'admin', baseURL);
  await page.goto('/admin/settings');
  await settleAuditPage(page);
  await page.getByLabel('Reason for change', { exact: true }).scrollIntoViewIfNeeded();
  await capture(page, 'admin-settings-actions');
});
