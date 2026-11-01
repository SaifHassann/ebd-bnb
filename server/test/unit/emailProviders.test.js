import { afterEach, expect, it, vi } from 'vitest';
import { createEmailProvider } from '../../src/providers/email/index.js';
import { parseEnv } from '../../src/config/env.js';
import { productionSource } from '../helpers.js';

const env = {
  ...productionSource,
  BREVO_API_KEY: 'private-brevo-test-key',
  EMAIL_FROM: 'sender@example.test',
};
const reply = (data, status = 200) => new Response(JSON.stringify(data), { status });
afterEach(() => vi.restoreAllMocks());

it('selects Brevo before SMTP and sends existing HTML and plain text with the API key over HTTPS', async () => {
  const fetchImpl = vi.fn().mockResolvedValue(reply({ messageId: 'message-1' }, 201));
  const transport = { sendMail: vi.fn() };
  const storeEmail = vi.fn();
  const provider = createEmailProvider(env, { fetchImpl, transport, storeEmail });
  await expect(
    provider.send({
      to: 'guest@example.test',
      subject: 'Welcome',
      html: '<p>Hello</p>',
      text: 'Hello',
    }),
  ).resolves.toEqual({ messageId: 'message-1' });
  const [url, request] = fetchImpl.mock.calls[0];
  expect(url).toBe('https://api.brevo.com/v3/smtp/email');
  expect(request).toMatchObject({
    method: 'POST',
    redirect: 'error',
    headers: {
      'api-key': env.BREVO_API_KEY,
      'content-type': 'application/json',
      accept: 'application/json',
    },
  });
  expect(request.signal).toBeInstanceOf(AbortSignal);
  expect(JSON.parse(request.body)).toEqual({
    sender: { name: "ebd bn'b", email: env.EMAIL_FROM },
    to: [{ email: 'guest@example.test' }],
    subject: 'Welcome',
    htmlContent: '<p>Hello</p>',
    textContent: 'Hello',
  });
  expect(transport.sendMail).not.toHaveBeenCalled();
  expect(storeEmail).not.toHaveBeenCalled();
});

it.each([400, 401, 403, 429, 500])(
  'rejects Brevo HTTP %s without exposing provider bodies or falling back',
  async (status) => {
    const storeEmail = vi.fn();
    const fetchImpl = vi
      .fn()
      .mockResolvedValue(reply({ message: 'private-key-and-recipient' }, status));
    await expect(
      createEmailProvider(env, { fetchImpl, storeEmail }).send({ to: 'guest@example.test' }),
    ).rejects.toMatchObject({
      message: 'Email provider request failed',
      code: 'EMAIL_PROVIDER_UNAVAILABLE',
    });
    expect(storeEmail).not.toHaveBeenCalled();
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  },
);

it.each(['network', 'invalid-json', 'missing-message-id', 'null-payload'])(
  'sanitizes a %s failure',
  async (failure) => {
    const fetchImpl = vi.fn();
    if (failure === 'network')
      fetchImpl.mockRejectedValue(new Error('private provider credential'));
    else
      fetchImpl.mockResolvedValue(
        failure === 'invalid-json'
          ? new Response('private', { status: 201 })
          : reply(failure === 'null-payload' ? null : {}, 201),
      );
    await expect(
      createEmailProvider(env, { fetchImpl }).send({ to: 'guest@example.test' }),
    ).rejects.toThrow('Email provider request failed');
  },
);

it('checks authenticated account activation and the exact active sender without sending a startup email', async () => {
  const fetchImpl = vi
    .fn()
    .mockResolvedValueOnce(reply({ relay: { enabled: true } }))
    .mockResolvedValueOnce(reply({ senders: [{ email: 'SENDER@example.test', active: true }] }));
  await createEmailProvider(env, { fetchImpl }).verify();
  expect(fetchImpl.mock.calls.map(([url]) => url)).toEqual([
    'https://api.brevo.com/v3/account',
    'https://api.brevo.com/v3/senders',
  ]);
  expect(fetchImpl.mock.calls.every(([, options]) => options.method === 'GET')).toBe(true);
});

it.each([
  [false, 'sender@example.test', true],
  [true, 'different@example.test', true],
  [true, 'sender@example.test', false],
])('refuses a nonworking account/sender: %j', async (enabled, email, active) => {
  const fetchImpl = vi
    .fn()
    .mockResolvedValueOnce(reply({ relay: { enabled } }))
    .mockResolvedValueOnce(reply({ senders: [{ email, active }] }));
  await expect(createEmailProvider(env, { fetchImpl }).verify()).rejects.toThrow(
    'Email provider request failed',
  );
});

it('retains SMTP verification and development persistence', async () => {
  const transport = { verify: vi.fn().mockResolvedValue(true), sendMail: vi.fn() };
  await createEmailProvider(productionSource, { transport }).verify();
  expect(transport.verify).toHaveBeenCalledOnce();
  transport.verify.mockRejectedValue(new Error('private SMTP credential'));
  await expect(createEmailProvider(productionSource, { transport }).verify()).rejects.toThrow(
    'Email provider request failed',
  );
  const storeEmail = vi.fn();
  const email = { to: 'guest@example.test', text: 'Hello' };
  await createEmailProvider({ NODE_ENV: 'test' }, { storeEmail }).send(email);
  expect(storeEmail).toHaveBeenCalledWith(email);
});

it('accepts production Brevo without SMTP and requires a valid sender', () => {
  const source = { ...env, SMTP_HOST: '', SMTP_USER: '', SMTP_PASS: '' };
  expect(parseEnv(source).BREVO_API_KEY).toBe(env.BREVO_API_KEY);
  expect(() => parseEnv({ ...source, EMAIL_FROM: '' })).toThrow('EMAIL_FROM');
  expect(() => parseEnv({ ...source, EMAIL_FROM: 'invalid' })).toThrow('EMAIL_FROM');
  expect(() => parseEnv({ ...source, BREVO_API_KEY: '' })).toThrow('SMTP_HOST');
});

it('rejects malformed Brevo readiness data with the sanitized provider error', async () => {
  const fetchImpl = vi
    .fn()
    .mockResolvedValueOnce(reply(null))
    .mockResolvedValueOnce(reply({ senders: 'invalid' }));
  await expect(createEmailProvider(env, { fetchImpl }).verify()).rejects.toMatchObject({
    code: 'EMAIL_PROVIDER_UNAVAILABLE',
  });
});
