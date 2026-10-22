import { AppError } from '../utils/AppError.js';

export function originCheck(appUrl) {
  return (req, _res, next) => {
    if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
    const source = req.get('origin') || req.get('referer');
    let origin;
    try {
      origin = new URL(source).origin;
    } catch {
      origin = null;
    }
    if (origin !== appUrl) throw new AppError(403, 'BAD_ORIGIN', 'Request origin is not allowed');
    next();
  };
}
