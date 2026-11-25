import { startLocalServer, stopOnSignals } from '../../../scripts/local-server.js';

const server = await startLocalServer({ identityOnly: true });
stopOnSignals(server);
process.send({ ready: true });
