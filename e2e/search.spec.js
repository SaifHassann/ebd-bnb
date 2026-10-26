import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { addDays } from '../shared/src/dates.js';
const today = new Date().toISOString().slice(0, 10),
  checkIn = addDays(today, 60),
  checkOut = addDays(today, 63);
test('J2 discovery: URL search, live filters, map, carousel, detail gallery and exact server quote', async ({
  page,
}) => {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await page.getByLabel('City or listing name').fill('Nile');
  await page.getByLabel('Check-in', { exact: true }).fill(checkIn);
  await page.getByLabel('Checkout', { exact: true }).fill(checkOut);
  await page.getByRole('button', { name: /Who ·/ }).click();
  await page.getByRole('dialog').getByLabel('Adults', { exact: true }).fill('2');
  await page.getByRole('button', { name: 'Done', exact: true }).click();
  await page.getByRole('button', { name: 'Find stays', exact: true }).click();
  await expect(page).toHaveURL(/\/s\?/);
  await expect(page).toHaveURL(/adults=2/);
  await page.getByRole('button', { name: 'Filters', exact: true }).click();
  const modal = page.getByRole('dialog', { name: 'Filters' });
  await modal.getByLabel('Property type', { exact: true }).selectOption('apartment');
  await modal.getByLabel('Wifi', { exact: true }).check();
  await expect(modal.getByRole('button', { name: 'Show 1 place', exact: true })).toBeEnabled();
  await modal.getByRole('button', { name: 'Show 1 place', exact: true }).click();
  await expect(page).toHaveURL(/propertyType=apartment/);
  await expect(page).toHaveURL(/amenities=wifi/);
  await expect(page.locator('.listing-card').first()).toContainText('total');
  await expect(page.locator('.results-map .leaflet-container')).toBeVisible();
  await page.reload();
  await expect(page.getByLabel('City or listing name')).toHaveValue('Nile');
  await expect(page.getByRole('link', { name: 'Nile View Apartment', exact: true })).toBeVisible();
  await page
    .getByRole('button', { name: 'Next photo of Nile View Apartment', exact: true })
    .click();
  await expect(
    page
      .locator('.listing-card')
      .filter({ has: page.getByRole('heading', { name: 'Nile View Apartment', exact: true }) }),
  ).toContainText('2/6');
  let violations = (await new AxeBuilder({ page }).analyze()).violations;
  expect(violations.filter((v) => ['serious', 'critical'].includes(v.impact))).toEqual([]);
  await page.getByRole('link', { name: 'Nile View Apartment', exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`checkIn=${checkIn}`));
  const response = await page.request.get(
    `/api/listings/0000000000000000000003e9/quote?checkIn=${checkIn}&checkOut=${checkOut}&adults=2`,
  );
  expect(response.status()).toBe(200);
  const quote = await response.json();
  const widget = page.getByRole('complementary', { name: 'Price your stay' });
  await expect(
    widget.getByText(
      new Intl.NumberFormat('en', { style: 'currency', currency: 'USD' }).format(quote.total / 100),
      { exact: true },
    ),
  ).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Choose your dates' })).toBeVisible();
  await page.getByRole('button', { name: 'Show all 6 photos' }).click();
  const gallery = page.getByRole('dialog');
  await expect(gallery).toBeVisible();
  await gallery.getByRole('button', { name: 'Next gallery photo' }).click();
  await expect(gallery.getByRole('heading')).toContainText('2 of 6');
  await page.keyboard.press('Escape');
  violations = (await new AxeBuilder({ page }).analyze()).violations;
  expect(violations.filter((v) => ['serious', 'critical'].includes(v.impact))).toEqual([]);
  expect(errors).toEqual([]);
});
test('mobile map toggle, empty dates and recoverable quote failure remain usable', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/s?q=Berlin');
  await expect(page.locator('.listing-card')).toHaveCount(8);
  await page.getByRole('button', { name: 'Map', exact: true }).click();
  await expect(page.locator('.results-map')).toBeVisible();
  await expect(page.locator('.results-map .leaflet-marker-icon')).toHaveCount(8);
  await expect
    .poll(async () =>
      page.locator('.results-map').evaluate((region) => {
        const map = region.querySelector('.leaflet-container').getBoundingClientRect();
        return [...region.querySelectorAll('.leaflet-marker-icon')].every((marker) => {
          const rect = marker.getBoundingClientRect();
          return (
            rect.left >= map.left &&
            rect.right <= map.right &&
            rect.top >= map.top &&
            rect.bottom <= map.bottom
          );
        });
      }),
    )
    .toBe(true);
  await page.getByRole('button', { name: 'List', exact: true }).click();
  await page.goto('/rooms/0000000000000000000003e9');
  await expect(page.getByText('Select dates to see your total.')).toBeVisible();
  await page.getByLabel('Check-in', { exact: true }).fill(checkIn);
  await page.getByLabel('Checkout', { exact: true }).fill(checkOut);
  await expect(
    page.getByRole('heading', {
      name: new Intl.DateTimeFormat('en', {
        month: 'long',
        year: 'numeric',
        timeZone: 'UTC',
      }).format(new Date(`${checkIn}T00:00:00Z`)),
      exact: true,
    }),
  ).toBeVisible();
  await page.getByLabel('Adults', { exact: true }).fill('16');
  await expect(page.getByText('This place cannot accommodate that many guests')).toBeVisible();
  await page.getByLabel('Adults', { exact: true }).fill('1');
  await expect(page.getByText('Total', { exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
