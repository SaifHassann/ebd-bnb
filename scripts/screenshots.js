import { addDays } from '../shared/src/dates.js';
import { chromium } from '@playwright/test';
import { createServer } from 'node:net';
import { smoke } from './smoke.js';
import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { startLocalServer } from './local-server.js';
const directory = fileURLToPath(new URL('../docs/screenshots/', import.meta.url));
await mkdir(directory, { recursive: true });
// Choose a free port before boot so the browser Origin matches production APP_URL.
const probe = createServer();
await new Promise((resolve, reject) => {
  probe.once('error', reject);
  probe.listen(0, '127.0.0.1', resolve);
});
const port = probe.address().port;
await new Promise((resolve, reject) => probe.close((error) => (error ? reject(error) : resolve())));
const server = await startLocalServer({ production: true, port });
let browser;
async function waitForPhotos(page) {
  await page.evaluate(() => {
    for (const image of document.images) image.loading = 'eager';
  });
  await page.waitForFunction(
    () => [...document.images].every((image) => image.complete),
    undefined,
    { timeout: 20000 },
  );
}
try {
  await smoke(server.url);
  browser = await chromium.launch();
  for (const [name, viewport] of [
    ['desktop', { width: 1440, height: 1000 }],
    ['mobile', { width: 390, height: 844 }],
  ]) {
    const page = await browser.newPage({ viewport, reducedMotion: 'reduce' });
    await page.goto(server.url);
    await page.getByRole('heading', { name: /A little closer/ }).waitFor();
    await page.getByRole('status').filter({ hasText: '53 places' }).waitFor();
    await page.evaluate(() => document.fonts.ready);
    await waitForPhotos(page);
    await page.screenshot({ path: `${directory}home-${name}.png`, fullPage: true });
    if (name === 'desktop') {
      const today = new Date().toISOString().slice(0, 10);
      await page.getByRole('link', { name: /Nile View Apartment/ }).click();
      await page.getByRole('heading', { name: 'Nile View Apartment' }).waitFor();
      await page.locator('.listing-detail .leaflet-container').waitFor();
      await page.getByLabel('Check-in', { exact: true }).fill(addDays(today, 60));
      await page.getByLabel('Checkout', { exact: true }).fill(addDays(today, 63));
      await page.getByText('Total', { exact: true }).waitFor();
      await page.locator('main').focus();
      await page.evaluate(() => window.scrollTo(0, 0));
      await waitForPhotos(page);
      await page.screenshot({ path: `${directory}listing-desktop.png`, fullPage: true });
      await page.goto(
        `${server.url}/s?q=Cairo&checkIn=${addDays(today, 60)}&checkOut=${addDays(today, 63)}`,
      );
      await page.getByRole('status').filter({ hasText: 'places to explore' }).waitFor();
      await page.locator('.results-map .leaflet-container').waitFor();
      await waitForPhotos(page);
      await page.screenshot({ path: `${directory}search-map-desktop.png`, fullPage: true });
      await page.goto(`${server.url}/nope`);
      await page.getByRole('heading', { name: 'This place is off the map.' }).waitFor();
      await page.screenshot({ path: `${directory}not-found.png`, fullPage: true });
    }
    await page.close();
    for (const [role, email, password, destination] of [
      ['hosting', 'host@ebdbnb.test', 'Cedar!Home602', '/hosting/listings'],
      ['admin', 'admin@ebdbnb.test', 'Atlas!Desk602', '/admin/users'],
    ]) {
      const workspace = await browser.newPage({ viewport, reducedMotion: 'reduce' });
      await workspace.goto(`${server.url}/login`);
      await workspace.getByLabel('Email', { exact: true }).fill(email);
      await workspace.getByLabel('Password', { exact: true }).fill(password);
      await workspace.getByRole('button', { name: 'Log in', exact: true }).click();
      await workspace.waitForURL(`${server.url}${destination}`);
      await workspace
        .getByRole('heading', { name: role === 'admin' ? 'Users' : 'My listings', exact: true })
        .waitFor();
      if (role === 'admin') await workspace.getByRole('table', { name: 'User accounts' }).waitFor();
      else await workspace.getByRole('heading', { name: 'Nile View Apartment' }).waitFor();
      await workspace.locator('main').focus();
      await workspace.evaluate(() => window.scrollTo(0, 0));
      await workspace.screenshot({
        path: `${directory}${role === 'admin' ? 'admin-users' : 'hosting-listings'}-${name}.png`,
        fullPage: true,
      });
      if (role === 'hosting' && name === 'mobile') {
        await workspace.getByRole('link', { name: 'Create a listing' }).click();
        await workspace.getByRole('button', { name: 'Save and continue', exact: true }).click();
        await workspace.getByRole('button', { name: '7. Pricing', exact: true }).click();
        await workspace.getByLabel('Nightly price (USD)').fill('100');
        await workspace.getByText('All changes saved', { exact: true }).waitFor();
        await workspace.getByText('15/100', { exact: true }).waitFor();
        await workspace.locator('main').focus();
        await workspace.evaluate(() => window.scrollTo(0, 0));
        await workspace.screenshot({
          path: `${directory}hosting-preview-mobile.png`,
          fullPage: true,
        });
      }
      if (role === 'admin' && name === 'mobile') {
        await workspace
          .getByRole('navigation', { name: 'Admin navigation' })
          .getByRole('link', { name: 'Settings', exact: true })
          .click();
        await workspace.getByRole('button', { name: 'Save settings' }).waitFor();
        await workspace.locator('main').focus();
        await workspace.evaluate(() => window.scrollTo(0, 0));
        await workspace.screenshot({
          path: `${directory}admin-settings-mobile.png`,
          fullPage: true,
        });
      }
      await workspace.close();
    }
  }
  console.log('Captured public, hosting and admin screenshots in desktop/mobile layouts');
} finally {
  await browser?.close();
  await server.stop();
}
