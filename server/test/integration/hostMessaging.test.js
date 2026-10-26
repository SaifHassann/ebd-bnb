import { beforeAll, afterAll, it, expect } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import { createApp } from '../../src/app.js';
import { connectDatabase } from '../../src/config/database.js';
import { createLogger } from '../../src/config/logger.js';
import { createSession } from '../../src/services/sessionService.js';
import { runScheduledMessages } from '../../src/services/hostMessagingService.js';
import { Booking } from '../../src/models/Booking.js';
import { User } from '../../src/models/User.js';
import { Conversation, Message } from '../../src/models/BookingCommunication.js';
import { ScheduledMessage } from '../../src/models/HostMessaging.js';
import { fixtureId } from '../../seed/fixtures.js';
import { setClock, resetClock } from '../../src/utils/clock.js';
import { testEnv } from '../helpers.js';
import { addDays, zonedDateTimeToUtc } from '@ebd/shared';
const env = testEnv(),
  logger = createLogger(env),
  app = createApp({ env, logger });
let close,
  cookies = {},
  reply,
  booking,
  conversation,
  instant = new Date('2028-03-01T12:00:00Z');
const template = {
  name: 'Arrival welcome',
  body: 'Hello {guestFirstName}, welcome to {listingTitle} on {checkIn}. Entry code 2468.',
};
async function credentials() {
  for (const [name, id] of Object.entries({ host: 2, guest: 1, other: 4, admin: 3 }))
    cookies[name] = 'ebd_at=' + (await createSession(fixtureId(id), {}, env)).accessToken;
}
function send(method, path, body = {}, who = 'host') {
  const agent = request(app);
  return agent[method]('/api/hosting' + path)
    .set('Origin', env.APP_URL)
    .set('Cookie', cookies[who] ?? '')
    .send(body);
}
async function schedule(daysBefore = 1, quickReplyId = reply._id) {
  const input = { bookingId: String(booking._id), quickReplyId, daysBefore };
  const preview = (await send('post', '/scheduled-messages/preview', input).expect(200)).body;
  return { input: { ...input, previewVersion: preview.previewVersion }, preview };
}
beforeAll(async () => {
  setClock(() => instant);
  close = await connectDatabase(env, logger);
  await User.updateOne({ _id: fixtureId(4) }, { $addToSet: { roles: 'host' } });
  await credentials();
  booking = await Booking.findById(fixtureId(70001)).lean();
  conversation = await Conversation.findOne({
    listingId: booking.listingId,
    guestId: booking.guestId,
  }).lean();
});
afterAll(async () => {
  resetClock();
  await close?.();
});
it('quick replies validate supported placeholders, enforce ownership and preview the actual guest and reservation', async () => {
  for (const who of ['visitor', 'guest', 'admin'])
    await send('get', '/quick-replies', {}, who).expect(who === 'visitor' ? 401 : 403);
  for (const body of ['{email}', '{guestFirstName', '{}'])
    await send('post', '/quick-replies', { ...template, body }).expect(400);
  await send('post', '/quick-replies', { ...template, hostId: fixtureId(4) }).expect(400);
  reply = (await send('post', '/quick-replies', template).expect(201)).body;
  expect(reply.hostId).toBeUndefined();
  expect((await send('get', '/quick-replies?limit=1').expect(200)).body.data).toHaveLength(1);
  const preview = (
    await send('post', `/quick-replies/${reply._id}/preview`, {
      conversationId: String(conversation._id),
    }).expect(200)
  ).body;
  expect(preview.body).toContain('Nour');
  expect(preview.body).toContain(booking.bookedTerms.title);
  expect(preview.body).not.toContain('{');
  const contactReply = (
    await send('post', '/quick-replies', {
      name: 'Inquiry contact',
      body: 'Hello {guestFirstName}, ask about {listingTitle} at host@example.test before {checkIn}.',
    }).expect(201)
  ).body;
  const inquiryPreview = (
    await send('post', `/quick-replies/${contactReply._id}/preview`, {
      conversationId: fixtureId(76001),
    }).expect(200)
  ).body;
  expect(inquiryPreview.body).toContain('your arrival date');
  expect(inquiryPreview.body).toContain('[hidden until booking is confirmed]');
  expect(inquiryPreview.body).not.toContain('host@example.test');
  await send('delete', '/quick-replies/' + contactReply._id).expect(204);
  const longReply = (
    await send('post', '/quick-replies', {
      name: 'Expanded length',
      body: '{listingTitle}'.repeat(130),
    }).expect(201)
  ).body;
  await send('post', `/quick-replies/${longReply._id}/preview`, {
    conversationId: String(conversation._id),
  }).expect(400);
  await send('delete', '/quick-replies/' + longReply._id).expect(204);
  for (const method of ['patch', 'delete'])
    await send(
      method,
      '/quick-replies/' + reply._id,
      method === 'patch' ? template : {},
      'other',
    ).expect(403);
  await send(
    'post',
    `/quick-replies/${reply._id}/preview`,
    { conversationId: String(conversation._id) },
    'other',
  ).expect(403);
  await send('delete', '/quick-replies/' + fixtureId(999999)).expect(404);
  await send('delete', '/quick-replies/bad').expect(400);
  await send('patch', '/quick-replies/' + reply._id, {
    ...template,
    name: 'Updated welcome',
  }).expect(200);
});
it('schedules preview local arrival days, reject stale previews and duplicates, and retain a cancellable snapshot after template deletion', async () => {
  const { input, preview } = await schedule();
  expect(preview.scheduledFor).toBe(
    zonedDateTimeToUtc(
      addDays(booking.checkIn, -1),
      booking.bookedTerms.checkInFrom,
      booking.bookedTerms.timezone,
    ).toISOString(),
  );
  await send('post', '/scheduled-messages', { ...input, previewVersion: '0'.repeat(64) }).expect(
    409,
  );
  await send('post', '/scheduled-messages', input, 'other').expect(403);
  const results = await Promise.all([
    send('post', '/scheduled-messages', input),
    send('post', '/scheduled-messages', input),
  ]);
  expect(results.map((r) => r.status).sort()).toEqual([201, 409]);
  const row = results.find((r) => r.status === 201).body;
  expect(
    (await send('get', '/scheduled-messages').expect(200)).body.data.some((r) => r._id === row._id),
  ).toBe(true);
  await send('delete', '/scheduled-messages/' + row._id, {}, 'other').expect(403);
  await send('delete', '/scheduled-messages/' + fixtureId(999999)).expect(404);
  await send('delete', '/quick-replies/' + reply._id).expect(204);
  expect(
    (await send('get', '/scheduled-messages').expect(200)).body.data.find((r) => r._id === row._id)
      .body,
  ).toBe(preview.body);
  await send('delete', '/scheduled-messages/' + row._id).expect(204);
  await send('delete', '/scheduled-messages/' + row._id).expect(409);
  expect(
    (await send('get', '/scheduled-messages?tab=history').expect(200)).body.data.some(
      (r) => r._id === row._id && r.status === 'cancelled',
    ),
  ).toBe(true);
  reply = (await send('post', '/quick-replies', template).expect(201)).body;
});
it('concurrent and restarted jobs deliver exactly one authorized private message and notification', async () => {
  const { input, preview } = await schedule();
  const row = (await send('post', '/scheduled-messages', input).expect(201)).body;
  const before = await Message.countDocuments({
    conversationId: conversation._id,
    body: preview.body,
  });
  await runScheduledMessages(app.locals);
  expect((await ScheduledMessage.findById(row._id)).status).toBe('pending');
  instant = new Date(preview.scheduledFor);
  await Promise.all([runScheduledMessages(app.locals), runScheduledMessages(app.locals)]);
  await runScheduledMessages(createApp({ env, logger }).locals);
  expect(
    await Message.countDocuments({ conversationId: conversation._id, body: preview.body }),
  ).toBe(before + 1);
  const sent = await ScheduledMessage.findById(row._id);
  expect(sent.status).toBe('sent');
  expect(sent.messageId).toBeTruthy();
  await credentials();
  await send('delete', '/scheduled-messages/' + row._id).expect(409);
});
it('cancelled or ineligible bookings, unverified guests and suspended hosts suppress private sends', async () => {
  instant = new Date('2028-03-01T12:00:00Z');
  await credentials();
  for (const reason of ['booking', 'unverified', 'suspended', 'cancelled']) {
    const created = (
      await send('post', '/quick-replies', { ...template, name: reason }).expect(201)
    ).body;
    const { input, preview } = await schedule(2, created._id);
    const row = (await send('post', '/scheduled-messages', input).expect(201)).body;
    if (reason === 'booking')
      await Booking.updateOne({ _id: booking._id }, { $set: { status: 'cancelled_by_guest' } });
    if (reason === 'unverified')
      await User.updateOne({ _id: booking.guestId }, { $set: { emailVerifiedAt: null } });
    if (reason === 'suspended')
      await User.updateOne({ _id: booking.hostId }, { $set: { status: 'suspended' } });
    if (reason === 'cancelled') await send('delete', '/scheduled-messages/' + row._id).expect(204);
    const before = await Message.countDocuments();
    instant = new Date(preview.scheduledFor);
    await runScheduledMessages(app.locals);
    expect(await Message.countDocuments()).toBe(before);
    expect((await ScheduledMessage.findById(row._id)).status).toBe(
      reason === 'cancelled' ? 'cancelled' : 'suppressed',
    );
    await Booking.updateOne({ _id: booking._id }, { $set: { status: 'confirmed' } });
    await User.updateMany(
      { _id: mongoose.trusted({ $in: [booking.guestId, booking.hostId] }) },
      { $set: { status: 'active', emailVerifiedAt: new Date('2027-01-01Z') } },
    );
    instant = new Date('2028-03-01T12:00:00Z');
    await credentials();
  }
  const input = { bookingId: fixtureId(70005), quickReplyId: reply._id, daysBefore: 1 };
  await send('post', '/scheduled-messages/preview', input).expect(409);
  await send('post', '/scheduled-messages/preview', {
    ...input,
    bookingId: fixtureId(999999),
  }).expect(404);
});
