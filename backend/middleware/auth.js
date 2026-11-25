import { authenticate } from '../services/sessionService.js';
import { AppError } from '../utils/AppError.js';
import { assertCookieOrigin } from './originCheck.js';
import { accessCredential } from '../utils/authCookies.js';
export async function auth(req, _res, next) {
  const header = req.get('authorization');
  const token = accessCredential(header, req.cookies.ebd_at);
  req.auth = await authenticate(token, req.app.locals.env);
  if (header === undefined) assertCookieOrigin(req);
  next();
}
export function requireVerified(req, _res, next) {
  if (!req.auth.user.emailVerifiedAt)
    throw new AppError(403, 'EMAIL_NOT_VERIFIED', 'Verify your email to continue');
  next();
}
export function requireRole(role) {
  return (req, _res, next) => {
    if (
      !(Array.isArray(role) ? role : [role]).some((allowed) =>
        req.auth.user.roles.includes(allowed),
      )
    )
      throw new AppError(403, 'FORBIDDEN', 'You do not have access to this page');
    next();
  };
}
