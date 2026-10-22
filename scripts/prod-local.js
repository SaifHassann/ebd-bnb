import { startLocalServer, stopOnSignals } from './local-server.js';
const port = Number(process.env.PORT || 3000);
const server = await startLocalServer({ production: true, port });
stopOnSignals(server);
console.log(`Disposable production preview: ${server.url} (TEST DATA; no real email or payments)`);
