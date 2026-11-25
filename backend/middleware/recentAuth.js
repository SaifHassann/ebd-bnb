import { now } from '../utils/clock.js';
import { AppError } from '../utils/AppError.js';
export function requireRecentAuth(req, _res, next) {
  if (!req.auth.authenticatedAt || now() - req.auth.authenticatedAt >= 600000)
    throw new AppError(
      403,
      'RECENT_AUTH_REQUIRED',
      'Confirm your identity before making this security change',
    );
  next();
}
