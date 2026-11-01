import { readFile } from 'node:fs/promises';
import newman from 'newman';
import { startLocalServer } from './local-server.js';
import { smoke } from './smoke.js';

const server = await startLocalServer({ production: true });
try {
  await smoke(server.url);
  const collection = JSON.parse(
    await readFile(
      new URL('../postman/production-smoke.postman_collection.json', import.meta.url),
      'utf8',
    ),
  );
  await new Promise((resolve, reject) =>
    newman.run(
      {
        collection,
        envVar: [
          { key: 'baseUrl', value: server.url },
          { key: 'appUrl', value: server.url },
        ],
        reporters: 'cli',
      },
      (error, summary) => {
        if (error) reject(error);
        else if (summary.run.failures.length)
          reject(new Error(`${summary.run.failures.length} production Postman failures`));
        else resolve();
      },
    ),
  );
} finally {
  await server.stop();
}
