export class ApiError extends Error {
  constructor(message, { code, status = 0, details } = {}) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
    this.status = status;
    this.details = details;
  }
}
export async function apiClient(path, { method = 'GET', body, signal } = {}) {
  let response;
  try {
    response = await fetch(`/api${path}`, {
      method,
      credentials: 'same-origin',
      headers: {
        Accept: 'application/json',
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: signal
        ? AbortSignal.any([signal, AbortSignal.timeout(10000)])
        : AbortSignal.timeout(10000),
    });
  } catch (error) {
    if (signal?.aborted) throw error;
    throw new ApiError('Unable to connect. Please try again.', { code: 'NETWORK_ERROR' });
  }
  if (response.status === 204) return undefined;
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
    });
  return data;
}
