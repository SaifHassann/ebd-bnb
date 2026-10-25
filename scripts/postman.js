import newman from 'newman';
import { readFile } from 'node:fs/promises';
import { startLocalServer } from './local-server.js';
const server = await startLocalServer();
try {
  const collection = JSON.parse(
    await readFile(new URL('../postman/ebd-bnb.postman_collection.json', import.meta.url), 'utf8'),
  );
  await new Promise((resolve, reject) =>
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
        else resolve();
      },
    ),
  );
} finally {
  await server.stop();
}
