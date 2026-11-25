import newman from 'newman';
import { randomUUID } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { startLocalServer } from './local-server.js';
const server = await startLocalServer();
try {
  const collection = JSON.parse(
    await readFile(new URL('../postman/ebd-bnb.postman_collection.json', import.meta.url), 'utf8'),
  );
  function assignIds(items) {
    for (const item of items) {
      if (item.item) assignIds(item.item);
      else item.id ??= randomUUID();
    }
  }
  if (process.argv.includes('--save-examples')) assignIds(collection.item);
  const summary = await new Promise((resolve, reject) =>
    newman.run(
      {
        collection,
        envVar: [
          { key: 'baseUrl', value: server.url },
          { key: 'appUrl', value: 'http://127.0.0.1:3000' },
        ],
        reporters: 'cli',
        timeoutScript: 65000, // The collection respects the one-minute login window.
      },
      (error, summary) => {
        if (error) reject(error);
        else if (summary.run.failures.length)
          reject(new Error(`${summary.run.failures.length} Postman failures`));
        else resolve(summary);
      },
    ),
  );
  if (process.argv.includes('--save-examples')) {
    const redact = (value, key = '') => {
      if (
        /^(?:secret|clientSecret|accessToken|refreshToken|challengeToken|token|password|passwordHash|secretEnc|qrCode|otpauthUri|backupCodes|html|text)$/i.test(
          key,
        )
      )
        return '<omitted one-time or email content>';
      if (Array.isArray(value)) return value.slice(0, 1).map((entry) => redact(entry));
      if (value && typeof value === 'object')
        return Object.fromEntries(
          Object.entries(value).map(([name, entry]) => [name, redact(entry, name)]),
        );
      if (typeof value === 'string')
        return value
          .replace(/([?&]token=)[^&\s]+/g, '$1<redacted>')
          .replace(/(\/shared-wishlist#)[a-f\d]{64}/gi, '$1<redacted>')
          .slice(0, 600);
      return value;
    };
    const samples = new Map();
    for (const execution of summary.run.executions) {
      if (!execution.response || execution.response.code >= 300) continue;
      const contentType = execution.response.headers.get('Content-Type') ?? '';
      let body = execution.response.stream.toString();
      if (body) {
        try {
          body = JSON.stringify(redact(JSON.parse(body)), null, 2);
        } catch {
          if (contentType.startsWith('image/'))
            body = `[Binary ${contentType} response omitted: ${execution.response.stream.length} bytes]`;
          else if (!contentType.startsWith('text/'))
            throw new Error(`Unsupported response example content type: ${contentType}`);
        }
      }
      samples.set(execution.item.id, {
        name: 'Successful disposable-fixture response (arrays abbreviated; secrets omitted)',
        originalRequest: execution.item.toJSON().request,
        status: execution.response.status,
        code: execution.response.code,
        header: [{ key: 'Content-Type', value: contentType }],
        body,
      });
    }
    function save(items) {
      for (const item of items)
        if (item.item) save(item.item);
        else if (samples.has(item.id))
          item.response = [{ ...samples.get(item.id), originalRequest: item.request }];
    }
    save(collection.item);
    const { format, resolveConfig } = await import('prettier');
    const file = new URL('../postman/ebd-bnb.postman_collection.json', import.meta.url);
    await writeFile(
      file,
      await format(JSON.stringify(collection), { ...(await resolveConfig(file)), parser: 'json' }),
    );
    console.log('Saved sanitized response examples from the passing disposable run.');
  }
} finally {
  await server.stop();
}
