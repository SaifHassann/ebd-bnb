import { chromium } from '@playwright/test';
import { createServer } from 'node:net';
import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { format, resolveConfig } from 'prettier';
import { startLocalServer } from './local-server.js';
import { smoke } from './smoke.js';
import { settleAuditPage, inspectAuditPage } from '../e2e/ui-routes.js';
const directory = fileURLToPath(new URL('../docs/screenshots/phase6/', import.meta.url));
await mkdir(directory, { recursive: true });
const probe = createServer();
await new Promise((resolve, reject) => {
  probe.once('error', reject);
  probe.listen(0, '127.0.0.1', resolve);
});
const port = probe.address().port;
await new Promise((resolve, reject) => probe.close((error) => (error ? reject(error) : resolve())));
const server = await startLocalServer({ production: true, port });
let browser;
const manifest = [];
try {
  await smoke(server.url);
  browser = await chromium.launch();
  const page = await browser.newPage({
    viewport: { width: 1280, height: 960 },
    reducedMotion: 'reduce',
  });
  await page.goto(`${server.url}/login`);
  await page.getByLabel('Email', { exact: true }).fill('guest@ebdbnb.test');
  await page.getByLabel('Password', { exact: true }).fill('Nile!Stay602');
  await page.getByRole('button', { name: 'Log in', exact: true }).click();
  await page.waitForURL(server.url + '/');
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  for (const [name, path] of [
    ['listing-reviews', '/rooms/0000000000000000000003e9'],
    ['review-form', '/trips/000000000000000000011173/review'],
    ['wishlist', '/wishlists/000000000000000000013881'],
    ['public-profile', '/users/000000000000000000000002'],
    ['account-hub', '/account'],
  ]) {
    await page.goto(server.url + path);
    await settleAuditPage(page);
    for (const width of [375, 1280]) {
      await page.setViewportSize({ width, height: 960 });
      await settleAuditPage(page);
      const measurements = await inspectAuditPage(page);
      if (
        measurements.scrollWidth > width ||
        measurements.h1.length !== 1 ||
        measurements.containers !== 1 ||
        measurements.smallTargets.length
      )
        throw new Error(`${name} ${width}: ${JSON.stringify(measurements)}`);
      if (name === 'listing-reviews') {
        const sectionHeight = await page.locator('#reviews').evaluate((node) => node.offsetHeight);
        await page.setViewportSize({ width, height: sectionHeight + (width === 375 ? 128 : 48) });
        await settleAuditPage(page);
        await page
          .locator('#reviews')
          .evaluate((node) =>
            window.scrollTo(0, node.getBoundingClientRect().top + window.scrollY - 24),
          );
      } else if (width === 375) {
        // Use the document height so the fixed mobile navigation sits at the capture's bottom.
        const height = await page.evaluate(() => document.documentElement.scrollHeight);
        await page.setViewportSize({ width, height });
        await settleAuditPage(page);
      }
      const file = `${name}-${width}.png`;
      await page.screenshot({ path: directory + file, fullPage: name !== 'listing-reviews' });
      manifest.push({
        name,
        path,
        width,
        captureHeight: page.viewportSize().height,
        file,
        measurements,
      });
      console.log(`Captured ${file}`);
    }
  }
  if (errors.length) throw new Error(errors.join('\n'));
  await writeFile(
    directory + 'manifest.json',
    await format(
      JSON.stringify({
        environment: 'production-local, zero third-party keys',
        captures: manifest,
        pageErrors: errors,
      }),
      { ...(await resolveConfig('package.json')), parser: 'json' },
    ),
  );
} finally {
  await browser?.close();
  await server.stop();
}
