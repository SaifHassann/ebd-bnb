import * as writes from '../services/listingWriteService.js';
import * as listings from '../services/listingService.js';
export async function list(req, res) {
  res.status(200).json(await listings.listListings(req.validated.query));
}
export async function detail(req, res) {
  res.status(200).json(await listings.getListing(req.validated.params.id));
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
