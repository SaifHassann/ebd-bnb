import * as service from '../services/authService.js';
import { refreshSession, logoutSession } from '../services/sessionService.js';
import { setSessionCookies, clearSessionCookies } from '../utils/authCookies.js';
import { assertCookieOrigin } from '../middleware/originCheck.js';
export const meta = (req) => ({
  ip: req.ip,
  deviceId: req.get('x-device-id'),
  userAgent: (req.get('user-agent') ?? '').slice(0, 512),
});
export const signedIn = (req, res, result) => {
  if (result.twoFactorRequired) {
    clearSessionCookies(res, req.app.locals.env);
    return res.json(result);
  }
  setSessionCookies(res, result, req.app.locals.env);
  res.json({ token: result.accessToken, user: result.user });
};
export async function register(req, res) {
  const result = await service.register(req.validated.body, meta(req), req.app.locals);
  res.status(result.token ? 201 : 202).json(result);
}
export async function login(req, res) {
  signedIn(req, res, await service.login(req.validated.body, meta(req), req.app.locals));
}
export async function refresh(req, res) {
  if (req.cookies.ebd_rt) assertCookieOrigin(req);
  signedIn(req, res, await refreshSession(req.cookies.ebd_rt, req.app.locals));
}
export async function logout(req, res) {
  await logoutSession(req.auth.familyId, req.app.locals);
  clearSessionCookies(res, req.app.locals.env);
  res.status(204).end();
}
export function me(req, res) {
  res.json({ user: req.auth.user });
}
export async function resend(req, res) {
  res.json(await service.resendVerification(req.auth.user._id, req.app.locals));
}
export async function verify(req, res) {
  signedIn(
    req,
    res,
    await service.verifyEmail(req.validated.body.token, meta(req), req.app.locals),
  );
}
export async function requestReset(req, res) {
  res.json(await service.requestPasswordReset(req.validated.body.email, req.app.locals));
}
export async function confirmReset(req, res) {
  const result = await service.resetPassword(req.validated.body, req.app.locals);
  clearSessionCookies(res, req.app.locals.env);
  res.json(result);
}
