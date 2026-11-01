import { readdirSync } from 'node:fs';
import * as schemas from '@ebd/shared';

export const securityRoutes = [];
for (const name of readdirSync(new URL('../src/routes/', import.meta.url))) {
  if (!name.endsWith('Routes.js')) continue;
  const module = await import(
    /* @vite-ignore */ new URL(`../src/routes/${name}`, import.meta.url).href
  );
  for (const [key, value] of Object.entries(module))
    if (key.endsWith('Routes') && Array.isArray(value)) securityRoutes.push(...value);
}
export const securityId = '000000000000000000000001';
export const routePath = (route) =>
  route.path.replace(/:paymentId/g, `sim_${securityId}`).replace(/:[A-Za-z]+/g, securityId);
const id = securityId;
const hash = 'a'.repeat(64);
export const validBodies = new Map(
  Object.entries({
    emptyBodySchema: {},
    emptyQuerySchema: {},
    registerSchema: {
      firstName: 'Safe',
      lastName: 'Guest',
      email: 'safe@example.test',
      password: 'Compass!Stay602',
    },
    loginSchema: { email: 'guest@ebdbnb.test', password: 'Nile!Stay602' },
    emailRequestSchema: { email: 'safe@example.test' },
    tokenConfirmationSchema: { token: hash },
    resetConfirmationSchema: { token: hash, password: 'Compass!Stay602' },
    modeSchema: { mode: 'traveling' },
    googleCredentialSchema: { credential: 'signed-test-credential' },
    challengeSchema: { challengeToken: 'challenge', code: '123456' },
    reauthenticationSchema: { password: 'Nile!Stay602' },
    changePasswordSchema: { currentPassword: 'Nile!Stay602', password: 'Compass!Stay602' },
    totpCodeSchema: { code: '123456' },
    disableTwoFactorSchema: { password: 'Nile!Stay602' },
    draftListingSchema: { title: 'A private draft' },
    photoOrderSchema: { photos: [{ id, caption: 'Courtyard' }] },
    calendarEditSchema: { start: '2028-07-01', end: '2028-07-03', action: 'block' },
    listingReviewSchema: { decision: 'approve', reason: 'Reviewed the complete listing' },
    userStatusSchema: { status: 'active', reason: 'Reviewed the account' },
    listingStatusSchema: { suspended: true, reason: 'Reviewed the listing' },
    reasonBodySchema: { reason: 'Reviewed the request' },
    noteSchema: { text: 'Support note' },
    settingsSchema: {
      reason: 'Reviewed the settings',
      fees: { guestBps: 1200, hostBps: 300, taxBps: 0 },
      announcement: { enabled: false, text: '' },
    },
    goodwillRefundSchema: { amount: 100, expectedRevision: 0, reason: 'Support adjustment' },
    reportDecisionSchema: { status: 'resolved', reason: 'Support resolution' },
    reportModerationSchema: { action: 'apply', reason: 'Support moderation' },
    bookingInputSchema: { listingId: id, checkIn: '2028-07-01', checkOut: '2028-07-03', adults: 1 },
    decisionSchema: { decision: 'accept' },
    cancellationSchema: { version: hash, reason: 'Travel plans changed' },
    testCardSchema: { cardNumber: '4242424242424242' },
    conversationInputSchema: { listingId: id, message: 'Hello, is this stay suitable?' },
    messageSchema: { body: 'Hello, is this stay suitable?' },
    notificationReadSchema: { ids: [id] },
    notificationPreferencesSchema: { booking: true, messages: true, reviews: true },
    guidebookSchema: { houseManual: 'Please close the gate.' },
    reportSchema: {
      targetType: 'listing',
      targetId: id,
      reason: 'other',
      details: 'Please review this listing.',
    },
    quickReplySchema: { name: 'Welcome', body: 'Welcome {guestFirstName}.' },
    quickReplyPreviewSchema: { conversationId: id },
    scheduledMessageSchema: { bookingId: id, quickReplyId: id, daysBefore: 1 },
    scheduledMessageCreateSchema: {
      bookingId: id,
      quickReplyId: id,
      daysBefore: 1,
      previewVersion: hash,
    },
    reviewSchema: { ratings: { overall: 5 }, comment: 'A thoughtful and considerate guest.' },
    reviewResponseSchema: { text: 'Thank you for visiting.' },
    wishlistSchema: { name: 'Next trip' },
    profileUpdateSchema: { bio: 'I enjoy visiting new places.' },
    payoutPreferencesSchema: { method: 'demo_wallet', schedule: 'weekly' },
  }).map(([name, body]) => [schemas[name], { name, body }]),
);

export const protectedFields = {
  roles: ['admin'],
  status: 'listed',
  hostId: id,
  ratingSummary: { avg: 5, count: 999999 },
  amount: 1,
  total: 1,
  priceSnapshot: { total: 1, hostPayout: 999999 },
  ledger: [{ amount: 999999 }],
};
// These are deliberate, role-gated commands, not arbitrary model updates.
export const privilegedInputs = new Set([
  'patch /admin/users/:id status',
  'patch /admin/reports/:id status',
  'post /admin/bookings/:id/refunds amount',
]);
