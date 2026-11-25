import { spawn } from 'node:child_process';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { chromium } from '@playwright/test';
import { format, resolveConfig } from 'prettier';
import { startLocalServer } from './local-server.js';
import {
  auditRoles,
  auditWidths,
  auditRoutes,
  auditIdentity,
  settleAuditPage,
  inspectAuditPage,
  navigateAuditRoute,
} from '../e2e/ui-routes.js';

const stage = process.argv[2];
if (!['before', 'after'].includes(stage))
  throw new Error('Use: node scripts/ui-audit.js before|after');
const directory = `docs/screenshots/ui-audit/${stage}`;
const formatting = { ...(await resolveConfig('package.json')), parser: 'json' };
await mkdir(directory, { recursive: true });
const origin = 'http://127.0.0.1:5373';
const server = await startLocalServer({ port: 3200, appUrl: origin });
const vite = spawn(
  process.execPath,
  ['node_modules/vite/bin/vite.js', 'frontend', '--host', '127.0.0.1', '--port', '5373'],
  { env: { ...process.env, API_PROXY_TARGET: server.url }, stdio: 'inherit' },
);
let browser;
const records = process.argv.includes('--fresh')
  ? []
  : await readFile(`${directory}/manifest.json`, 'utf8')
      .then(JSON.parse)
      .catch(() => []);
try {
  for (let i = 0; i < 100; i++) {
    if (
      await fetch(origin)
        .then((r) => r.ok)
        .catch(() => false)
    )
      break;
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  browser = await chromium.launch();
  for (const role of auditRoles) {
    const context = await browser.newContext({
      baseURL: origin,
      viewport: { width: 1280, height: 900 },
      reducedMotion: 'reduce',
    });
    const draft = await auditIdentity(context, role, origin);
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    for (const [name, path] of auditRoutes(draft)) {
      let opened = false;
      for (const width of auditWidths) {
        if (records.some((r) => r.role === role && r.name === name && r.width === width)) continue;
        await page.setViewportSize({ width, height: 900 });
        if (!opened) await navigateAuditRoute(page, path);
        opened = true;
        await settleAuditPage(page);
        const file = `${role}-${name}-${width}.jpg`;
        await page.screenshot({
          path: `${directory}/${file}`,
          type: 'jpeg',
          quality: 80,
          animations: 'disabled',
        });
        records.push({
          role,
          name,
          path,
          resolved: new URL(page.url()).pathname,
          file,
          ...(await inspectAuditPage(page)),
          errors: errors.splice(0),
        });
      }
      console.log(`${stage}: ${role} / ${name}`);
      await writeFile(
        `${directory}/manifest.json`,
        await format(JSON.stringify(records), formatting),
      );
    }
    await context.close();
  }
} finally {
  await browser?.close();
  vite.kill('SIGTERM');
  await server.stop();
}
console.log(`${records.length} screenshots captured in ${directory}`);
