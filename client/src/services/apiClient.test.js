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
it('three concurrent expired requests share one refresh and retry once', async () => {
  let refreshed = false;
  let refreshCalls = 0;
  vi.stubGlobal(
    'fetch',
    vi.fn(async (path) => {
      if (path === '/api/auth/refresh') {
        refreshCalls++;
        await new Promise((resolve) => setTimeout(resolve, 10));
        refreshed = true;
        return Response.json({ user: {} });
      }
      if (!refreshed)
        return Response.json({ error: 'Expired', code: 'TOKEN_EXPIRED' }, { status: 401 });
      return Response.json({ ok: true });
    }),
  );
  await expect(
    Promise.all([apiClient('/one'), apiClient('/two'), apiClient('/three')]),
  ).resolves.toEqual([{ ok: true }, { ok: true }, { ok: true }]);
  expect(refreshCalls).toBe(1);
});
it('Web Locks coordinate independent tabs and check cookies before rotating again', async () => {
  let locked = Promise.resolve();
  let refreshed = false;
  let refreshCalls = 0;
  vi.stubGlobal('navigator', {
    locks: {
      request: vi.fn((_name, callback) => {
        const next = locked.then(callback);
        locked = next.catch(() => {});
        return next;
      }),
    },
  });
  vi.stubGlobal(
    'fetch',
    vi.fn(async (path) => {
      if (path === '/api/auth/refresh') {
        refreshCalls++;
        await new Promise((resolve) => setTimeout(resolve, 10));
        refreshed = true;
        return Response.json({ user: {} });
      }
      return refreshed
        ? Response.json({ ok: true })
        : Response.json({ error: 'Expired', code: 'TOKEN_EXPIRED' }, { status: 401 });
    }),
  );
  vi.resetModules();
  const first = await import('./apiClient.js');
  vi.resetModules();
  const second = await import('./apiClient.js');
  await Promise.all([first.apiClient('/one'), second.apiClient('/two')]);
  expect(navigator.locks.request).toHaveBeenCalledTimes(2);
  expect(refreshCalls).toBe(1);
});
it('failed refresh never loops; credential errors never refresh; retryAfter survives normalization', async () => {
  const fetch = vi.fn(async (path) =>
    Response.json(
      {
        error: 'Sign in',
        code: path === '/api/auth/refresh' ? 'INVALID_REFRESH' : 'TOKEN_EXPIRED',
      },
      { status: 401 },
    ),
  );
  vi.stubGlobal('fetch', fetch);
  await expect(apiClient('/private')).rejects.toMatchObject({ code: 'INVALID_REFRESH' });
  expect(fetch.mock.calls.filter(([path]) => path === '/api/auth/refresh')).toHaveLength(1);
  fetch.mockClear();
  await expect(apiClient('/auth/login', { method: 'POST', body: {} })).rejects.toMatchObject({
    status: 401,
  });
  expect(fetch).toHaveBeenCalledTimes(1);
  fetch.mockResolvedValue(
    Response.json({ error: 'Locked', code: 'ACCOUNT_LOCKED', retryAfter: 60 }, { status: 429 }),
  );
  await expect(apiClient('/auth/login')).rejects.toMatchObject({ retryAfter: 60 });
});
it('a restored access cookie skips refresh, revoked sessions do not refresh, and abort propagates', async () => {
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(
      Response.json({ error: 'Expired', code: 'TOKEN_EXPIRED' }, { status: 401 }),
    )
    .mockResolvedValueOnce(Response.json({ user: {} }))
    .mockResolvedValueOnce(Response.json({ ok: true }));
  vi.stubGlobal('fetch', fetch);
  await expect(apiClient('/private')).resolves.toEqual({ ok: true });
  expect(fetch.mock.calls.some(([path]) => path === '/api/auth/refresh')).toBe(false);
  fetch.mockResolvedValue(
    Response.json({ error: 'Revoked', code: 'SESSION_REVOKED' }, { status: 401 }),
  );
  await expect(apiClient('/private')).rejects.toMatchObject({ code: 'SESSION_REVOKED' });
  const controller = new AbortController();
  controller.abort();
  fetch.mockRejectedValue(controller.signal.reason);
  await expect(apiClient('/private', { signal: controller.signal })).rejects.toBe(
    controller.signal.reason,
  );
});
