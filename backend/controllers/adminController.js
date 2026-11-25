import { reconcileAdminBooking } from '../services/paymentReconciliationService.js';
import * as read from '../services/adminReadService.js';
import * as userActions from '../services/adminUserService.js';
import { changeListingStatus } from '../services/adminListingService.js';
import { effectiveSettings, updateSettings } from '../services/settingsService.js';
export async function users(req, res) {
  res.status(200).json(await read.listAdminUsers(req.validated.query));
}
export async function user(req, res) {
  res.status(200).json(await read.getAdminUser(req.validated.params.id));
}
export async function status(req, res) {
  res
    .status(200)
    .json(
      await userActions.changeUserStatus(
        req.validated.params.id,
        req.validated.body,
        req.auth.user,
        req.app.locals,
      ),
    );
}
export async function sessions(req, res) {
  res.status(200).json(await read.listAdminSessions(req.validated.params.id, req.validated.query));
}
export async function signOutAll(req, res) {
  await userActions.forceSignOut(
    req.validated.params.id,
    null,
    req.validated.body,
    req.auth.user,
    req.app.locals,
  );
  res.status(204).end();
}
export async function signOutDevice(req, res) {
  await userActions.forceSignOut(
    req.validated.params.id,
    req.validated.params.sessionId,
    req.validated.body,
    req.auth.user,
    req.app.locals,
  );
  res.status(204).end();
}
export async function notes(req, res) {
  res.status(200).json(await read.listAdminNotes(req.validated.params.id, req.validated.query));
}
export async function addNote(req, res) {
  res
    .status(201)
    .json(
      await userActions.addAdminNote(req.validated.params.id, req.validated.body, req.auth.user),
    );
}
export async function reset(req, res) {
  res
    .status(200)
    .json(
      await userActions.adminPasswordReset(
        req.validated.params.id,
        req.validated.body,
        req.auth.user,
        req.app.locals,
      ),
    );
}
export async function listings(req, res) {
  res.status(200).json(await read.listAdminListings(req.validated.query));
}
export async function listingStatus(req, res) {
  res
    .status(200)
    .json(
      await changeListingStatus(
        req.validated.params.id,
        req.validated.body,
        req.auth.user,
        req.app.locals,
      ),
    );
}
export async function audit(req, res) {
  res.status(200).json(await read.listAuditLogs(req.validated.query));
}
export async function settings(req, res) {
  res.status(200).json(await effectiveSettings(req.app.locals.env));
}
export async function saveSettings(req, res) {
  res.status(200).json(await updateSettings(req.validated.body, req.auth.user, req.app.locals.env));
}

export async function reconcilePayment(req, res) {
  res.json(
    await reconcileAdminBooking(
      req.validated.params.id,
      req.validated.body.reason,
      req.auth.user,
      req.app.locals,
    ),
  );
}
