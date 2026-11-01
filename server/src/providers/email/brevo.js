export class EmailProviderError extends Error {
  constructor(message = 'Email provider request failed') {
    super(message);
    this.name = 'EmailProviderError';
    this.code = 'EMAIL_PROVIDER_UNAVAILABLE';
  }
}

export function createBrevoProvider(env, fetchImpl = globalThis.fetch) {
  async function request(path, body) {
    try {
      const response = await fetchImpl(`https://api.brevo.com/v3${path}`, {
        method: body ? 'POST' : 'GET',
        headers: {
          accept: 'application/json',
          'api-key': env.BREVO_API_KEY,
          ...(body ? { 'content-type': 'application/json' } : {}),
        },
        ...(body ? { body: JSON.stringify(body) } : {}),
        signal: AbortSignal.timeout(10000),
        redirect: 'error',
      });
      if (response.status !== (body ? 201 : 200)) throw new EmailProviderError();
      return await response.json();
    } catch {
      // Provider bodies/errors may echo recipients, tokens or credentials.
      throw new EmailProviderError();
    }
  }
  return {
    async verify() {
      const account = await request('/account');
      const senderResponse = await request('/senders');
      const senders = senderResponse?.senders;
      if (
        account?.relay?.enabled !== true ||
        !Array.isArray(senders) ||
        !senders.some(
          (sender) =>
            sender?.active === true &&
            typeof sender.email === 'string' &&
            sender.email.toLowerCase() === env.EMAIL_FROM.toLowerCase(),
        )
      )
        throw new EmailProviderError();
    },
    async send({ to, subject, html, text }) {
      const result = await request('/smtp/email', {
        sender: { name: "ebd bn'b", email: env.EMAIL_FROM },
        to: [{ email: to }],
        subject,
        htmlContent: html,
        textContent: text,
      });
      if (typeof result?.messageId !== 'string' || !result.messageId)
        throw new EmailProviderError();
      return { messageId: result.messageId };
    },
  };
}
