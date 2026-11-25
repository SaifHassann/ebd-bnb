import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { login, origin } from './hosting-helpers.js';
import { formatMoney } from '../frontend/src/lib/format.js';
test.use({ reducedMotion: 'reduce' });
const trip = '000000000000000000011171';
const nav = (page, mode, name) =>
  page
    .getByRole('navigation', { name: mode + ' navigation', exact: true })
    .getByRole('link', { name, exact: true })
    .click();
async function confirm(page, label, reason) {
  await page.getByRole('button', { name: label, exact: true }).click();
  const dialog = page.getByRole('dialog', { name: label, exact: true });
  await dialog.getByLabel('Reason', { exact: true }).fill(reason);
  await dialog.getByRole('button', { name: 'Confirm', exact: true }).click();
  await expect(dialog).not.toBeVisible();
}
async function audit(page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    page.viewportSize().width,
  );
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.filter((v) => ['serious', 'critical'].includes(v.impact))).toEqual([]);
}
test('HST action queues → reservation, reply and review; ledger chart/table/CSV, insights and private simulated preferences', async ({
  page,
}) => {
  test.setTimeout(90000);
  await login(page, 'host@ebdbnb.test', 'Cedar!Home602', '/hosting');
  await expect(page.getByRole('heading', { name: 'Today', exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'You’re a Superhost' })).toBeVisible();
  await page.getByRole('link', { name: 'Review request', exact: true }).first().click();
  await expect(
    page.getByRole('heading', { name: 'Review this request', exact: true }),
  ).toBeVisible();
  await expect(page.getByRole('button', { name: 'Accept request', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Decline request', exact: true })).toBeVisible();
  await nav(page, 'Hosting', 'Today');
  await page.getByRole('link', { name: 'Reply to guest' }).first().click();
  await expect(page.getByLabel('Your message', { exact: true })).toBeVisible();
  await nav(page, 'Hosting', 'Today');
  await page.getByRole('link', { name: 'Review guest', exact: true }).first().click();
  await expect(page.getByRole('heading', { name: 'Review your guest' })).toBeVisible();
  await nav(page, 'Hosting', 'Earnings');
  const data = await (await page.request.get('/api/hosting/earnings')).json();
  await expect(
    page.getByText(formatMoney(data.totals.net, data.currency), { exact: true }).first(),
  ).toBeVisible();
  await page.getByText('View monthly earnings data table', { exact: true }).click();
  await expect(page.getByRole('table', { name: 'Monthly earnings', exact: true })).toBeVisible();
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download CSV', exact: true }).click();
  expect((await download).suggestedFilename()).toContain('.csv');
  await page.getByRole('link', { name: 'Payout preferences', exact: true }).click();
  await page.getByLabel('Simulated method').selectOption('demo_transfer');
  await page.getByLabel('Preferred demo schedule').selectOption('monthly');
  await page.getByRole('button', { name: 'Save preferences' }).click();
  await expect(page.getByText('Payout preferences saved')).toBeVisible();
  expect(await page.locator('input').count()).toBe(0);
  await nav(page, 'Hosting', 'Insights');
  await expect(page.getByRole('table', { name: 'Listing performance', exact: true })).toBeVisible();
  await audit(page);
  await page.setViewportSize({ width: 375, height: 900 });
  await audit(page);
});
test('J9 report → reversible suspension → resolution and reporter notification; User 360 → refund → full cancellation and audit', async ({
  page,
  browser,
}) => {
  test.setTimeout(90000);
  await login(page, 'admin@ebdbnb.test', 'Atlas!Desk602', '/admin');
  await expect(page.getByRole('heading', { name: 'Admin dashboard' })).toBeVisible();
  await audit(page);
  await nav(page, 'Admin', 'Reports');
  await page.getByLabel('Target type').selectOption('listing');
  await page.getByLabel('Report status').selectOption('open');
  await page.getByRole('button', { name: 'Apply filters' }).click();
  await expect(page.getByRole('link', { name: 'listing · other', exact: true })).toHaveCount(1);
  await page.getByRole('link', { name: 'listing · other', exact: true }).click();
  await expect(page).toHaveURL(/\/admin\/reports\/[a-f\d]{24}$/);
  const reportId = page.url().split('/').at(-1);
  const reportResponse = await page.request.get('/api/admin/reports/' + reportId);
  expect(reportResponse.status()).toBe(200);
  const report = await reportResponse.json();
  await confirm(page, 'Suspend reported listing', 'Arrival standards review in progress');
  expect((await page.request.get('/api/listings/' + report.targetId)).status()).toBe(404);
  await confirm(page, 'Restore reported content', 'Arrival information was confirmed');
  expect((await page.request.get('/api/listings/' + report.targetId)).status()).toBe(200);
  await confirm(page, 'Resolve report', 'The host clarified arrival arrangements');
  await expect(page.getByText('Outcome: The host clarified arrival arrangements')).toBeVisible();
  const context = await browser.newContext();
  try {
    const guest = await context.newPage();
    await login(guest, 'guest@ebdbnb.test', 'Nile!Stay602', '/');
    const notices = await (await guest.request.get('/api/notifications')).json();
    expect(
      notices.data.some((n) => n.type === 'report_updated' && n.body.includes('clarified arrival')),
    ).toBe(true);
  } finally {
    await context.close();
  }
  await page.getByRole('link', { name: /Reporter:/ }).click();
  for (const heading of [
    'Payments and refunds',
    'Reports filed by this user',
    'Reports against this user or their content',
  ])
    await expect(page.getByRole('heading', { name: heading, exact: true })).toBeVisible();
  await nav(page, 'Admin', 'Bookings');
  await page.getByLabel('Search bookings').fill('EBD-DEMO01');
  await page.getByRole('button', { name: 'Apply filters' }).click();
  await page.getByRole('link', { name: 'EBD-DEMO01', exact: true }).click();
  await page.getByRole('button', { name: 'Goodwill partial refund', exact: true }).click();
  const refund = page.getByRole('dialog');
  await refund.getByLabel('Refund amount (USD cents)').fill('1000');
  await refund.getByLabel('Reason', { exact: true }).fill('Travel inconvenience goodwill');
  await refund.getByRole('button', { name: 'Confirm refund' }).click();
  await expect(refund.getByRole('status')).toContainText('Refund succeeded');
  await refund.getByRole('button', { name: 'Close', exact: true }).click();
  await page.getByRole('button', { name: 'Cancel with full refund' }).click();
  const cancellation = page.getByRole('dialog');
  await expect(
    cancellation.getByText('Earlier refunds are already deducted from this preview.'),
  ).toBeVisible();
  await cancellation.getByLabel('Cancellation reason').fill('Support approved a full cancellation');
  await cancellation.getByRole('button', { name: 'Confirm cancellation' }).click();
  await expect(cancellation).not.toBeVisible();
  const final = await (await page.request.get('/api/admin/bookings/' + trip)).json();
  expect(final.remainingPaid).toBe(0);
  expect(final.status).toBe('cancelled_by_admin');
  await nav(page, 'Admin', 'Audit log');
  await expect(page.getByRole('cell', { name: /booking\.cancellation/ })).toBeVisible();
  await expect(page.getByRole('cell', { name: /booking\.goodwill-refund/ })).toBeVisible();
  await nav(page, 'Admin', 'Analytics');
  await page.getByLabel('From date').fill('2001-01-01');
  await page.getByLabel('Through date').fill('2001-01-02');
  await page.getByRole('button', { name: 'Apply dates' }).click();
  await expect(page.getByText('No data for this period.').first()).toBeVisible();
  await audit(page);
});
test('new reporting screens retain headings through loading, failure/retry and empty periods', async ({
  page,
}) => {
  await login(page, 'host@ebdbnb.test', 'Cedar!Home602', '/hosting');
  let release;
  const gate = new Promise((resolve) => (release = resolve));
  await page.route('**/api/hosting/earnings*', async (route) => {
    await gate;
    await route.fulfill({
      status: 500,
      json: { error: 'Reporting temporarily unavailable', code: 'INTERNAL_ERROR' },
    });
  });
  await nav(page, 'Hosting', 'Earnings');
  await expect(page.getByRole('heading', { name: 'Earnings', exact: true })).toBeVisible();
  await expect(page.getByText('Loading report…')).toBeVisible();
  release();
  await expect(page.getByRole('alert')).toContainText('Reporting temporarily unavailable');
  await page.unroute('**/api/hosting/earnings*');
  await page.getByRole('button', { name: 'Try again' }).click();
  await page.getByLabel('Year', { exact: true }).fill('2001');
  await page.getByRole('button', { name: 'Apply filters' }).click();
  await expect(page.getByText('No data for this period.').first()).toBeVisible();
  expect(
    (
      await page.request.patch('/api/hosting/payouts', {
        headers: { Origin: origin },
        data: { method: 'demo_transfer', schedule: 'weekly', accountNumber: 'never store this' },
      })
    ).status(),
  ).toBe(400);
});
