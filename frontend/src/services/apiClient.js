export class ApiError extends Error {
  constructor(message, { code, status = 0, details, retryAfter, preview } = {}) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
    this.status = status;
    this.details = details;
    this.retryAfter = retryAfter;
    this.preview = preview;
  }
}
const devicePaths = new Set([
  '/auth/register',
  '/auth/login',
  '/auth/google',
  '/auth/login/2fa',
  '/auth/email-verification/confirmation',
]);
function deviceHeader(path) {
  if (!devicePaths.has(path)) return {};
  try {
    let id = localStorage.getItem('ebd-device');
    if (!id) {
      id = crypto.randomUUID();
      localStorage.setItem('ebd-device', id);
    }
    return { 'X-Device-Id': id };
  } catch {
    return {};
  }
}
async function request(path, { method = 'GET', body, signal, headers = {}, responseType } = {}) {
  let response;
  try {
    response = await fetch(`/api${path}`, {
      method,
      credentials: 'same-origin',
      headers: {
        Accept: 'application/json',
        ...deviceHeader(path),
        ...headers,
        ...(body === undefined || body instanceof FormData
          ? {}
          : { 'Content-Type': 'application/json' }),
      },
      body: body === undefined ? undefined : body instanceof FormData ? body : JSON.stringify(body),
      signal: signal
        ? AbortSignal.any([signal, AbortSignal.timeout(body instanceof FormData ? 60000 : 10000)])
        : AbortSignal.timeout(body instanceof FormData ? 60000 : 10000),
    });
  } catch (error) {
    if (signal?.aborted) throw error;
    throw new ApiError('Unable to connect. Please try again.', { code: 'NETWORK_ERROR' });
  }
  if (response.status === 204) return undefined;
  if (response.ok && responseType === 'text') return response.text();
  let data;
  try {
    data = await response.json();
  } catch {
    throw new ApiError('The server returned an unreadable response.', {
      code: 'INVALID_RESPONSE',
      status: response.status,
    });
  }
  if (!response.ok)
    throw new ApiError(typeof data.error === 'string' ? data.error : 'Request failed', {
      code: data.code ?? 'REQUEST_FAILED',
      status: response.status,
      details: data.details,
      retryAfter: data.retryAfter,
      preview: data.preview,
    });
  return data;
}
let refreshing;
function refresh() {
  if (!refreshing) {
    const recover = async () => {
      // A different tab (or an earlier delayed request) may already have rotated the cookies.
      try {
        await request('/auth/me');
        return;
      } catch (error) {
        if (!['TOKEN_EXPIRED', 'UNAUTHENTICATED'].includes(error.code)) throw error;
      }
      await request('/auth/refresh', { method: 'POST', body: {} });
    };
    refreshing = (
      navigator.locks ? navigator.locks.request('ebd-session-refresh', recover) : recover()
    ).finally(() => {
      refreshing = undefined;
    });
  }
  return refreshing;
}
const entrypoints = new Set([
  '/auth/register',
  '/auth/login',
  '/auth/google',
  '/auth/login/2fa',
  '/auth/refresh',
  '/auth/email-verification/confirmation',
  '/auth/password-reset',
  '/auth/password-reset/confirmation',
]);
export async function apiClient(path, options = {}) {
  try {
    return await request(path, options);
  } catch (error) {
    if (
      error.status !== 401 ||
      !['TOKEN_EXPIRED', 'UNAUTHENTICATED'].includes(error.code) ||
      entrypoints.has(path)
    )
      throw error;
    await refresh();
    return request(path, options);
  }
}
