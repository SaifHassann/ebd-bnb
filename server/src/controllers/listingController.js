import * as listings from '../services/listingService.js';
export async function list(req, res) {
  res.status(200).json(await listings.listListings(req.validated.query));
}
export async function detail(req, res) {
  res.status(200).json(await listings.getListing(req.validated.params.id));
}
