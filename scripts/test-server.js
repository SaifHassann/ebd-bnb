import { startLocalServer, stopOnSignals } from './local-server.js';
const server = await startLocalServer({
  port: 3100,
  appUrl: 'http://127.0.0.1:5273',
  identityOnly: process.env.EBD_TEST_DATASET === 'identity-only',
});
stopOnSignals(server);
console.log(`Isolated E2E API: ${server.url}`);
