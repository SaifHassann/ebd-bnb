import { EmailProviderError } from './brevo.js';

export function createResendProvider(env, fetchImpl = globalThis.fetch) {
  async function request(path, body) {
    try {
      const response = await fetchImpl(`https://api.resend.com${path}`, {
        method: body ? 'POST' : 'GET',
        headers: {
          accept: 'application/json',
          authorization: `Bearer ${env.RESEND_API_KEY}`,
          ...(body ? { 'content-type': 'application/json' } : {}),
        },
        ...(body ? { body: JSON.stringify(body) } : {}),
        signal: AbortSignal.timeout(10000),
        redirect: 'error',
      });
      if (!response.ok) throw new EmailProviderError();
      return await response.json();
    } catch {
      // Provider bodies/errors may echo recipients, tokens or credentials.
      throw new EmailProviderError();
    }
  }

  return {
    async verify() {
      const result = await request('/domains?limit=100');
      const senderDomain = env.EMAIL_FROM.split('@').at(-1).toLowerCase();
      const sender = result?.data?.find((domain) => domain?.name?.toLowerCase() === senderDomain);
      if (
        !sender ||
        !['verified', 'partially_verified'].includes(sender.status) ||
        sender.capabilities?.sending !== 'enabled'
      )
        throw new EmailProviderError();
    },
    async send({ to, subject, html, text }) {
      const result = await request('/emails', {
        from: `ebd bn'b <${env.EMAIL_FROM}>`,
        to: [to],
        subject,
        html,
        text,
      });
      if (typeof result?.id !== 'string' || !result.id) throw new EmailProviderError();
      return { messageId: result.id };
    },
  };
}
