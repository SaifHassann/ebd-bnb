import { chromium } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { startLocalServer } from './local-server.js';
const directory = fileURLToPath(new URL('../docs/screenshots/', import.meta.url));
await mkdir(directory, { recursive: true });
const server = await startLocalServer({ production: true });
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
      await page.getByRole('link', { name: /Nile View Apartment/ }).click();
      await page.getByRole('heading', { name: 'Nile View Apartment' }).waitFor();
      await waitForPhotos(page);
      await page.screenshot({ path: `${directory}listing-desktop.png`, fullPage: true });
      await page.goto(`${server.url}/nope`);
      await page.getByRole('heading', { name: 'This place is off the map.' }).waitFor();
      await page.screenshot({ path: `${directory}not-found.png`, fullPage: true });
    }
    await page.close();
  }
  console.log('Captured home-desktop.png, home-mobile.png, listing-desktop.png and not-found.png');
} finally {
  await browser?.close();
  await server.stop();
}
