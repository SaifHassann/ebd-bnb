import { readFile, readdir, mkdir, writeFile } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';
import { parseEnv } from 'node:util';
import assert from 'node:assert/strict';

const dist = new URL('../frontend/dist/', import.meta.url);
const manifest = JSON.parse(await readFile(new URL('.vite/manifest.json', dist), 'utf8'));
const sizes = new Map();
for (const row of Object.values(manifest))
  if (row.file.endsWith('.js'))
    sizes.set(row.file, gzipSync(await readFile(new URL(row.file, dist))).length);
function closure(keys) {
  const files = new Set();
  const visit = (key) => {
    const row = manifest[key];
    assert(row, `Missing manifest entry: ${key}`);
    if (files.has(row.file)) return;
    files.add(row.file);
    for (const dependency of row.imports ?? []) visit(dependency);
  };
  keys.forEach(visit);
  return [...files].filter((file) => file.endsWith('.js'));
}
const bytes = (files) => files.reduce((sum, file) => sum + sizes.get(file), 0);
const entry = Object.keys(manifest).find((key) => manifest[key].isEntry);
const home = Object.keys(manifest).find((key) => /\/HomePage\.jsx$/.test(key));
assert(entry && home, 'Initial application entry and home route must be measured');
const initial = closure([entry, home]);
const initialGzipBytes = bytes(initial);
assert(
  initialGzipBytes <= 250000,
  `Initial JavaScript ${initialGzipBytes} exceeds 250,000 gzip bytes`,
);

let source = {};
try {
  source = parseEnv(await readFile(new URL('../backend/.env', import.meta.url), 'utf8'));
} catch (error) {
  if (error.code !== 'ENOENT') throw error;
}
const privateNames = [
  'MONGODB_URI',
  'JWT_SECRET',
  'TWO_FACTOR_ENCRYPTION_KEY',
  'LOCATION_PRIVACY_SECRET',
  'STRIPE_SECRET_KEY',
  'STRIPE_WEBHOOK_SECRET',
  'CLOUDINARY_URL',
  'BREVO_API_KEY',
  'SEED_ADMIN_PASSWORD',
  'SMTP_HOST',
  'SMTP_PORT',
  'SMTP_USER',
  'SMTP_PASS',
  'EMAIL_FROM',
  'GEOCODER_USER_AGENT',
  'GEOCODER_URL',
  'LOG_LEVEL',
  'PIXABAY_API_KEY',
];
const privateValues = privateNames.flatMap((name) =>
  [...new Set([source[name], process.env[name]])]
    .filter((value) => value && value.length >= 8)
    .map((value) => ({ name, value })),
);
const findings = [];
const files = await readdir(dist, { recursive: true, withFileTypes: true });
let scanned = 0;
for (const file of files) {
  if (!file.isFile()) continue;
  const content = await readFile(`${file.parentPath}/${file.name}`, 'utf8');
  scanned++;
  for (const { name, value } of privateValues)
    if (content.includes(value)) findings.push(`${file.name}: configured ${name}`);
  for (const name of privateNames)
    if (content.includes(name)) findings.push(`${file.name}: server-only ${name}`);
  if (/sk_test_|whsec_|-----BEGIN (?:[A-Z]+ )?PRIVATE KEY-----/.test(content))
    findings.push(`${file.name}: secret prefix or private key`);
}
assert.deepEqual(findings, [], 'Client bundle contains private server material (names only)');
const routes = Object.entries(manifest)
  .filter(([key]) => key.startsWith('src/pages/') && key.endsWith('.jsx'))
  .map(([source, row]) => ({
    source,
    chunk: row.file,
    chunkGzipBytes: sizes.get(row.file),
    coldGzipBytes: bytes(closure([entry, source])),
  }))
  .sort((a, b) => a.source.localeCompare(b.source));
const report = {
  initialGzipBytes,
  budgetBytes: 250000,
  initial,
  scannedFiles: scanned,
  configuredPrivateNames: [...new Set(privateValues.map(({ name }) => name))],
  secretFindings: findings,
  routes,
};
await mkdir(new URL('../docs/qa/', import.meta.url), { recursive: true });
await writeFile(
  new URL('../docs/qa/build-audit.json', import.meta.url),
  JSON.stringify(report, null, 2) + '\n',
);
await writeFile(
  new URL('../docs/qa/build-audit.md', import.meta.url),
  `# Production build audit\n\nInitial JavaScript (entry + home and all static imports, each file counted once): **${initialGzipBytes.toLocaleString('en')} bytes gzip** / 250,000. CSS, fonts and images are reported by Vite separately. Route cold loads include the entry and shared dependencies; warm navigation generally needs only uncached chunks.\n\nScanned ${scanned} output files against configured private values, server-only environment names, Stripe secret prefixes and private-key markers: **0 findings**. Values are never included in this report.\n\n| Route module | Own chunk gzip bytes | Cold JavaScript gzip bytes |\n|---|---:|---:|\n${routes.map((r) => `| ${r.source} | ${r.chunkGzipBytes} | ${r.coldGzipBytes} |`).join('\n')}\n`,
);
console.log(
  `Build audit PASS: initial JS ${initialGzipBytes}/250000 gzip bytes; ${routes.length} route modules; ${scanned} files scanned; no secrets.`,
);
