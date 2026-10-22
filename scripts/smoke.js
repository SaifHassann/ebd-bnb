export async function smoke(url) {
  const base = new URL(url);
  if (!['http:', 'https:'].includes(base.protocol)) throw new Error('Use an HTTP(S) base URL');
  for (const path of ['/api/health', '/api/config', '/api/listings']) {
    const response = await fetch(new URL(path, base), { signal: AbortSignal.timeout(10000) });
    if (!response.ok) throw new Error(`${path}: HTTP ${response.status}`);
    const data = await response.json();
    if (path.endsWith('health') && data.db !== 'up') throw new Error('Database is not ready');
    if (path.endsWith('config') && (!data.currency || !data.features))
      throw new Error('Config is incomplete');
    if (path.endsWith('listings') && (!Array.isArray(data.data) || !Number.isInteger(data.total)))
      throw new Error('Listings response is incomplete');
    console.log(`PASS ${path}`);
  }
}
const index = process.argv.indexOf('--url');
if (index >= 0) await smoke(process.argv[index + 1]);
else if (process.argv[1]?.endsWith('/smoke.js'))
  throw new Error('Usage: npm run smoke -- --url <base>');
