import { runServer } from '../server/src/server.js';

// Only the disposable launcher uses this entry point. The real production
// entry point has no endpoint override and always contacts Brevo over HTTPS.
const target = new URL(process.env.EBD_LOCAL_EMAIL_URL);
if (target.protocol !== 'http:' || target.hostname !== '127.0.0.1')
  throw new Error('The local email fixture must use a loopback HTTP server');
await runServer({
  emailFetch(url, options) {
    const source = new URL(url);
    if (source.origin !== 'https://api.brevo.com')
      throw new Error('Unexpected local provider request');
    return fetch(new URL(source.pathname, target), options);
  },
});
