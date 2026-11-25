import { Notification } from '../../models/BookingCommunication.js';
import { beforeAll, afterAll, beforeEach, it, expect, vi } from 'vitest';
import Stripe from 'stripe';
import request from 'supertest';
import { createApp } from '../../app.js';
import { connectDatabase } from '../../db.js';
import { createLogger } from '../../config/logger.js';
import { createSession } from '../../services/sessionService.js';
import { createStripeProvider } from '../../providers/payments/stripe.js';
import { createPaymentProvider } from '../../providers/payments/index.js';
import { testEnv } from '../helpers.js';
import { fixtureId } from '../../seed/fixtures.js';
import { Booking } from '../../models/Booking.js';
import { Listing } from '../../models/Listing.js';
import { ReservedNight } from '../../models/ReservedNight.js';
import { ProcessedWebhookEvent } from '../../models/ProcessedWebhookEvent.js';
import { setClock, resetClock } from '../../utils/clock.js';
const env = testEnv({
    STRIPE_SECRET_KEY: 'sk_test_mock',
    STRIPE_PUBLISHABLE_KEY: 'pk_test_mock',
    STRIPE_WEBHOOK_SECRET: 'whsec_mock',
  }),
  logger = createLogger(env);
const signing = new Stripe('sk_test_mock');
let close, app, sdk, provider, instant, cookie, listing;
const send = (path, body = {}, key = 'stripe-booking-key') =>
  request(app)
    .post(`/api${path}`)
    .set('Origin', env.APP_URL)
    .set('Cookie', cookie)
    .set('Idempotency-Key', key)
    .send(body);
const webhook = (event, valid = true) => {
  const payload = JSON.stringify(event);
  return request(app)
    .post('/api/payments/webhook')
    .set('Content-Type', 'application/json')
    .set(
      'stripe-signature',
      valid
        ? signing.webhooks.generateTestHeaderString({ payload, secret: env.STRIPE_WEBHOOK_SECRET })
        : 'bad-signature',
    )
    .send(payload);
};
const bookingAndPayment = async () => {
  const booking = (
    await send('/bookings', {
      listingId: String(listing._id),
      checkIn: '2028-06-10',
      checkOut: '2028-06-13',
      adults: 1,
    }).expect(201)
  ).body;
  const payment = (
    await send(`/bookings/${booking._id}/payment`, {}, 'stripe-payment-key').expect(201)
  ).body;
  return {
    booking,
    payment,
    event: {
      id: 'evt_success',
      type: 'payment_intent.succeeded',
      livemode: false,
      data: {
        object: {
          id: payment.paymentId,
          metadata: { bookingId: booking._id },
          amount: payment.amount,
          amount_received: payment.amount,
          currency: 'usd',
          livemode: false,
        },
      },
    },
  };
};
beforeAll(async () => {
  close = await connectDatabase(env, logger);
});
beforeEach(async () => {
  vi.restoreAllMocks();
  instant = new Date('2028-06-01T12:00:00Z');
  setClock(() => instant);
  await Booking.deleteMany({});
  await ProcessedWebhookEvent.deleteMany({});
  const source = await Listing.findById(fixtureId(1001)).select('+location').lean();
  delete source._id;
  listing = await Listing.create(source);
  cookie = `ebd_at=${(await createSession(fixtureId(1), {}, env)).accessToken}`;
  sdk = {
    paymentIntents: {
      create: vi.fn(async (input) => ({
        id: `pi_${input.metadata.bookingId}`,
        client_secret: 'mock-client-secret',
      })),
      retrieve: vi.fn(async () => ({ status: 'processing' })),
    },
    refunds: {
      create: vi.fn(async (input) => ({
        id: 're_mock',
        amount: input.amount,
        status: 'succeeded',
      })),
    },
    webhooks: { constructEvent: vi.fn((...args) => signing.webhooks.constructEvent(...args)) },
  };
  provider = createStripeProvider(env, sdk);
  app = createApp({ env, logger, paymentProvider: provider });
});
afterAll(async () => {
  resetClock();
  await close?.();
});
it('selects Stripe with the validated test trio and creates one automatic-method intent with an idempotency key', async () => {
  expect(createPaymentProvider(env).name).toBe('stripe');
  const { booking, payment } = await bookingAndPayment();
  expect(payment.clientSecret).toBe('mock-client-secret');
  expect(sdk.paymentIntents.create).toHaveBeenCalledWith(
    {
      amount: booking.priceSnapshot.total,
      currency: 'usd',
      metadata: { bookingId: booking._id },
      automatic_payment_methods: { enabled: true },
    },
    { idempotencyKey: `booking:${booking._id}:payment:stripe-payment-key` },
  );
  await send(`/bookings/${booking._id}/payment`, {}, 'stripe-payment-key').expect(201);
  expect(sdk.paymentIntents.create).toHaveBeenCalledTimes(1);
  expect(await provider.confirm(await Booking.findById(booking._id).lean())).toEqual({
    status: 'processing',
  });
  expect((await Booking.findById(booking._id)).status).toBe('pending_payment');
  const detail = await request(app)
    .get(`/api/bookings/${booking._id}`)
    .set('Cookie', cookie)
    .expect(200);
  expect(JSON.stringify(detail.body)).not.toContain('mock-client-secret');
});
it('verifies raw-body signatures, rejects mismatches/live mode and processes a duplicate signed event once', async () => {
  const { booking, event } = await bookingAndPayment();
  await webhook(event, false).expect(400);
  expect(await ProcessedWebhookEvent.countDocuments()).toBe(0);
  for (const patch of [
    { amount_received: 1 },
    { currency: 'eur' },
    { metadata: { bookingId: fixtureId(999999) } },
    { livemode: true },
  ])
    await webhook({ ...event, data: { object: { ...event.data.object, ...patch } } }).expect(400);
  const outcomes = await Promise.all([webhook(event), webhook(event)]);
  expect(outcomes.map((r) => r.status)).toEqual([200, 200]);
  expect(Buffer.isBuffer(sdk.webhooks.constructEvent.mock.calls[0][0])).toBe(true);
  expect(await ProcessedWebhookEvent.countDocuments()).toBe(1);
  expect(
    (await Booking.findById(booking._id)).statusHistory.filter((h) => h.status === 'confirmed'),
  ).toHaveLength(1);
  await webhook({ id: 'evt_other', type: 'customer.created' }).expect(200);
});
it('a late conflicting success refunds with a stable Stripe key; interrupted commit retries without duplicate provider refund', async () => {
  const { booking, event } = await bookingAndPayment();
  instant = new Date('2028-06-01T12:16:00Z');
  cookie = `ebd_at=${(await createSession(fixtureId(1), {}, env)).accessToken}`;
  const winner = (
    await send(
      '/bookings',
      { listingId: String(listing._id), checkIn: '2028-06-10', checkOut: '2028-06-13', adults: 1 },
      'winner-booking-key',
    ).expect(201)
  ).body;
  vi.spyOn(ProcessedWebhookEvent, 'create').mockRejectedValueOnce(new Error('interrupted marker'));
  await webhook(event).expect(500);
  expect(await ProcessedWebhookEvent.countDocuments()).toBe(0);
  await webhook(event).expect(200);
  await webhook(event).expect(200);
  expect(sdk.refunds.create).toHaveBeenCalledTimes(2);
  expect(sdk.refunds.create.mock.calls[0]).toEqual(sdk.refunds.create.mock.calls[1]);
  expect(sdk.refunds.create.mock.calls[0][1].idempotencyKey).toContain(
    `booking:${booking._id}:late-refund:`,
  );
  expect((await Booking.findById(booking._id)).refunds).toHaveLength(1);
  expect(await ReservedNight.countDocuments({ bookingId: winner._id })).toBe(3);
});
it('signed payment failures do not downgrade an already confirmed payment', async () => {
  const { booking, event } = await bookingAndPayment();
  await webhook(event).expect(200);
  await webhook({ ...event, id: 'evt_failure', type: 'payment_intent.payment_failed' }).expect(200);
  expect((await Booking.findById(booking._id)).payment.status).toBe('succeeded');
});
it('signed refund updates settle a pending goodwill refund once and reject forged/mismatched/live outcomes', async () => {
  const { booking, event } = await bookingAndPayment();
  await webhook(event).expect(200);
  const adminCookie = `ebd_at=${(await createSession(fixtureId(3), {}, env)).accessToken}`;
  const detail = (
    await request(app)
      .get(`/api/admin/bookings/${booking._id}`)
      .set('Cookie', adminCookie)
      .expect(200)
  ).body;
  sdk.refunds.create.mockImplementation(async (input) => ({
    id: 're_pending',
    amount: input.amount,
    status: 'pending',
  }));
  await request(app)
    .post(`/api/admin/bookings/${booking._id}/refunds`)
    .set('Cookie', adminCookie)
    .set('Origin', env.APP_URL)
    .send({
      amount: 1000,
      expectedRevision: detail.revision,
      reason: 'Provider settlement verification',
    })
    .expect(201);
  const update = {
    id: 'evt_refund_update',
    type: 'refund.updated',
    livemode: false,
    data: {
      object: {
        id: 're_pending',
        metadata: { bookingId: booking._id },
        amount: 1000,
        currency: 'usd',
        status: 'succeeded',
      },
    },
  };
  await webhook(update, false).expect(400);
  await webhook({ ...update, livemode: true }).expect(400);
  await webhook({ ...update, data: { object: { ...update.data.object, amount: 1001 } } }).expect(
    400,
  );
  await webhook(update).expect(200);
  await webhook(update).expect(200);
  await webhook({
    ...update,
    id: 'evt_old_pending',
    data: { object: { ...update.data.object, status: 'pending' } },
  }).expect(200);
  expect((await Booking.findById(booking._id)).refunds[0].status).toBe('succeeded');
  expect(await ProcessedWebhookEvent.countDocuments({ eventId: 'evt_refund_update' })).toBe(1);
});

it('settles a missed Stripe payment by retrieving its provider state and tolerates a webhook arriving afterwards', async () => {
  const { reconcilePayments } = await import('../../services/paymentReconciliationService.js');
  const { booking, event } = await bookingAndPayment();
  const intent = { ...event.data.object, status: 'succeeded', livemode: false };
  sdk.paymentIntents.retrieve = vi
    .fn()
    .mockRejectedValueOnce(new Error('temporarily unavailable'))
    .mockResolvedValue(intent);
  expect((await reconcilePayments(app.locals)).failed).toBe(1);
  expect((await Booking.findById(booking._id)).status).toBe('pending_payment');
  await reconcilePayments(app.locals);
  await webhook(event).expect(200);
  const result = await Booking.findById(booking._id);
  expect(result.status).toBe('confirmed');
  expect(result.statusHistory.filter((h) => h.status === 'confirmed')).toHaveLength(1);
});

it('records a failed intent once when its delayed webhook follows provider reconciliation', async () => {
  const { reconcilePayments } = await import('../../services/paymentReconciliationService.js');
  const { booking, event } = await bookingAndPayment();
  const intent = {
    ...event.data.object,
    status: 'requires_payment_method',
    last_payment_error: { code: 'card_declined' },
  };
  sdk.paymentIntents.retrieve = vi.fn().mockResolvedValue(intent);
  const filter = { type: 'payment_failed', userId: booking.guestId };
  const before = await Notification.countDocuments(filter);
  await reconcilePayments(app.locals);
  await webhook({
    ...event,
    id: 'evt_delayed_failure',
    type: 'payment_intent.payment_failed',
    data: { object: intent },
  }).expect(200);
  await reconcilePayments(app.locals);
  expect((await Booking.findById(booking._id)).payment.status).toBe('failed');
  expect(await Notification.countDocuments(filter)).toBe(before + 1);
});
