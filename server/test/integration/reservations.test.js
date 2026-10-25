import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { beforeAll, afterAll, beforeEach, it, expect, vi } from 'vitest';
import { ReservedNight } from '../../src/models/ReservedNight.js';
import {
  reserveNights,
  confirmNights,
  releaseNights,
} from '../../src/services/reservationService.js';
let memory;
const listingId = new mongoose.Types.ObjectId(),
  bookingId = new mongoose.Types.ObjectId();
const stay = {
  listingId,
  bookingId,
  checkIn: '2028-06-10',
  checkOut: '2028-06-13',
  expiresAt: new Date('2028-06-01T12:15:00Z'),
};
beforeAll(async () => {
  memory = await MongoMemoryServer.create();
  await mongoose.connect(memory.getUri());
  await ReservedNight.createIndexes();
});
beforeEach(async () => {
  vi.restoreAllMocks();
  await ReservedNight.deleteMany({});
});
afterAll(async () => {
  await mongoose.disconnect();
  await memory?.stop();
});
it('standalone unique index has one winner in five runs of ten overlapping acquisitions', async () => {
  for (let run = 0; run < 5; run++) {
    await ReservedNight.deleteMany({});
    const results = await Promise.allSettled(
      Array.from({ length: 10 }, () =>
        reserveNights({ ...stay, bookingId: new mongoose.Types.ObjectId() }),
      ),
    );
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    const losers = results.filter((r) => r.status === 'rejected');
    expect(losers).toHaveLength(9);
    for (const { reason } of losers)
      expect(reason).toMatchObject({ status: 409, code: 'DATES_UNAVAILABLE' });
    expect(await ReservedNight.countDocuments()).toBe(3);
    expect(await ReservedNight.distinct('attemptId')).toHaveLength(1);
  }
});
it('cleans only the failed ordered prefix, even when attempts share a booking ID', async () => {
  const original = await reserveNights({ ...stay, checkIn: '2028-06-12', checkOut: '2028-06-14' });
  await expect(reserveNights(stay)).rejects.toMatchObject({ code: 'DATES_UNAVAILABLE' });
  const rows = await ReservedNight.find().sort({ date: 1 }).lean();
  expect(rows.map((r) => r.date)).toEqual(['2028-06-12', '2028-06-13']);
  expect(rows.every((r) => r.attemptId === original)).toBe(true);
  await reserveNights({ ...stay, checkOut: '2028-06-12' });
  expect(await ReservedNight.countDocuments()).toBe(4);
});
it('confirmation removes expiry and expiry-conditional cleanup cannot remove confirmed inventory', async () => {
  await reserveNights(stay);
  await releaseNights(bookingId, null, new Date('2028-06-01T12:14:00Z'));
  expect(await ReservedNight.countDocuments()).toBe(3);
  await confirmNights(bookingId);
  await releaseNights(bookingId, null, new Date('2028-06-01T13:00:00Z'));
  const rows = await ReservedNight.find().lean();
  expect(rows).toHaveLength(3);
  expect(rows.every((r) => r.kind === 'booking' && !r.expiresAt)).toBe(true);
  await releaseNights(bookingId);
  expect(await ReservedNight.countDocuments()).toBe(0);
});
it('propagates storage failures and rolls back the owning attempt', async () => {
  vi.spyOn(ReservedNight, 'insertMany').mockRejectedValueOnce(new Error('storage unavailable'));
  await expect(reserveNights(stay)).rejects.toThrow('storage unavailable');
  expect(await ReservedNight.countDocuments()).toBe(0);
});
