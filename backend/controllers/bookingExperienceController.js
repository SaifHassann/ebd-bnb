import * as service from '../services/bookingExperienceService.js';
export async function guidebook(req, res) {
  res.json(await service.guidebook(req.validated.params.id, req.auth.user));
}
export async function saveGuidebook(req, res) {
  res.json(await service.saveGuidebook(req.validated.params.id, req.validated.body, req.auth.user));
}
export async function guestReviews(req, res) {
  res.json(
    await service.guestReviews(
      req.validated.params.id,
      req.validated.query,
      req.auth.user,
      req.app.locals,
    ),
  );
}
export async function messages(req, res) {
  res.json(await service.messages(req.validated.params.id, req.validated.query, req.auth.user));
}
export async function sendMessage(req, res) {
  res
    .status(201)
    .json(
      await service.sendMessage(
        req.validated.params.id,
        req.validated.body,
        req.auth.user,
        req.app.locals,
      ),
    );
}
export async function notifications(req, res) {
  res.json(await service.notifications(req.validated.query, req.auth.user));
}
export async function unreadCount(req, res) {
  res.json(await service.unreadCount(req.auth.user));
}
export async function readNotifications(req, res) {
  res.json(await service.readNotifications(req.validated.body, req.auth.user, req.app.locals));
}
export async function report(req, res) {
  res
    .status(201)
    .json(await service.submitReport(req.validated.body, req.auth.user, req.app.locals));
}
export async function adminUserBookings(req, res) {
  res.json(
    await service.adminUserBookings(
      req.validated.params.id,
      req.validated.query,
      req.auth.user,
      req.app.locals,
    ),
  );
}
