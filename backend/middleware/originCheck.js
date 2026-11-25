import { AppError } from '../utils/AppError.js';

export function assertCookieOrigin(req) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return;
  const source = req.get('origin') ?? req.get('referer');
  if (!URL.canParse(source) || new URL(source).origin !== req.app.locals.env.APP_URL)
    throw new AppError(403, 'BAD_ORIGIN', 'Request origin is not allowed');
}
