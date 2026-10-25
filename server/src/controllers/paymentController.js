import * as service from '../services/paymentService.js';
export async function initiate(req, res) {
  res
    .status(201)
    .json(
      await service.initiatePayment(
        req.validated.params.id,
        req.validated.headers['idempotency-key'],
        req.auth.user,
        req.app.locals,
      ),
    );
}
export async function simulated(req, res) {
  res.json(
    await service.confirmSimulated(
      req.validated.params.paymentId,
      req.validated.body,
      req.auth.user,
      req.app.locals,
    ),
  );
}
export async function webhook(req, res) {
  res.json(await service.paymentWebhook(req.body, req.get('stripe-signature'), req.app.locals));
}
