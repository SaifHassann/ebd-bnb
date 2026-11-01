import { createServer } from 'node:http';
import { randomBytes, randomUUID } from 'node:crypto';

// Owned by the disposable launcher only; never imported by production startup.
export async function startEmailTestServer() {
  const key = randomBytes(32).toString('hex');
  const sender = 'test@ebdbnb.test';
  const server = createServer(async (req, res) => {
    res.setHeader('Content-Type', 'application/json');
    if (req.headers['api-key'] !== key) {
      res.writeHead(401).end('{}');
      return;
    }
    if (req.method === 'GET' && req.url === '/v3/account')
      return res.end(JSON.stringify({ relay: { enabled: true } }));
    if (req.method === 'GET' && req.url === '/v3/senders')
      return res.end(JSON.stringify({ senders: [{ email: sender, active: true }] }));
    if (req.method === 'POST' && req.url === '/v3/smtp/email') {
      try {
        const chunks = [];
        for await (const chunk of req) chunks.push(chunk);
        const body = JSON.parse(Buffer.concat(chunks).toString());
        if (
          body.sender?.email !== sender ||
          !body.to?.[0]?.email ||
          !body.htmlContent ||
          !body.textContent
        )
          return res.writeHead(400).end('{}');
        return res.writeHead(201).end(JSON.stringify({ messageId: `local-${randomUUID()}` }));
      } catch {
        return res.writeHead(400).end('{}');
      }
    }
    res.writeHead(404).end('{}');
  });
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  return {
    key,
    sender,
    url: `http://127.0.0.1:${server.address().port}`,
    close: () =>
      new Promise((resolve) => {
        server.close(resolve);
        server.closeIdleConnections();
      }),
  };
}
