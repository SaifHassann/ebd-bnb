export async function smoke(url) {
  const base = new URL(url);
  if (!['http:', 'https:'].includes(base.protocol)) throw new Error('Use an HTTP(S) base URL');
  let photo;
  for (const path of ['/api/health', '/api/diagnostics', '/api/config', '/api/listings']) {
    const response = await fetch(new URL(path, base), {
      signal: AbortSignal.timeout(path.endsWith('health') ? 90000 : 15000),
    });
    if (!response.ok) throw new Error(`${path}: HTTP ${response.status}`);
    const data = await response.json();
    if (path.endsWith('health') && (data.status !== 'ok' || Object.keys(data).length !== 1))
      throw new Error('Unexpected health body');
    if (path.endsWith('diagnostics') && data.db !== 'up') throw new Error('Database is not ready');
    if (path.endsWith('config') && (!data.currency || !data.features))
      throw new Error('Config is incomplete');
    if (
      path.endsWith('config') &&
      !data.features.resend &&
      !data.features.brevo &&
      !data.features.smtp
    )
      throw new Error('Production email provider is not configured');
    if (path.endsWith('listings') && (!Array.isArray(data.data) || !Number.isInteger(data.total)))
      throw new Error('Listings response is incomplete');
    if (path.endsWith('listings')) {
      photo = data.data[0]?.photos?.[0];
      if (!photo) throw new Error('Seed Atlas before the production smoke test');
    }
    console.log(`PASS ${path}`);
  }
  const image = await fetch(new URL(photo.widths?.['400'] ?? photo.url, base), {
    signal: AbortSignal.timeout(15000),
  });
  if (
    !image.ok ||
    !image.headers.get('content-type')?.startsWith('image/') ||
    !(await image.arrayBuffer()).byteLength
  )
    throw new Error('Seed photo is unavailable');
  console.log('PASS seed photo');
  for (const path of ['/', '/account/login-security']) {
    const response = await fetch(new URL(path, base), { signal: AbortSignal.timeout(15000) });
    const html = await response.text();
    if (
      response.status !== 200 ||
      !response.headers.get('content-type')?.includes('text/html') ||
      !html.includes('id="root"')
    )
      throw new Error(`${path}: built SPA unavailable`);
    if (path === '/') {
      const script = html.match(/<script[^>]+src="([^"]+)"/);
      if (!script) throw new Error('Built JavaScript entry is missing');
      const asset = await fetch(new URL(script[1], base), { signal: AbortSignal.timeout(15000) });
      if (!asset.ok || !asset.headers.get('content-type')?.includes('javascript'))
        throw new Error('Built JavaScript entry is unavailable');
    }
    console.log(`PASS SPA ${path}`);
  }
  for (const path of ['/api/not-a-route', '/api/dev/mail', '/missing-smoke-asset.js']) {
    const response = await fetch(new URL(path, base), { signal: AbortSignal.timeout(15000) });
    if (
      response.status !== 404 ||
      !response.headers.get('content-type')?.includes('application/json')
    )
      throw new Error(`${path}: expected a JSON 404`);
    console.log(`PASS 404 ${path}`);
  }
}
const index = process.argv.indexOf('--url');
if (index >= 0) await smoke(process.argv[index + 1]);
else if (process.argv[1]?.endsWith('/smoke.js'))
  throw new Error('Usage: npm run smoke -- --url <base>');
