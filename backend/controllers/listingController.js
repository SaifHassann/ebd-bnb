import * as writes from '../services/listingWriteService.js';
import * as listings from '../services/listingService.js';
export async function list(req, res) {
  res
    .status(200)
    .json(await listings.listListings(req.validated.query, req.app.locals.env, req.app.locals));
}
export async function detail(req, res) {
  const { listing, visitor } = await listings.viewedListing(
    req.validated.params.id,
    req.cookies.ebd_visitor,
    req.app.locals.env.LOCATION_PRIVACY_SECRET,
    req.app.locals,
  );
  res.cookie('ebd_visitor', visitor, {
    httpOnly: true,
    secure: req.app.locals.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: 365 * 86400000,
    path: '/',
  });
  res.status(200).json(listing);
}

export async function create(req, res) {
  res
    .status(201)
    .json(await writes.createListing(req.validated.body, req.auth.user, req.app.locals.env));
}
export async function update(req, res) {
  res.json(
    await writes.updateListing(
      req.validated.params.id,
      req.validated.body,
      req.auth.user,
      req.app.locals.env,
    ),
  );
}
export async function remove(req, res) {
  await writes.deleteListing(req.validated.params.id, req.auth.user);
  res.status(204).end();
}
export async function own(req, res) {
  res.json(await writes.ownListings(req.auth.user, req.validated.query));
}
export async function ownDetail(req, res) {
  res.json(await writes.getOwnListing(req.validated.params.id, req.auth.user));
}

export async function destinations(req, res) {
  res.json(await listings.listingDestinations(req.validated.query));
}
export async function calendar(req, res) {
  res.json(
    await listings.listingCalendar(req.validated.params.id, req.validated.query, req.app.locals),
  );
}
export async function quote(req, res) {
  res.json(
    await listings.listingQuote(
      req.validated.params.id,
      req.validated.query,
      req.app.locals.env,
      req.app.locals,
    ),
  );
}
