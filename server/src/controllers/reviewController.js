import * as reviews from '../services/reviewService.js';
export async function listing(req, res) {
  res.json(
    await reviews.listingReviews(req.validated.params.id, req.validated.query, req.app.locals),
  );
}
export async function user(req, res) {
  res.json(await reviews.userReviews(req.validated.params.id, req.validated.query, req.app.locals));
}
export async function status(req, res) {
  res.json(
    await reviews.bookingReviewStatus(req.validated.params.id, req.auth.user, req.app.locals),
  );
}
export async function submit(req, res) {
  res
    .status(201)
    .json(
      await reviews.submitReview(
        req.validated.params.id,
        req.validated.body,
        req.auth.user,
        req.app.locals,
      ),
    );
}
export async function response(req, res) {
  res
    .status(201)
    .json(
      await reviews.respondToReview(
        req.validated.params.id,
        req.validated.body,
        req.auth.user,
        req.app.locals,
      ),
    );
}
export async function hosting(req, res) {
  res.json(await reviews.hostingReviews(req.validated.query, req.auth.user, req.app.locals));
}
