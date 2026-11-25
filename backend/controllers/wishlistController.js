import * as wishlists from '../services/wishlistService.js';
export async function list(req, res) {
  res.json(await wishlists.listWishlists(req.validated.query, req.auth.user));
}
export async function create(req, res) {
  res.status(201).json(await wishlists.createWishlist(req.validated.body, req.auth.user));
}
export async function detail(req, res) {
  res.json(
    await wishlists.getWishlist(
      req.validated.params.id,
      req.validated.query,
      req.auth.user,
      req.app.locals,
    ),
  );
}
export async function rename(req, res) {
  res.json(
    await wishlists.renameWishlist(req.validated.params.id, req.validated.body, req.auth.user),
  );
}
export async function remove(req, res) {
  await wishlists.deleteWishlist(req.validated.params.id, req.auth.user);
  res.status(204).end();
}
export async function addListing(req, res) {
  res.json(
    await wishlists.changeWishlistListing(
      req.validated.params.id,
      req.validated.params.listingId,
      true,
      req.auth.user,
      req.app.locals,
    ),
  );
}
export async function removeListing(req, res) {
  await wishlists.changeWishlistListing(
    req.validated.params.id,
    req.validated.params.listingId,
    false,
    req.auth.user,
  );
  res.status(204).end();
}

export async function shared(req, res) {
  res.set('Cache-Control', 'no-store').json(await wishlists.sharedWishlist(req.validated.query));
}
export async function share(req, res) {
  res
    .set('Cache-Control', 'no-store')
    .status(201)
    .json(await wishlists.setWishlistSharing(req.validated.params.id, req.auth.user, true));
}
export async function revokeShare(req, res) {
  await wishlists.setWishlistSharing(req.validated.params.id, req.auth.user, false);
  res.status(204).end();
}
