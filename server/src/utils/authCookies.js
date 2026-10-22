const base = (env) => ({ httpOnly: true, secure: env.NODE_ENV === 'production', sameSite: 'lax' });
export function setSessionCookies(res, result, env) {
  // L3.4 HTTP headers: the browser stores HttpOnly cookies; JavaScript never receives credentials.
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
