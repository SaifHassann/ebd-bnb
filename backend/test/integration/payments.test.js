import { beforeAll, afterAll, beforeEach, it, expect, vi } from 'vitest';
import request from 'supertest';
import { createApp } from '../../app.js';
import { connectDatabase } from '../../db.js';
import { createLogger } from '../../config/logger.js';
import { createSession } from '../../services/sessionService.js';
import { processPaymentEvent } from '../../services/paymentService.js';
import { testEnv } from '../helpers.js';
import { fixtureId } from '../../seed/fixtures.js';
import { Booking } from '../../models/Booking.js';
import { Listing } from '../../models/Listing.js';
import { ReservedNight } from '../../models/ReservedNight.js';
import { ProcessedWebhookEvent } from '../../models/ProcessedWebhookEvent.js';
import { Notification } from '../../models/BookingCommunication.js';
import { setClock, resetClock } from '../../utils/clock.js';
const env = testEnv(),
  logger = createLogger(env),
  app = createApp({ env, logger });
let close, instant, listing, cookie, hostCookie;
const send = (method, path, body = {}, who = cookie, key = 'payment-test-key') => {
  const client = request(app);
  return client[method](`/api${path}`)
    .set('Origin', env.APP_URL)
    .set('Cookie', who)
    .set('Idempotency-Key', key)
    .send(body);
};
const create = async (key = 'booking-test-key') =>
  (
    await send(
      'post',
      '/bookings',
      { listingId: String(listing._id), checkIn: '2028-06-10', checkOut: '2028-06-13', adults: 1 },
      cookie,
      key,
    ).expect(201)
  ).body;
const initiate = async (id) => (await send('post', `/bookings/${id}/payment`).expect(201)).body;
const pay = (id, cardNumber = '4242 4242 4242 4242') =>
  send('post', `/payments/simulated/${id}/confirmation`, { cardNumber });
beforeAll(async () => {
  close = await connectDatabase(env, logger);
});
beforeEach(async () => {
  vi.restoreAllMocks();
  instant = new Date('2028-06-01T12:00:00Z');
  setClock(() => instant);
  await ProcessedWebhookEvent.deleteMany({});
  await Booking.deleteMany({});
  await Notification.deleteMany({});
  const source = await Listing.findById(fixtureId(1001)).select('+location').lean();
  delete source._id;
  listing = await Listing.create({
    ...source,
    settings: { ...source.settings, instantBook: true, minNights: 1 },
  });
  cookie = `ebd_at=${(await createSession(fixtureId(1), {}, env)).accessToken}`;
  hostCookie = `ebd_at=${(await createSession(fixtureId(2), {}, env)).accessToken}`;
});
afterAll(async () => {
  vi.restoreAllMocks();
  resetClock();
  await close?.();
});
it('simulated success is idempotent and confirms exactly once; only the guest may initiate or pay', async () => {
  const booking = await create();
  await send('post', `/bookings/${booking._id}/payment`, {}, hostCookie).expect(403);
  const payments = await Promise.all(Array.from({ length: 5 }, () => initiate(booking._id)));
  expect(new Set(payments.map((p) => p.paymentId)).size).toBe(1);
  await send(
    'post',
    `/bookings/${booking._id}/payment`,
    {},
    cookie,
    'different-payment-key',
  ).expect(409);
  const payment = payments[0];
  await send(
    'post',
    `/payments/simulated/${payment.paymentId}/confirmation`,
    { cardNumber: '4242424242424242' },
    hostCookie,
  ).expect(403);
  const confirmations = await Promise.all(Array.from({ length: 5 }, () => pay(payment.paymentId)));
  expect(confirmations.map((r) => r.status)).toEqual(Array(5).fill(200));
  const stored = await Booking.findById(booking._id).lean();
  expect(stored.statusHistory.filter((h) => h.status === 'confirmed')).toHaveLength(1);
  expect(stored.payment.status).toBe('succeeded');
  expect(stored.payment.method).toBe('Simulated test card');
  expect(await ProcessedWebhookEvent.countDocuments()).toBe(1);
  const nights = await ReservedNight.find({ bookingId: booking._id }).lean();
  expect(nights).toHaveLength(3);
  expect(nights.every((n) => n.kind === 'booking' && !n.expiresAt)).toBe(true);
  expect(JSON.stringify(stored)).not.toContain('4242424242424242');
});
it('documented declines return 402, unknown cards return 400, and successful retry preserves the hold', async () => {
  const booking = await create(),
    payment = await initiate(booking._id);
  expect((await pay(payment.paymentId, '4000 0000 0000 0002').expect(402)).body.code).toBe(
    'PAYMENT_DECLINED',
  );
  expect((await pay(payment.paymentId, '4000 0000 0000 9995').expect(402)).body.code).toBe(
    'INSUFFICIENT_FUNDS',
  );
  await pay(payment.paymentId, '5555 5555 5555 4444').expect(400);
  expect((await Booking.findById(booking._id)).status).toBe('pending_payment');
  expect(
    await Notification.countDocuments({ type: 'payment_failed', userId: fixtureId(1) }),
  ).toBeGreaterThanOrEqual(2);
  await pay(payment.paymentId).expect(200);
});
it('late success reacquires eligible dates, but taken dates automatically refund and never steal inventory', async () => {
  const booking = await create(),
    payment = await initiate(booking._id);
  instant = new Date('2028-06-01T12:16:00Z');
  cookie = `ebd_at=${(await createSession(fixtureId(1), {}, env)).accessToken}`;
  expect((await pay(payment.paymentId).expect(200)).body.status).toBe('confirmed');
  const source = listing.toObject();
  delete source._id;
  listing = await Listing.create(source);
  const late = await create('late-taken-key'),
    latePayment = await initiate(late._id);
  instant = new Date('2028-06-01T12:32:00Z');
  cookie = `ebd_at=${(await createSession(fixtureId(1), {}, env)).accessToken}`;
  const winner = await create('new-winner-key');
  const refunded = (await pay(latePayment.paymentId).expect(200)).body;
  expect(refunded.status).toBe('expired');
  expect(refunded.refunds).toHaveLength(1);
  expect(refunded.refunds[0]).toMatchObject({
    amount: late.priceSnapshot.total,
    reason: 'LATE_PAYMENT_REFUNDED',
    status: 'succeeded',
  });
  expect(await ReservedNight.countDocuments({ bookingId: winner._id })).toBe(3);
  await pay(latePayment.paymentId).expect(200);
  expect((await Booking.findById(late._id)).refunds).toHaveLength(1);
});
it('rejects mismatched identity, amount and currency without a marker or confirmation', async () => {
  const booking = await create(),
    payment = await initiate(booking._id);
  const event = {
    eventId: 'test-event',
    type: 'succeeded',
    bookingId: booking._id,
    externalId: payment.paymentId,
    amount: payment.amount,
    currency: payment.currency,
    method: 'Simulated test card',
  };
  for (const override of [
    { amount: 1 },
    { currency: 'EUR' },
    { externalId: 'wrong' },
    { bookingId: 'bad' },
    { bookingId: fixtureId(999999) },
    { currency: null },
  ])
    await expect(processPaymentEvent({ ...event, ...override }, app.locals)).rejects.toMatchObject({
      status: 400,
      code: 'PAYMENT_MISMATCH',
    });
  expect(await ProcessedWebhookEvent.countDocuments()).toBe(0);
  expect((await Booking.findById(booking._id)).status).toBe('pending_payment');
});
it('a failed final marker rolls back effects; the same event can be retried', async () => {
  const booking = await create(),
    payment = await initiate(booking._id);
  vi.spyOn(ProcessedWebhookEvent, 'create').mockRejectedValueOnce(new Error('interrupted write'));
  await pay(payment.paymentId).expect(500);
  expect((await Booking.findById(booking._id)).status).toBe('pending_payment');
  expect(await ProcessedWebhookEvent.countDocuments()).toBe(0);
  expect(await ReservedNight.countDocuments({ bookingId: booking._id, kind: 'hold' })).toBe(3);
  await pay(payment.paymentId).expect(200);
  expect(await ProcessedWebhookEvent.countDocuments()).toBe(1);
});
it('check-in cutoff and suspended-listing late success refund instead of resurrecting a stay', async () => {
  const booking = await create(),
    payment = await initiate(booking._id);
  await Listing.updateOne({ _id: listing._id }, { status: 'suspended' });
  instant = new Date('2028-06-01T12:16:00Z');
  cookie = `ebd_at=${(await createSession(fixtureId(1), {}, env)).accessToken}`;
  const result = (await pay(payment.paymentId).expect(200)).body;
  expect(result.status).toBe('expired');
  expect(result.payment.status).toBe('refunded');
  await request(app)
    .post('/api/payments/webhook')
    .set('Content-Type', 'application/json')
    .send('{}')
    .expect(404);
  await send('post', `/bookings/${booking._id}/payment`, {}, cookie, 'new-key-after-expiry').expect(
    409,
  );
});

it('reconciles an interrupted simulated payment after restart and never duplicates its inventory, ledger or notification effects', async () => {
  const { reconcilePayments } = await import('../../services/paymentReconciliationService.js');
  const { SimulatedPaymentReceipt } = await import('../../models/ProcessedWebhookEvent.js');
  const booking = await create('reconciliation-booking');
  const payment = await initiate(booking._id);
  const event = await app.locals.payments.confirm(await Booking.findById(booking._id).lean(), {
    cardNumber: '4242424242424242',
  });
  await SimulatedPaymentReceipt.create(event);
  expect(await ProcessedWebhookEvent.exists({ eventId: event.eventId })).toBeNull();
  const restarted = createApp({ env, logger });
  const interrupted = vi
    .spyOn(ProcessedWebhookEvent, 'create')
    .mockRejectedValueOnce(new Error('interrupted before marker'));
  expect((await reconcilePayments(restarted.locals)).failed).toBe(1);
  interrupted.mockRestore();
  expect((await Booking.findById(booking._id)).status).toBe('pending_payment');
  expect((await reconcilePayments(restarted.locals)).failed).toBe(0);
  await reconcilePayments(restarted.locals);
  const saved = await Booking.findById(booking._id).lean();
  expect(saved.payment.externalId).toBe(payment.paymentId);
  expect(saved.status).toBe('confirmed');
  expect(saved.statusHistory.filter((e) => e.status === 'confirmed')).toHaveLength(1);
  expect(await ProcessedWebhookEvent.countDocuments({ eventId: event.eventId })).toBe(1);
  expect(
    JSON.stringify(await SimulatedPaymentReceipt.findOne({ eventId: event.eventId }).lean()),
  ).not.toContain('4242424242424242');
});
it('keeps the winning promotion in the immutable accepted snapshot after the host changes the rule', async () => {
  await Listing.updateOne(
    { _id: listing._id },
    { $set: { 'pricing.lastMinuteDays': 9, 'pricing.lastMinuteDiscountBps': 2500 } },
  );
  const booked = await create('promotion-snapshot');
  expect(booked.priceSnapshot.promotion).toMatchObject({
    kind: 'last_minute',
    leadDays: 9,
    bps: 2500,
  });
  await Listing.updateOne({ _id: listing._id }, { $set: { 'pricing.lastMinuteDiscountBps': 0 } });
  await Booking.updateOne({ _id: booked._id }, { $set: { 'priceSnapshot.promotion.amount': 0 } });
  expect((await Booking.findById(booked._id).lean()).priceSnapshot.promotion).toEqual(
    booked.priceSnapshot.promotion,
  );
});
