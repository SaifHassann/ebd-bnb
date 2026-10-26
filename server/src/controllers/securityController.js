import * as service from '../services/securityService.js';
import * as google from '../services/googleAuthService.js';
import * as twoFactor from '../services/twoFactorService.js';
import { finishChallenge } from '../services/authChallengeService.js';
import { resetUserTwoFactor } from '../services/adminSecurityService.js';
import { meta, signedIn } from './authController.js';
import { setSessionCookies, clearSessionCookies } from '../utils/authCookies.js';
export async function googleLogin(req, res) {
  signedIn(req, res, await google.googleLogin(req.validated.body, meta(req), req.app.locals));
}
export async function challenge(req, res) {
  signedIn(req, res, await finishChallenge(req.validated.body, meta(req), req.app.locals));
}
export async function security(req, res) {
  res.json(await service.getSecurity(req.auth));
}
export async function reauthenticate(req, res) {
  res.json(await service.reauthenticate(req.validated.body, req.auth, req.app.locals));
}
export async function password(req, res) {
  res.json(await service.changePassword(req.validated.body, req.auth, req.app.locals));
}
export async function sessions(req, res) {
  res.json(await service.listOwnSessions(req.auth, req.validated.query));
}
export async function revokeSession(req, res) {
  const result = await service.revokeOwnSession(req.validated.params.id, req.auth, req.app.locals);
  if (result.current) clearSessionCookies(res, req.app.locals.env);
  res.status(204).end();
}
export async function revokeOthers(req, res) {
  await service.revokeOthers(req.auth, req.app.locals);
  res.status(204).end();
}
export async function setup(req, res) {
  res.status(201).json(await twoFactor.setupTwoFactor(req.auth, req.app.locals));
}
export async function enable(req, res) {
  res
    .status(201)
    .json(await twoFactor.enableTwoFactor(req.validated.body, req.auth, req.app.locals));
}
export async function disable(req, res) {
  await twoFactor.disableTwoFactor(req.validated.body, req.auth, req.app.locals);
  res.status(204).end();
}
export async function backupCodes(req, res) {
  res.status(201).json(await twoFactor.regenerateBackupCodes(req.auth, req.app.locals));
}
export async function link(req, res) {
  const result = await google.linkGoogle(req.validated.body, req.auth, meta(req), req.app.locals);
  if (result.accessToken) setSessionCookies(res, result, req.app.locals.env);
  res.json({ user: result.user, message: 'Google linked' });
}
export async function unlink(req, res) {
  await google.unlinkGoogle(req.auth, req.app.locals);
  res.status(204).end();
}
export async function adminReset(req, res) {
  await resetUserTwoFactor(
    req.validated.params.id,
    req.validated.body,
    req.auth.user,
    req.app.locals,
  );
  res.status(204).end();
}
