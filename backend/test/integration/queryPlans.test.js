import { Wishlist } from '../../models/Wishlist.js';
import { hashToken } from '../../utils/authCrypto.js';
import { reconcilePayments } from '../../services/paymentReconciliationService.js';
import { sendReviewReminders } from '../../services/reviewLifecycleService.js';
import { beforeAll, afterAll, it, expect, vi } from 'vitest';
import request from 'supertest';
import { mkdir, writeFile } from 'node:fs/promises';
import { createApp } from '../../app.js';
import { connectDatabase } from '../../db.js';
import { createLogger } from '../../config/logger.js';
import { createSession } from '../../services/sessionService.js';
import { setClock, resetClock } from '../../utils/clock.js';
import { fixtureId } from '../../seed/fixtures.js';
import { testEnv } from '../helpers.js';
import { Listing } from '../../models/Listing.js';
import { Booking } from '../../models/Booking.js';
import { ReservedNight } from '../../models/ReservedNight.js';
import { PriceOverride } from '../../models/PriceOverride.js';
import { Conversation, Message } from '../../models/BookingCommunication.js';
const env = testEnv(),
  logger = createLogger(env),
  app = createApp({ env, logger });
let close, cookies, conversation;
const reports = [];
const fixtureShare = '0'.repeat(64);
beforeAll(async () => {
  setClock(() => new Date('2028-06-01T12:00:00Z'));
  close = await connectDatabase(env, logger);
  cookies = {};
  for (const [role, n] of [
    ['guest', 1],
    ['host', 2],
  ])
    cookies[role] = `ebd_at=${(await createSession(fixtureId(n), {}, env)).accessToken}`;
  await Wishlist.updateOne(
    { _id: fixtureId(80001) },
    { $set: { sharingEnabled: true, shareTokenHash: hashToken(fixtureShare) } },
  );
  await Booking.updateOne(
    { _id: fixtureId(70002) },
    { $set: { 'payment.provider': 'simulated', 'payment.status': 'pending' } },
  );
  conversation = await Conversation.findOne({
    guestId: fixtureId(1),
    listingId: fixtureId(1001),
  }).lean();
});
afterAll(async () => {
  vi.restoreAllMocks();
  resetClock();
  await close?.();
  if (reports.length === cases.length) {
    const folder = new URL('../../../docs/qa/', import.meta.url);
    await mkdir(folder, { recursive: true });
    await writeFile(new URL('query-plans.json', folder), JSON.stringify(reports, null, 2) + '\n');
    await writeFile(
      new URL('query-plans.md', folder),
      '# Actual service query plans\n\nCaptured actual queries from API requests and scheduled jobs against the seeded database, then replayed with `explain("executionStats")`. No index hints or simplified replacement queries. Every winning plan uses an index and contains no COLLSCAN. Small seed measurements establish plan selection, not production-scale latency.\n\n| Query | Indexes | Returned | Keys examined | Documents examined |\n|---|---|---:|---:|---:|\n' +
        reports
          .map(
            (r) =>
              `| ${r.name} | ${r.indexes.join(', ')} | ${r.nReturned} | ${r.totalKeysExamined} | ${r.totalDocsExamined} |`,
          )
          .join('\n') +
        '\n',
    );
  }
});
const listing = fixtureId(1001);
const cases = [
  {
    name: 'Search: text',
    Model: Listing,
    path: '/listings?q=Berlin',
    matches: (q) => Boolean(q.getFilter().$text),
  },
  {
    name: 'Search: map bounds',
    Model: Listing,
    path: '/listings?bbox=13.2,52.4,13.6,52.7',
    matches: (q) => Boolean(q.getFilter().publicLocation),
  },
  {
    name: 'Availability: reserved nights',
    Model: ReservedNight,
    path: `/listings/${listing}/calendar?from=2028-07-01&to=2028-08-01`,
    matches: (q) => Boolean(q.getFilter().date),
  },
  {
    name: 'Availability: price overrides',
    Model: PriceOverride,
    path: `/listings/${listing}/calendar?from=2028-06-01&to=2028-08-01`,
    matches: (q) => Boolean(q.getFilter().date),
  },
  ...['guest', 'host'].map((role) => ({
    name: `Bookings: ${role}`,
    Model: Booking,
    role,
    path: `/bookings?role=${role}`,
    matches: (q) => Boolean(q.getOptions().sort?.checkIn),
  })),
  ...['all', 'guest', 'host'].map((role) => ({
    name: `Inbox: ${role}`,
    Model: Conversation,
    role: role === 'host' ? 'host' : 'guest',
    path: `/conversations?role=${role}`,
    matches: (q) => Boolean(q.getOptions().sort?.lastMessageAt),
  })),
  {
    name: 'Inbox: message cursor',
    Model: Message,
    path: () => `/conversations/${conversation._id}/messages`,
    matches: (q) => Boolean(q.getOptions().sort?._id),
  },
  {
    name: 'Wishlist: public share digest',
    Model: Wishlist,
    method: 'findOne',
    path: '/shared-wishlists?token=' + fixtureShare,
    matches: (q) => Boolean(q.getFilter().shareTokenHash),
  },
  {
    name: 'Job: open review reminders',
    Model: Booking,
    run: () => sendReviewReminders(app.locals),
    matches: (q) => Boolean(q.getFilter().reviewWindowClosesAt),
  },
  {
    name: 'Job: unsettled payments and refunds',
    Model: Booking,
    run: () => reconcilePayments(app.locals),
    matches: (q) => Boolean(q.getFilter()['payment.provider']),
  },
];
for (const item of cases)
  it(`performance regression: ${item.name} uses a real index`, async () => {
    const captured = [],
      method = item.method ?? 'find',
      original = item.Model[method];
    const spy = vi.spyOn(item.Model, method).mockImplementation(function (...args) {
      const query = original.apply(this, args);
      captured.push(query);
      return query;
    });
    try {
      if (item.run) await item.run();
      else
        await request(app)
          .get('/api' + (typeof item.path === 'function' ? item.path() : item.path))
          .set('Cookie', cookies[item.role ?? 'guest'])
          .expect(200);
    } finally {
      spy.mockRestore();
    }
    const query = captured.find(item.matches);
    expect(query, 'The actual service query must be captured').toBeDefined();
    expect(query.getOptions().hint).toBeUndefined();
    const explanation = await query.clone().explain('executionStats');
    const winningPlan = explanation.queryPlanner.winningPlan;
    const indexes = new Set(),
      stages = new Set();
    const visit = (node) => {
      if (!node || typeof node !== 'object') return;
      if (node.indexName) indexes.add(node.indexName);
      if (node.stage) stages.add(node.stage);
      Object.values(node).forEach(visit);
    };
    visit(winningPlan);
    expect([...stages]).not.toContain('COLLSCAN');
    expect(indexes.size).toBeGreaterThan(0);
    const { nReturned, totalKeysExamined, totalDocsExamined } = explanation.executionStats;
    expect(nReturned).toBeGreaterThan(0);
    reports.push({
      name: item.name,
      collection: item.Model.collection.name,
      filter: query.getFilter(),
      sort: query.getOptions().sort,
      indexes: [...indexes],
      stages: [...stages],
      nReturned,
      totalKeysExamined,
      totalDocsExamined,
      winningPlan,
    });
  });
