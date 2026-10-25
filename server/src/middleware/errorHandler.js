import { AppError } from '../utils/AppError.js';

export function errorHandler(error, req, res, _next) {
  if (res.headersSent) return _next(error);
  if (error.type === 'entity.parse.failed')
    error = new AppError(400, 'INVALID_JSON', 'Request body must be valid JSON');
  if (error.type === 'entity.too.large')
    error = new AppError(400, 'BODY_TOO_LARGE', 'Request body is too large');
  const expected = error instanceof AppError;
  const status = expected ? error.status : 500;
  // Error messages and stacks can contain credentials or provider payloads.
  if (!expected)
    req.log?.error({ code: 'INTERNAL_ERROR', errorType: error.name }, 'Request failed');
  const body = {
    error: expected ? error.message : 'Something went wrong',
    code: expected ? error.code : 'INTERNAL_ERROR',
  };
  if (expected && error.details) body.details = error.details;
  if (expected && error.code === 'REFUND_PREVIEW_CHANGED') body.preview = error.preview;
  if (expected && error.retryAfter !== undefined) {
    body.retryAfter = error.retryAfter;
    res.set('Retry-After', String(error.retryAfter));
  }
  res.status(status).json(body);
}
