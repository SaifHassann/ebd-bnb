import * as bookings from '../services/bookingService.js';
import * as reads from '../services/bookingReadService.js';
import * as cancellations from '../services/cancellationService.js';
export async function preview(req, res) {
  res.json(
    await cancellations.cancellationPreview(req.validated.params.id, req.auth.user, req.app.locals),
  );
}
export async function cancellation(req, res) {
  res.json(
    await cancellations.cancelBooking(
      req.validated.params.id,
      req.validated.body,
      req.auth.user,
      req.app.locals,
    ),
  );
}
export async function receipt(req, res) {
  res.json(await reads.bookingReceipt(req.validated.params.id, req.auth.user, req.app.locals));
}
export async function paymentHistory(req, res) {
  res.json(await reads.paymentHistory(req.validated.query, req.auth.user, req.app.locals));
}
export async function create(req, res) {
  res
    .status(201)
    .json(
      await bookings.createBooking(
        req.validated.body,
        req.validated.headers['idempotency-key'],
        req.auth.user,
        req.app.locals,
      ),
    );
}
export async function list(req, res) {
  res.json(await reads.listBookings(req.validated.query, req.auth.user, req.app.locals));
}
export async function detail(req, res) {
  res.json(await reads.getBooking(req.validated.params.id, req.auth.user, req.app.locals));
}
export async function decision(req, res) {
  res.json(
    await bookings.decideBooking(
      req.validated.params.id,
      req.validated.body,
      req.auth.user,
      req.app.locals,
    ),
  );
}
export async function withdrawal(req, res) {
  res.json(await bookings.withdrawBooking(req.validated.params.id, req.auth.user, req.app.locals));
}
