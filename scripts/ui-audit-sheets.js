import { mkdir, readFile, writeFile } from 'node:fs/promises';
import sharp from 'sharp';
import { auditRoles, auditWidths } from '../e2e/ui-routes.js';

const stage = process.argv[2];
const root = `docs/screenshots/ui-audit/${stage}`;
const records = JSON.parse(await readFile(`${root}/manifest.json`, 'utf8'));
const directory = `.cache/ui-audit-review/${stage}`;
await mkdir(directory, { recursive: true });
const names = [...new Set(records.map((r) => r.name))];
const index = [];
for (const [i, name] of names.entries()) {
  const layers = [];
  let top = 32;
  for (const width of auditWidths) {
    const height = Math.round((900 * 300) / width);
    for (const [col, role] of auditRoles.entries()) {
      const item = records.find((r) => r.name === name && r.role === role && r.width === width);
      if (!item) continue;
      const label = Buffer.from(
        `<svg width="300" height="28"><rect width="300" height="28" fill="#173f35"/><text x="8" y="19" font-size="14" fill="white">${role} · ${width} · ${name}</text></svg>`,
      );
      layers.push({ input: label, left: col * 304, top });
      layers.push({
        input: await sharp(`${root}/${item.file}`).resize(300, height).toBuffer(),
        left: col * 304,
        top: top + 28,
      });
    }
    top += height + 36;
  }
  const file = `${directory}/${String(i + 1).padStart(2, '0')}-${name.replaceAll('/', '-')}.jpg`;
  await sharp({ create: { width: 1516, height: top, channels: 3, background: '#e7e2da' } })
    .composite(layers)
    .jpeg({ quality: 90 })
    .toFile(file);
  index.push(file);
}
await writeFile(`${directory}/index.json`, JSON.stringify(index, null, 2));
console.log(`${index.length} review sheets: ${directory}`);
