import { beforeAll, afterAll, it, expect, vi } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import { dateInTimezone } from '@ebd/shared';
import { createApp } from '../../src/app.js';
import { connectDatabase } from '../../src/config/database.js';
import { createLogger } from '../../src/config/logger.js';
import { testEnv } from '../helpers.js';
import { fixtureId } from '../../seed/fixtures.js';
import { User } from '../../src/models/User.js';
import { Listing } from '../../src/models/Listing.js';
import { Booking } from '../../src/models/Booking.js';
import { LedgerEntry } from '../../src/models/LedgerEntry.js';
import { ReservedNight } from '../../src/models/ReservedNight.js';
import { Review } from '../../src/models/Review.js';
import { Report } from '../../src/models/Report.js';
import { AuditLog } from '../../src/models/AuditLog.js';
import { Message, Notification } from '../../src/models/BookingCommunication.js';
import { createSession } from '../../src/services/sessionService.js';
import { processRefundEvent } from '../../src/services/refundEventService.js';
import { now } from '../../src/utils/clock.js';
const env = testEnv(),
  logger = createLogger(env),
  app = createApp({ env, logger });
let close,
  cookies = {};
const send = (method, path, body = {}, who = 'admin') => {
  const client = request(app);
  return client[method]('/api' + path)
    .set('Origin', env.APP_URL)
    .set('Cookie', cookies[who] ?? '')
    .send(body);
};
const reason = 'Reviewed by support after checking the reservation';
const balance = async (id) =>
  (await LedgerEntry.find({ bookingId: id }).lean()).reduce((s, e) => s + e.amount, 0);
beforeAll(async () => {
  close = await connectDatabase(env, logger);
  for (const [who, id] of [
    ['host', 2],
    ['admin', 3],
    ['guest', 1],
  ])
    cookies[who] = `ebd_at=${(await createSession(fixtureId(id), {}, env)).accessToken}`;
});
afterAll(async () => {
  vi.restoreAllMocks();
  await close?.();
});
it('goodwill refund races reserve the cap once; stale retries fail, then full admin cancellation closes payment and ledger exactly', async () => {
  const id = fixtureId(70001),
    initial = (await send('get', `/admin/bookings/${id}`).expect(200)).body;
  const amount = 1234,
    body = { amount, expectedRevision: initial.revision, reason };
  const results = await Promise.all([
    send('post', `/admin/bookings/${id}/refunds`, body),
    send('post', `/admin/bookings/${id}/refunds`, body),
  ]);
  expect(results.map((r) => r.status).sort()).toEqual([201, 409]);
  expect((await Booking.findById(id)).refunds).toHaveLength(1);
  const adjustment = -Math.round(
    (initial.priceSnapshot.hostPayout * amount) / initial.priceSnapshot.total,
  );
  expect(await balance(id)).toBe(initial.priceSnapshot.hostPayout + adjustment);
  expect(await AuditLog.countDocuments({ action: 'booking.goodwill-refund', targetId: id })).toBe(
    1,
  );
  await send('post', `/admin/bookings/${id}/refunds`, body).expect(409);
  const updated = (await send('get', `/admin/bookings/${id}`).expect(200)).body;
  await send('post', `/admin/bookings/${id}/refunds`, {
    ...body,
    expectedRevision: updated.revision,
    amount: updated.remainingPaid + 1,
  }).expect(409);
  await send('post', `/admin/bookings/${id}/refunds`, {
    ...body,
    expectedRevision: updated.revision,
    amount: 1.5,
  }).expect(400);
  const preview = (await send('get', `/admin/bookings/${id}/cancellation`).expect(200)).body;
  expect(preview.amount).toBe(initial.priceSnapshot.total - amount);
  await send('post', `/admin/bookings/${id}/cancellation`, {
    version: preview.version,
    reason,
  }).expect(200);
  expect(await balance(id)).toBe(0);
  const final = await Booking.findById(id);
  expect(final.status).toBe('cancelled_by_admin');
  expect(final.refunds.reduce((s, r) => s + r.amount, 0)).toBe(initial.priceSnapshot.total);
  expect(await AuditLog.countDocuments({ action: 'booking.cancellation', targetId: id })).toBe(1);
  expect(
    await Notification.countDocuments({ type: 'booking_cancelled', userId: fixtureId(1) }),
  ).toBeGreaterThan(0);
});
it('provider pending/failed outcomes are truthful, reserve caps, and signed final events settle or reverse once', async () => {
  const id = fixtureId(70003),
    before = await balance(id),
    payments = app.locals.payments;
  const spy = vi.spyOn(payments, 'refund').mockImplementation(async (_b, amount) => ({
    externalId: 'refund_pending_phase8',
    amount,
    status: 'pending',
  }));
  let detail = (await send('get', `/admin/bookings/${id}`).expect(200)).body;
  await send('post', `/admin/bookings/${id}/refunds`, {
    amount: 500,
    expectedRevision: detail.revision,
    reason,
  })
    .expect(201)
    .expect((r) => expect(r.body.status).toBe('pending'));
  expect(await balance(id)).toBeLessThan(before);
  const event = {
    type: 'refund',
    eventId: 'refund-failed-phase8',
    bookingId: id,
    externalId: 'refund_pending_phase8',
    amount: 500,
    currency: detail.priceSnapshot.currency,
    status: 'failed',
  };
  await processRefundEvent(event, app.locals);
  await processRefundEvent(event, app.locals);
  expect(await balance(id)).toBe(before);
  expect((await Booking.findById(id)).payment.status).toBe('succeeded');
  await expect(
    processRefundEvent({ ...event, eventId: 'bad-amount', amount: 501 }, app.locals),
  ).rejects.toMatchObject({ status: 400 });
  spy.mockImplementation(async (_b, amount) => ({
    externalId: 'refund_failed_phase8',
    amount,
    status: 'failed',
  }));
  detail = (await send('get', `/admin/bookings/${id}`).expect(200)).body;
  await send('post', `/admin/bookings/${id}/refunds`, {
    amount: 500,
    expectedRevision: detail.revision,
    reason,
  })
    .expect(201)
    .expect((r) => expect(r.body.status).toBe('failed'));
  expect(await balance(id)).toBe(before);
  spy.mockRestore();
});
it('report decision is audited, notifies only its reporter, and safe paginated User 360 sections expose payment/report context', async () => {
  const report = await Report.findOne({ targetType: 'listing', status: 'open' }).lean();
  await send('patch', `/admin/reports/${report._id}`, { status: 'resolved', reason }).expect(200);
  await send('patch', `/admin/reports/${report._id}`, { status: 'dismissed', reason }).expect(409);
  expect(
    await AuditLog.countDocuments({ action: 'report.decision', targetId: String(report._id) }),
  ).toBe(1);
  expect(
    await Notification.countDocuments({
      userId: report.reporterId,
      type: 'report_updated',
      body: mongoose.trusted({ $regex: reason }),
    }),
  ).toBe(1);
  const payments = (
    await send('get', `/admin/users/${fixtureId(1)}/payments?page=1&limit=1`).expect(200)
  ).body;
  expect(payments.total).toBeGreaterThan(1);
  expect(payments.data).toHaveLength(1);
  expect(JSON.stringify(payments)).not.toMatch(/externalId|clientSecret|passwordHash/);
  for (const relation of ['filed', 'against'])
    expect(
      (await send('get', `/admin/users/${fixtureId(1)}/reports?relation=${relation}`).expect(200))
        .body.total,
    ).toBeGreaterThan(0);
  await send('get', '/admin/reports/not-an-id').expect(400);
  await send('get', `/admin/reports/${fixtureId(999999)}`).expect(404);
  for (const q of ['Nour', 'Salma', 'EBD-DEMO'])
    expect((await send('get', `/admin/bookings?q=${q}`).expect(200)).body.total).toBeGreaterThan(0);
});
for (const type of ['listing', 'user', 'review', 'message'])
  it(`report ${type} moderation is reversible, audited and preserves bookings and masking`, async () => {
    const report =
      (await Report.findOne({ targetType: type, status: 'open' }).lean()) ??
      (await Report.findOne({ targetType: type }).lean());
    const Model = { listing: Listing, user: User, review: Review, message: Message }[type];
    const before = await Model.findById(report.targetId).lean(),
      bookingCount = await Booking.countDocuments();
    const action = (action) =>
      send('post', `/admin/reports/${report._id}/moderation`, { action, reason });
    await action('apply').expect(200);
    await action('apply').expect(409);
    const hidden = await Model.findById(report.targetId).lean();
    if (['user', 'listing'].includes(type)) expect(hidden.status).toBe('suspended');
    else expect(hidden.hiddenAt).toBeTruthy();
    if (type === 'listing') {
      await send('get', `/listings/${report.targetId}`, {}, 'guest').expect(404);
      expect(
        await Notification.countDocuments({ userId: before.hostId, type: 'listing_suspended' }),
      ).toBeGreaterThan(0);
    }
    if (type === 'user') {
      expect(
        (
          await request(app)
            .post('/api/auth/login')
            .set('Origin', env.APP_URL)
            .send({ email: before.email, password: 'Nile!Stay602' })
        ).status,
      ).toBe(403);
    }
    await action('restore').expect(200);
    await action('restore').expect(409);
    const restored = await Model.findById(report.targetId).lean();
    if (['user', 'listing'].includes(type)) expect(restored.status).toBe(before.status);
    else expect(restored.hiddenAt).toBeUndefined();
    if (type === 'message') expect(restored.body).toBe(before.body);
    expect(await Booking.countDocuments()).toBe(bookingCount);
    expect(
      await AuditLog.countDocuments({ action: 'report.moderation', targetId: String(report._id) }),
    ).toBe(2);
  });
it('restoration cannot overwrite an independent later suspension and audit failure rolls the action back', async () => {
  const report = await Report.findOne({ targetType: 'listing' }).lean(),
    id = report.targetId;
  const action = (action) =>
    send('post', `/admin/reports/${report._id}/moderation`, { action, reason });
  await action('apply').expect(200);
  await send('patch', `/admin/listings/${id}`, { suspended: false, reason }).expect(200);
  await send('patch', `/admin/listings/${id}`, { suspended: true, reason }).expect(200);
  await action('restore').expect(409);
  expect((await Listing.findById(id)).status).toBe('suspended');
  await send('patch', `/admin/listings/${id}`, { suspended: false, reason }).expect(200);
  const review = await Report.findOne({ targetType: 'review' }).lean();
  const spy = vi.spyOn(AuditLog, 'create').mockRejectedValueOnce(new Error('Audit unavailable'));
  await send('post', `/admin/reports/${review._id}/moderation`, { action: 'apply', reason }).expect(
    500,
  );
  spy.mockRestore();
  expect((await Review.findById(review.targetId)).hiddenAt).toBeUndefined();
  expect((await Report.findById(review._id)).moderation.active).toBe(false);
});
it('admin cancellation preserves occupied nights and historical occupancy while releasing remaining inventory', async () => {
  const id = fixtureId(76005);
  const booking = await Booking.findById(id).lean();
  const today = dateInTimezone(now(), booking.bookedTerms.timezone);
  const before = await ReservedNight.find({ bookingId: id }).sort({ date: 1 }).lean();
  const history = before.filter((n) => n.date < today).map((n) => n.date);
  expect(history).toHaveLength(2);
  const path = `/hosting/insights?days=30&listingId=${booking.listingId}`;
  const metrics = (await send('get', path, {}, 'host').expect(200)).body.rows[0];
  const preview = (await send('get', `/admin/bookings/${id}/cancellation`).expect(200)).body;
  await send('post', `/admin/bookings/${id}/cancellation`, {
    version: preview.version,
    reason,
  }).expect(200);
  expect(
    (await ReservedNight.find({ bookingId: id }).sort({ date: 1 }).lean()).map((n) => n.date),
  ).toEqual(history);
  const after = (await send('get', path, {}, 'host').expect(200)).body.rows[0];
  expect(after.bookedNights).toBe(metrics.bookedNights);
  expect(after.occupancy).toBe(metrics.occupancy);
  expect(await balance(id)).toBe(0);
});
