import { createHmac, randomUUID } from 'node:crypto';
import mongoose from 'mongoose';
import { ListingView, ListingStatsDaily } from '../models/ListingView.js';
import { now } from '../utils/clock.js';
export async function countListingView(id, cookie, secret) {
  const visitor =
    typeof cookie === 'string' && /^[a-f0-9-]{36}$/.test(cookie) ? cookie : randomUUID();
  const visitorHash = createHmac('sha256', secret).update(visitor).digest('hex');
  const instant = now();
  const date = instant.toISOString().slice(0, 10);
  try {
    await mongoose.connection.transaction(async (session) => {
      const result = await ListingView.updateOne(
        { listingId: id, date, visitorHash },
        { $setOnInsert: { expiresAt: new Date(instant.getTime() + 3 * 86400000) } },
        { upsert: true, session },
      );
      if (result.upsertedCount)
        await ListingStatsDaily.updateOne(
          { listingId: id, date },
          { $inc: { views: 1 } },
          { upsert: true, session },
        );
    });
  } catch (error) {
    if (error.code !== 11000) throw error;
  }
  return visitor;
}
