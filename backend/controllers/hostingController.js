import * as photos from '../services/photoService.js';
import * as publications from '../services/publicationService.js';
import * as calendars from '../services/hostCalendarService.js';
import { geocode as findLocation } from '../services/geocodingService.js';
export async function upload(req, res) {
  res
    .status(201)
    .json(
      await photos.addPhoto(req.validated.params.id, req.file, req.auth.user, req.app.locals.env),
    );
}
export async function order(req, res) {
  res.json(await photos.orderPhotos(req.validated.params.id, req.validated.body, req.auth.user));
}
export async function removePhoto(req, res) {
  await photos.removePhoto(
    req.validated.params.id,
    req.validated.params.photoId,
    req.auth.user,
    req.app.locals.env,
  );
  res.status(204).end();
}
export async function publish(req, res) {
  res
    .status(201)
    .json(
      await publications.publication(
        req.validated.params.id,
        req.auth.user,
        req.app.locals.env,
        true,
      ),
    );
}
export async function unlist(req, res) {
  await publications.publication(req.validated.params.id, req.auth.user, req.app.locals.env, false);
  res.status(204).end();
}
export async function calendar(req, res) {
  res.json(
    await calendars.hostCalendar(
      req.validated.params.id,
      req.validated.query,
      req.auth.user,
      req.app.locals,
    ),
  );
}
export async function editCalendar(req, res) {
  res.json(
    await calendars.editCalendar(
      req.validated.params.id,
      req.validated.body,
      req.auth.user,
      req.app.locals,
    ),
  );
}
export async function multiCalendar(req, res) {
  res.json(await calendars.multiCalendar(req.validated.query, req.auth.user, req.app.locals));
}
export async function calendarToken(req, res) {
  res
    .status(201)
    .json(
      await calendars.rotateCalendarToken(
        req.validated.params.id,
        req.auth.user,
        req.app.locals.env,
      ),
    );
}
export async function feed(req, res) {
  const content = await calendars.calendarFeed(req.validated.params.id, req.validated.query.token);
  res
    .type('text/calendar')
    .set('Content-Disposition', 'attachment; filename="availability.ics"')
    .send(content);
}
export async function geocode(req, res) {
  res.json(await findLocation(req.validated.query, req.app.locals.env));
}
export async function reviews(req, res) {
  res.json(await publications.reviewQueue(req.validated.query));
}
export async function review(req, res) {
  res.json(
    await publications.reviewListing(
      req.validated.params.id,
      req.validated.body,
      req.auth.user,
      req.app.locals,
    ),
  );
}
