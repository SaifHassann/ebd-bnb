import { afterEach, it, expect, vi } from 'vitest';
import { apiClient } from './apiClient.js';
afterEach(() => vi.unstubAllGlobals());
it('sends JSON with same-origin cookies and parses responses', async () => {
  const fetch = vi.fn().mockResolvedValue(new Response(JSON.stringify({ ok: true })));
  vi.stubGlobal('fetch', fetch);
  await expect(apiClient('/example', { method: 'POST', body: { a: 1 } })).resolves.toEqual({
    ok: true,
  });
  expect(fetch).toHaveBeenCalledWith(
    '/api/example',
    expect.objectContaining({ credentials: 'same-origin', body: '{"a":1}' }),
  );
});
it('normalizes typed API errors', async () => {
  vi.stubGlobal(
    'fetch',
    vi
      .fn()
      .mockResolvedValue(
        new Response(
          JSON.stringify({ error: 'Invalid input', code: 'VALIDATION_ERROR', details: [] }),
          { status: 400 },
        ),
      ),
  );
  await expect(apiClient('/example')).rejects.toMatchObject({
    status: 400,
    code: 'VALIDATION_ERROR',
  });
});
it('handles no-content, invalid JSON and network failure', async () => {
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(new Response(null, { status: 204 }))
    .mockResolvedValueOnce(new Response('<html>'))
    .mockRejectedValueOnce(new TypeError('network'));
  vi.stubGlobal('fetch', fetch);
  await expect(apiClient('/example')).resolves.toBeUndefined();
  await expect(apiClient('/example')).rejects.toMatchObject({ code: 'INVALID_RESPONSE' });
  await expect(apiClient('/example')).rejects.toMatchObject({ code: 'NETWORK_ERROR' });
});
