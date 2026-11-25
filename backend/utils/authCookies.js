const base = (env) => ({ httpOnly: true, secure: env.NODE_ENV === 'production', sameSite: 'lax' });
export function accessCredential(authorization, cookie) {
  return authorization === undefined ? cookie : /^Bearer ([^\s]+)$/i.exec(authorization)?.[1];
}
export function setSessionCookies(res, result, env) {
  // The browser uses HttpOnly cookies. Only the access JWT is also returned to API clients.
  res.cookie('ebd_at', result.accessToken, { ...base(env), path: '/', maxAge: 15 * 60000 });
  res.cookie('ebd_rt', result.refreshToken, {
    ...base(env),
    path: '/api/auth',
    maxAge: 30 * 86400000,
  });
}
export function clearSessionCookies(res, env) {
  res.clearCookie('ebd_at', { ...base(env), path: '/' });
  res.clearCookie('ebd_rt', { ...base(env), path: '/api/auth' });
}
