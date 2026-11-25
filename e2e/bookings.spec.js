import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { addDays, dateInTimezone } from '@ebd/shared';
import { login } from './hosting-helpers.js';
const today = dateInTimezone(new Date(), 'Africa/Cairo');
const nid = '0000000000000000000003e9',
  rid = '0000000000000000000003eb';
let errors;
test.beforeEach(({ page }) => {
  errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
});
test.afterEach(() => expect(errors).toEqual([]));
async function axe(page) {
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.filter((v) => ['serious', 'critical'].includes(v.impact))).toEqual([]);
}
async function capture(page, name) {
  await page.locator('main').focus();
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: `docs/screenshots/${name}.png`, fullPage: true });
}
test('J2 + J5 instant checkout, documented declines, confirmed private trip, cancellation preview and printable refund receipt', async ({
  page,
}) => {
  test.setTimeout(120000);
  await login(page, 'guest@ebdbnb.test', 'Nile!Stay602', '/');
  await page.getByRole('link', { name: /Nile View Apartment/ }).click();
  await expect(page).toHaveURL(/\/rooms\/[a-f\d]{24}/);
  await expect(
    page.getByRole('heading', { name: 'Nile View Apartment', exact: true, level: 1 }),
  ).toBeVisible();
  await page.getByLabel('Check-in', { exact: true }).fill(addDays(today, 70));
  await page.getByLabel('Checkout', { exact: true }).fill(addDays(today, 73));
  await expect(page.getByLabel('Check-in', { exact: true })).toHaveValue(addDays(today, 70));
  await expect(page.getByLabel('Checkout', { exact: true })).toHaveValue(addDays(today, 73));
  await page.getByRole('link', { name: 'Reserve', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Review your trip' })).toBeVisible();
  await page
    .getByLabel('Message to host', { exact: true })
    .fill('A quiet weekend exploring Cairo.');
  await page.getByRole('button', { name: 'Continue to payment' }).click();
  await expect(page.getByText('TEST MODE', { exact: true })).toBeVisible();
  await expect(page.getByText(/remaining/).first()).toBeVisible();
  await axe(page);
  await capture(page, 'checkout-test-mode-desktop');
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await capture(page, 'checkout-test-mode-mobile');
  await page.getByLabel('Test card number', { exact: true }).fill('4000 0000 0000 0002');
  await page.getByRole('button', { name: /Confirm and pay/ }).click();
  await expect(page.getByRole('alert')).toHaveText('This test payment was declined');
  await page.getByLabel('Test card number', { exact: true }).fill('4242 4242 4242 4242');
  await page.getByRole('button', { name: /Confirm and pay/ }).click();
  await expect(page).toHaveURL(/\/trips\/[a-f\d]{24}$/);
  const id = page.url().split('/').at(-1);
  await expect(page.getByRole('heading', { name: 'Check-in & guidebook' })).toBeVisible();
  await capture(page, 'trip-mobile');
  await axe(page);
  await page.setViewportSize({ width: 1440, height: 1000 });
  await capture(page, 'trip-desktop');
  await page.getByRole('button', { name: 'Cancel reservation', exact: true }).click();
  await expect(page.getByRole('dialog').getByText('Total refund')).toBeVisible();
  await page.getByLabel('Cancellation reason').fill('Our travel plans changed.');
  await page.screenshot({
    path: 'docs/screenshots/cancellation-preview-desktop.png',
    fullPage: false,
  });
  await page.getByRole('button', { name: 'Confirm cancellation', exact: true }).click();
  await expect(page.getByRole('dialog')).not.toBeVisible();
  await expect(page.getByRole('heading', { name: 'Check-in & guidebook' })).toHaveCount(0);
  await expect(
    page.locator('.trip-hero').getByText('Cancelled by guest', { exact: true }),
  ).toBeVisible();
  await page.getByRole('link', { name: 'View receipt' }).click();
  await expect(page).toHaveURL(`/trips/${id}/receipt`);
  await expect(page.getByText('Our travel plans changed.', { exact: false })).toBeVisible();
  await expect(page.locator('.receipt-net')).toHaveText('Net payment: $0.00');
  await capture(page, 'receipt-desktop');
  await axe(page);
  await page.emulateMedia({ media: 'print' });
  await expect(page.locator('.site-header')).not.toBeVisible();
  await page.emulateMedia({ media: 'screen' });
  await page.getByRole('button', { name: /Account menu/ }).click();
  await page.getByRole('link', { name: 'Payments & receipts' }).click();
  await expect(page.getByRole('link', { name: 'View receipt' }).first()).toBeVisible();
});
test('J4 request review and masked message before acceptance, then guest payment confirms; decline and withdrawal work', async ({
  page,
  browser,
}) => {
  test.setTimeout(150000);
  await login(page, 'guest@ebdbnb.test', 'Nile!Stay602', '/');
  await page.goto(
    `/rooms/${rid}?checkIn=${addDays(today, 80)}&checkOut=${addDays(today, 83)}&adults=2`,
  );
  await page.getByRole('link', { name: 'Request to book', exact: true }).click();
  await page
    .getByLabel('Message to host (required)')
    .fill('We would love a quiet weekend in the oasis.');
  await page.getByRole('button', { name: 'Request to book', exact: true }).click();
  await expect(page).toHaveURL(/\/trips\/[a-f\d]{24}$/);
  const id = page.url().split('/').at(-1);
  const context = await browser.newContext(),
    host = await context.newPage();
  try {
    await login(host, 'host@ebdbnb.test', 'Cedar!Home602', '/hosting/listings');
    await host
      .getByRole('navigation', { name: 'Hosting navigation' })
      .getByRole('link', { name: 'Reservations' })
      .click();
    await host.locator(`a[href="/hosting/reservations?booking=${id}"]`).click();
    await expect(host.getByRole('heading', { name: 'Meet Nour Adel' })).toBeVisible();
    await expect(host.getByText('5.0 / 5 · 1 published review')).toBeVisible();
    await capture(host, 'host-reservations-pending-desktop');
    await host.setViewportSize({ width: 390, height: 844 });
    expect(await host.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    await capture(host, 'host-reservations-pending-mobile');
    await axe(host);
    await host.getByRole('button', { name: 'Message guest', exact: true }).click();
    await host
      .getByLabel('Your message')
      .fill('Happy to welcome you. Contact host@example.com or +20 101 234 5678.');
    await host.getByRole('button', { name: 'Send message', exact: true }).click();
    await expect(host.getByLabel('Your message')).toHaveValue('');
    await expect(host.getByRole('dialog').getByText(/Happy to welcome you/)).toContainText(
      '[hidden until booking is confirmed]',
    );
    await host.keyboard.press('Escape');
    await host.getByRole('button', { name: 'Accept request', exact: true }).click();
    await expect(
      host.getByText('Waiting for the guest’s payment.', { exact: false }),
    ).toBeVisible();
    await expect(page.getByRole('link', { name: 'Complete payment' })).toBeVisible({
      timeout: 15000,
    });
    await page.getByRole('link', { name: 'Complete payment' }).click();
    await page.getByLabel('Test card number', { exact: true }).fill('4242424242424242');
    await page.getByRole('button', { name: /Confirm and pay/ }).click();
    await expect(page).toHaveURL(`/trips/${id}`);
    await expect(host.locator('.trip-hero .status-badge')).toHaveText('Confirmed', {
      timeout: 15000,
    });
    await host.goto('/hosting/reservations?booking=000000000000000000011175');
    await host.getByRole('button', { name: 'Decline request', exact: true }).click();
    await expect(host.locator('.trip-hero .status-badge')).toHaveText('Declined');
    await page.goto(`/rooms/${rid}?checkIn=${addDays(today, 90)}&checkOut=${addDays(today, 93)}`);
    await page.getByRole('link', { name: 'Request to book', exact: true }).click();
    await page.getByLabel('Message to host (required)').fill('Checking a second possible weekend.');
    await page.getByRole('button', { name: 'Request to book', exact: true }).click();
    await page.getByRole('button', { name: 'Withdraw request', exact: true }).click();
    await expect(page.locator('.trip-hero .status-badge')).toHaveText('Withdrawn');
  } finally {
    await context.close();
  }
});
test('guidebook edits reach only confirmed guests, support submits, notifications are navigable and former trips stay private', async ({
  page,
  browser,
}) => {
  test.setTimeout(90000);
  await login(page, 'host@ebdbnb.test', 'Cedar!Home602', '/hosting/listings');
  const card = page
    .getByRole('article')
    .filter({ has: page.getByRole('heading', { name: 'Nile View Apartment', exact: true }) });
  await card.getByRole('link', { name: 'Calendar & iCal', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Listing calendar', exact: true })).toBeVisible();
  const currentMonth = new Date().toISOString().slice(0, 7);
  const bookedDate = addDays(today, 35);
  const months =
    (Number(bookedDate.slice(0, 4)) - Number(currentMonth.slice(0, 4))) * 12 +
    Number(bookedDate.slice(5, 7)) -
    Number(currentMonth.slice(5, 7));
  for (let i = 0; i < months; i++) await page.getByRole('button', { name: 'Next month' }).click();
  await page
    .getByRole('button', {
      name: new RegExp(`^${bookedDate} booking Nour ${Number(bookedDate.slice(-2))} Nour .+`),
    })
    .click();
  await expect(page).toHaveURL('/hosting/reservations?booking=000000000000000000011171');
  await expect(page.getByRole('heading', { name: 'Meet Nour Adel', exact: true })).toBeVisible();
  await page
    .getByRole('navigation', { name: 'Hosting navigation' })
    .getByRole('link', { name: 'Listings', exact: true })
    .click();
  await card.getByRole('link', { name: 'Guest guidebook' }).click();
  await page.getByLabel('Wi-Fi network', { exact: true }).fill('Nile Guest Network');
  await page.getByLabel('Wi-Fi password', { exact: true }).fill('GuestAccess602');
  await page
    .getByLabel('House manual', { exact: true })
    .fill('Use the blue key for the front gate.');
  await page.getByRole('button', { name: 'Save guidebook', exact: true }).click();
  await expect(page.getByText('Guidebook saved.', { exact: true })).toBeVisible();
  const context = await browser.newContext(),
    guest = await context.newPage();
  try {
    await login(guest, 'guest@ebdbnb.test', 'Nile!Stay602', '/');
    await guest
      .getByRole('navigation', { name: 'Main navigation', exact: true })
      .getByRole('link', { name: 'Trips' })
      .click();
    await guest.locator('a[href="/trips/000000000000000000011171"]').click();
    await expect(guest.getByText('GuestAccess602', { exact: true })).toBeVisible();
    await guest.getByRole('button', { name: 'Contact support', exact: true }).click();
    await guest
      .getByLabel('Details', { exact: true })
      .fill('Please help with the arrival instructions for our stay.');
    await guest.getByRole('button', { name: 'Submit report' }).click();
    await expect(
      guest.getByRole('status').filter({ hasText: 'Your report was submitted.' }),
    ).toBeVisible();
    await guest.getByRole('button', { name: 'Done', exact: true }).click();
    await guest.getByRole('button', { name: /^Notifications/ }).click();
    await expect(guest.getByRole('dialog').getByRole('listitem').first()).toBeVisible();
    await guest.getByRole('link', { name: 'View all notifications' }).click();
    await guest.getByRole('button', { name: 'Mark all as read' }).click();
    await expect(guest.getByRole('button', { name: 'Mark read', exact: true })).toHaveCount(0);
    await guest.goto('/trips/000000000000000000011173');
    await expect(guest.locator('.trip-hero .status-badge')).toHaveText('Completed');
    await expect(guest.getByRole('heading', { name: 'Check-in & guidebook' })).toHaveCount(0);
    expect(
      JSON.stringify(await (await guest.request.get(`/api/listings/${nid}`)).json()),
    ).not.toContain('GuestAccess602');
  } finally {
    await context.close();
  }
  const adminContext = await browser.newContext(),
    admin = await adminContext.newPage();
  try {
    await login(admin, 'admin@ebdbnb.test', 'Atlas!Desk602', '/admin/users');
    await admin.getByLabel('Search users').fill('guest@ebdbnb.test');
    await admin.getByRole('button', { name: 'Apply filters', exact: true }).click();
    await admin.getByRole('link', { name: 'Nour Adel', exact: true }).click();
    await expect(
      admin.getByRole('heading', { name: 'Bookings as guest', exact: true }),
    ).toBeVisible();
    await admin
      .getByRole('link', { name: 'EBD-DEMO01 · Nile View Apartment', exact: true })
      .click();
    await expect(
      admin.getByRole('heading', { name: 'Check-in & guidebook', exact: true }),
    ).toBeVisible();
    await expect(admin.getByRole('button', { name: 'Report host', exact: true })).toHaveCount(0);
    await admin.getByRole('link', { name: 'View receipt' }).click();
    await expect(admin.getByText('PAYMENT RECEIPT', { exact: true })).toBeVisible();
  } finally {
    await adminContext.close();
  }
});
