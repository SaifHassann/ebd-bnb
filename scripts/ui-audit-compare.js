import { auditRoles, auditRoutes, auditWidths } from '../e2e/ui-routes.js';
import { mkdir, readFile } from 'node:fs/promises';
import sharp from 'sharp';
const root = 'docs/screenshots/ui-audit';
const after = JSON.parse(await readFile(`${root}/after/manifest.json`, 'utf8'));
if (
  after.length !== auditRoutes().length * auditRoles.length * auditWidths.length ||
  new Set(after.map((item) => [item.name, item.role, item.width].join('|'))).size !==
    after.length ||
  after.some(
    (item) =>
      item.containers !== 1 ||
      item.h1.length !== 1 ||
      item.scrollWidth > item.width ||
      (item.width === 375 && item.smallTargets.length) ||
      item.errors.length,
  )
) {
  throw new Error('Complete and resolve the after audit before producing comparisons.');
}
await mkdir(`${root}/comparisons`, { recursive: true });
for (const [shell, role, route] of [
  ['traveling', 'guest', 'home'],
  ['hosting', 'host', 'host-listings'],
  ['admin', 'admin', 'admin-users'],
]) {
  for (const width of [375, 1280]) {
    const display = Math.min(width, 640),
      height = Math.round((900 * display) / width);
    const layers = [];
    for (const [column, stage] of ['before', 'after'].entries()) {
      layers.push({
        input: Buffer.from(
          `<svg width="${display}" height="48"><rect width="100%" height="100%" fill="${column ? '#173f35' : '#53493d'}"/><text x="16" y="30" fill="white" font-family="sans-serif" font-size="18">${shell[0].toUpperCase() + shell.slice(1)} · ${width} px · ${stage}</text></svg>`,
        ),
        left: column * (display + 16),
        top: 0,
      });
      layers.push({
        input: await sharp(`${root}/${stage}/${role}-${route}-${width}.jpg`)
          .resize(display, height)
          .toBuffer(),
        left: column * (display + 16),
        top: 48,
      });
    }
    await sharp({
      create: { width: display * 2 + 16, height: height + 48, channels: 3, background: '#e7e2da' },
    })
      .composite(layers)
      .jpeg({ quality: 90 })
      .toFile(`${root}/comparisons/${shell}-${width}.jpg`);
  }
}
console.log('Six before/after shell comparisons generated.');
