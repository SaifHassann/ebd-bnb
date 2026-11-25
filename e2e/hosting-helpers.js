import { expect } from '@playwright/test';
import { resolve } from 'node:path';
export const origin = 'http://127.0.0.1:5273';
export async function login(page, email, password, destination) {
  await page.goto('/login');
  await page.getByLabel('Email', { exact: true }).fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  const response = page.waitForResponse(
    (res) => new URL(res.url()).pathname === '/api/auth/login' && res.request().method() === 'POST',
  );
  await page.getByRole('button', { name: 'Log in', exact: true }).click();
  expect((await response).status()).toBe(200);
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
export async function fillWizard(page, title) {
  await page.getByRole('link', { name: 'Create a listing' }).click();
  await page.getByLabel('Property type', { exact: true }).selectOption('apartment');
  await page.getByLabel('Type of place', { exact: true }).selectOption('entire');
  const next = () => page.getByRole('button', { name: 'Save and continue', exact: true }).click();
  await next();
  await page.getByLabel('Street address', { exact: true }).fill('12 Private Garden Lane');
  await page.getByLabel('City', { exact: true }).fill('Cairo');
  await page.getByLabel('Country', { exact: true }).fill('Egypt');
  await page.getByLabel('Neighbourhood', { exact: true }).fill('Garden City');
  await page.getByLabel('IANA timezone', { exact: true }).fill('Africa/Cairo');
  await page.getByLabel('Latitude', { exact: true }).fill('30.04');
  await page.getByLabel('Longitude', { exact: true }).fill('31.24');
  await next();
  await page.getByLabel('Maximum guests', { exact: true }).fill('4');
  await page.getByLabel('Bedrooms', { exact: true }).fill('2');
  await page.getByLabel('Beds', { exact: true }).fill('2');
  await next();
  for (const name of [
    'wifi',
    'kitchen',
    'air conditioning',
    'heating',
    'washer',
    'pool',
    'balcony',
    'garden',
    'parking',
    'smoke alarm',
  ])
    await page.getByLabel(name, { exact: true }).check();
  await page.getByLabel('City', { exact: true }).check();
  await next();
  await page
    .getByLabel('Add photos', { exact: true })
    .setInputFiles(
      Array.from({ length: 5 }, (_, index) => resolve(`e2e/fixtures/hosting-${index + 1}.webp`)),
    );
  await expect(page.getByRole('button', { name: 'Delete photo 5', exact: true })).toBeVisible();
  await expect(page.getByLabel('Add photos', { exact: true })).toBeEnabled();
  await page.getByLabel('Caption 1', { exact: true }).fill('A warm welcome to your Cairo retreat');
  await next();
  await page.getByLabel('Title', { exact: true }).fill(title);
  await page
    .getByLabel('Description', { exact: true })
    .fill(
      'Enjoy a bright and peaceful apartment with room to settle in. The private terrace is ideal for breakfast, while the kitchen makes relaxed evenings easy. Two comfortable bedrooms, a generous living area and thoughtful local touches make this a welcoming base for exploring Cairo. Walk to nearby cafes, then return to a quiet space of your own.',
    );
  await page
    .getByRole('region', { name: 'Listing quality' })
    .getByRole('link', { name: 'Set a nightly price', exact: true })
    .click();
  await page.getByLabel('Nightly price (USD)', { exact: true }).fill('95');
  await page.getByLabel('Weekend price (USD, optional)', { exact: true }).fill('110');
  await page.getByLabel('Cleaning fee (USD)', { exact: true }).fill('20');
  await page.getByLabel('Weekly discount (%)', { exact: true }).fill('10');
  await next();
  await page.getByLabel('Smoke alarm', { exact: true }).check();
  await page.getByLabel('Carbon monoxide alarm', { exact: true }).check();
  await page.getByLabel('Pets allowed', { exact: true }).check();
  await page.getByLabel('Quiet hours', { exact: true }).fill('22:00–08:00');
  await page
    .getByLabel('Private check-in instructions', { exact: true })
    .fill('Call on arrival. Private access code 2468.');
  await next();
  await expect(page.getByText('All required steps are complete.', { exact: true })).toBeVisible();
  await expect(
    page.getByRole('region', { name: 'Listing quality' }).getByText('80/100', { exact: true }),
  ).toBeVisible();
  return page.url().match(/listings\/([a-f0-9]{24})/)[1];
}
