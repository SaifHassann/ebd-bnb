import { beforeAll, afterAll, beforeEach, it, expect, vi } from 'vitest';
import request from 'supertest';
import { createApp } from '../../src/app.js';
import { connectDatabase } from '../../src/config/database.js';
import { createLogger } from '../../src/config/logger.js';
import { createSession } from '../../src/services/sessionService.js';
import { testEnv } from '../helpers.js';
import { fixtureId } from '../../seed/fixtures.js';
import { Booking } from '../../src/models/Booking.js';
import { LedgerEntry } from '../../src/models/LedgerEntry.js';
import { Listing } from '../../src/models/Listing.js';
import { ReservedNight } from '../../src/models/ReservedNight.js';
import { User } from '../../src/models/User.js';
import { Notification } from '../../src/models/BookingCommunication.js';
import { setClock, resetClock } from '../../src/utils/clock.js';
import { runBookingJobs } from '../../src/jobs/bookings.js';
const env = testEnv(),
  logger = createLogger(env),
  app = createApp({ env, logger });
let close,
  instant,
  listing,
  cookies,
  nextKey = 0;
const send = (method, path, body = {}, who = 'guest') => {
  const client = request(app);
  return client[method](`/api${path}`)
    .set('Origin', env.APP_URL)
    .set('Cookie', cookies[who] ?? '')
    .set('Idempotency-Key', `cancellation-key-${++nextKey}`)
    .send(body);
};
const login = async () => {
  cookies = {};
  for (const [name, id] of [
    ['guest', 1],
    ['host', 2],
    ['admin', 3],
  ])
    cookies[name] = `ebd_at=${(await createSession(fixtureId(id), {}, env)).accessToken}`;
};
const create = async (paid = true) => {
  const b = (
    await send('post', '/bookings', {
      listingId: String(listing._id),
      checkIn: '2028-06-10',
      checkOut: '2028-06-20',
      adults: 1,
    }).expect(201)
  ).body;
  if (!paid) return b;
  const p = (await send('post', `/bookings/${b._id}/payment`).expect(201)).body;
  return (
    await send('post', `/payments/simulated/${p.paymentId}/confirmation`, {
      cardNumber: '4242424242424242',
    }).expect(200)
  ).body;
};
const preview = async (id, who = 'guest') =>
  (await send('get', `/bookings/${id}/cancellation`, {}, who).expect(200)).body;
const cancel = (id, p, who = 'guest') =>
  send(
    'post',
    `/bookings/${id}/cancellation`,
    { version: p.version, reason: 'Travel plans changed' },
    who,
  );
beforeAll(async () => {
  close = await connectDatabase(env, logger);
});
beforeEach(async () => {
  vi.restoreAllMocks();
  instant = new Date('2028-06-01T12:00:00Z');
  setClock(() => instant);
  await Booking.deleteMany({});
  await LedgerEntry.deleteMany({});
  const source = await Listing.findById(fixtureId(1001)).select('+location').lean();
  delete source._id;
  listing = await Listing.create({
    ...source,
    timezone: 'Europe/Berlin',
    settings: {
      ...source.settings,
      instantBook: true,
      cancellationPolicy: 'moderate',
      minNights: 1,
    },
    pricing: { ...source.pricing, weeklyDiscountBps: 1500 },
  });
  await login();
});
afterAll(async () => {
  vi.restoreAllMocks();
  resetClock();
  await close?.();
});
it('preview equals execution, reverses the earning, releases nights and leaves an immutable receipt', async () => {
  const b = await create(),
    p = await preview(b._id);
  expect(p.amount).toBe(b.priceSnapshot.total);
  const result = (await cancel(b._id, p).expect(200)).body;
  expect(result.cancellation.refundAmount).toBe(p.amount);
  expect(result.refunds[0].status).toBe('succeeded');
  expect(await ReservedNight.countDocuments({ bookingId: b._id })).toBe(0);
  const ledger = await LedgerEntry.find({ bookingId: b._id }).lean();
  expect(ledger).toHaveLength(2);
  expect(ledger.reduce((sum, row) => sum + row.amount, 0)).toBe(0);
  await cancel(b._id, p).expect(409);
  await Listing.updateOne(
    { _id: listing._id },
    { title: 'Changed later', 'pricing.pricePerNight': 1 },
  );
  const receipt = (await send('get', `/bookings/${b._id}/receipt`).expect(200)).body;
  expect(receipt.priceSnapshot).toEqual(b.priceSnapshot);
  expect(receipt.bookedTerms.title).toBe(b.bookedTerms.title);
  expect(receipt).not.toHaveProperty('ledger');
  expect(receipt.bookedTerms.address.line1).toBeUndefined();
  expect((await send('get', '/payments').expect(200)).body.data[0]._id).toBe(b._id);
  await send('get', `/bookings/${b._id}/receipt`, {}, 'visitor').expect(401);
});
it('crossing a policy boundary returns a fresh preview outside details and requires reconfirmation', async () => {
  const b = await create(),
    p = await preview(b._id);
  instant = new Date(new Date(b.bookedTerms.scheduledCheckInAt).getTime() - 120 * 3600000 + 60000);
  await login();
  const changed = (await cancel(b._id, p).expect(409)).body;
  expect(changed.code).toBe('REFUND_PREVIEW_CHANGED');
  expect(changed).not.toHaveProperty('details');
  expect(changed.preview.amount).toBeLessThan(p.amount);
  expect((await Booking.findById(b._id)).status).toBe('confirmed');
  const result = (await cancel(b._id, changed.preview).expect(200)).body;
  expect(result.cancellation.refundAmount).toBe(changed.preview.amount);
  expect(result.payment.status).toBe('partially_refunded');
  expect((await LedgerEntry.findOne({ bookingId: b._id, type: 'adjustment' })).amount).toBe(
    changed.preview.hostAdjustment,
  );
});
it('unpaid cancellation refunds nothing; a later payment refunds without resurrecting a terminal booking', async () => {
  const b = await create(false),
    payment = (await send('post', `/bookings/${b._id}/payment`).expect(201)).body;
  const p = await preview(b._id);
  expect(p.amount).toBe(0);
  await send('get', `/bookings/${b._id}/receipt`).expect(409);
  await cancel(b._id, p).expect(200);
  const late = (
    await send('post', `/payments/simulated/${payment.paymentId}/confirmation`, {
      cardNumber: '4242424242424242',
    }).expect(200)
  ).body;
  expect(late.status).toBe('cancelled_by_guest');
  expect(late.refunds[0].reason).toBe('LATE_PAYMENT_REFUNDED');
  expect(await LedgerEntry.countDocuments({ bookingId: b._id })).toBe(0);
  expect(await ReservedNight.countDocuments({ bookingId: b._id })).toBe(0);
});
it('guest cancellation cutoff is enforced while host cancellation after payout records a full negative adjustment', async () => {
  const b = await create(),
    p = await preview(b._id),
    start = new Date(b.bookedTerms.scheduledCheckInAt).getTime();
  instant = new Date(start);
  await login();
  await cancel(b._id, p).expect(409);
  const detail = (await send('get', `/bookings/${b._id}`).expect(200)).body;
  expect(detail.canCancel).toBe(false);
  expect(detail.contactSupport).toBe(true);
  instant = new Date(start + 24 * 3600000 - 1);
  await runBookingJobs(app.locals);
  expect((await LedgerEntry.findOne({ bookingId: b._id })).status).toBe('pending');
  instant = new Date(start + 24 * 3600000);
  await runBookingJobs(app.locals);
  expect((await LedgerEntry.findOne({ bookingId: b._id })).status).toBe('available');
  instant = new Date(start + 72 * 3600000);
  await login();
  await send('get', `/bookings/${b._id}`).expect(200);
  const earning = await LedgerEntry.findOne({ bookingId: b._id }).lean();
  expect(earning.status).toBe('paid_out');
  const count = (await User.findById(fixtureId(2))).hostStats.cancellationCount;
  await cancel(b._id, await preview(b._id, 'host'), 'host').expect(200);
  expect(
    (await ReservedNight.find({ bookingId: b._id }).sort({ date: 1 }).lean()).map((n) => n.date),
  ).toEqual(['2028-06-10', '2028-06-11', '2028-06-12']);
  expect((await User.findById(fixtureId(2))).hostStats.cancellationCount).toBe(count + 1);
  const receipt = (await send('get', `/bookings/${b._id}/receipt`, {}, 'host').expect(200)).body;
  expect(receipt.ledger).toHaveLength(2);
  expect(receipt.ledger.reduce((s, row) => s + row.amount, 0)).toBe(0);
  expect((await LedgerEntry.findById(earning._id)).paidOutAt).toEqual(earning.paidOutAt);
  await runBookingJobs(app.locals);
  await runBookingJobs(app.locals);
  expect(await LedgerEntry.countDocuments({ bookingId: b._id })).toBe(2);
});
it('cancellation races have one winner, and provider or transactional failures are retryable', async () => {
  const b = await create(),
    p = await preview(b._id);
  const refund = vi.spyOn(app.locals.payments, 'refund');
  refund.mockResolvedValueOnce({ status: 'failed' });
  await cancel(b._id, p).expect(500);
  expect((await Booking.findById(b._id)).status).toBe('confirmed');
  vi.spyOn(Notification, 'create').mockRejectedValueOnce(new Error('notification write failed'));
  await cancel(b._id, p).expect(500);
  expect((await Booking.findById(b._id)).refunds).toHaveLength(0);
  const results = await Promise.all(Array.from({ length: 5 }, () => cancel(b._id, p)));
  expect(results.filter((r) => r.status === 200)).toHaveLength(1);
  expect(results.filter((r) => r.status === 409)).toHaveLength(4);
  expect(new Set(refund.mock.calls.map((args) => args[2])).size).toBe(1);
  expect(await LedgerEntry.countDocuments({ bookingId: b._id })).toBe(2);
});
it('pay/cancel race either cancels an unpaid hold and refunds late success or rejects a stale unpaid preview', async () => {
  const b = await create(false),
    p = await preview(b._id),
    payment = (await send('post', `/bookings/${b._id}/payment`).expect(201)).body;
  const outcomes = await Promise.all([
    cancel(b._id, p),
    send('post', `/payments/simulated/${payment.paymentId}/confirmation`, {
      cardNumber: '4242424242424242',
    }),
  ]);
  expect(outcomes[1].status).toBe(200);
  expect([200, 409]).toContain(outcomes[0].status);
  const stored = await Booking.findById(b._id);
  if (stored.status === 'confirmed') {
    expect(outcomes[0].body.code).toBe('REFUND_PREVIEW_CHANGED');
    expect(await ReservedNight.countDocuments({ bookingId: b._id })).toBe(10);
  } else {
    expect(stored.status).toBe('cancelled_by_guest');
    expect(stored.refunds[0].amount).toBe(b.priceSnapshot.total);
    expect(await ReservedNight.countDocuments({ bookingId: b._id })).toBe(0);
  }
});
