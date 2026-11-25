import mongoose from 'mongoose';
import { User } from '../models/User.js';
import { Booking } from '../models/Booking.js';
import { Review } from '../models/Review.js';
import { now } from '../utils/clock.js';
import { superhostMetrics } from '../utils/hostMetrics.js';
import { reconcileBookings } from './bookingLifecycleService.js';
import { reconcileReviewWindows } from './reviewLifecycleService.js';
export async function refreshSuperhosts(context = {}, { hostId, force = false } = {}) {
  const midnight = new Date(now().toISOString().slice(0, 10) + 'T00:00:00Z');
  const hosts = await User.find({
    roles: 'host',
    ...(hostId ? { _id: hostId } : {}),
    ...(!force
      ? {
          $or: [
            { 'hostStats.lastComputedAt': null },
            { 'hostStats.lastComputedAt': mongoose.trusted({ $lt: midnight }) },
          ],
        }
      : {}),
  })
    .select('_id')
    .lean();
  for (const host of hosts) {
    await reconcileBookings({ hostId: host._id }, context);
    await reconcileReviewWindows({ subjectUserId: host._id }, context);
    const [bookings, reviews] = await Promise.all([
      Booking.find({ hostId: host._id })
        .select(
          'status type hostId createdAt bookedTerms.scheduledCheckOutAt cancellation statusHistory requestExpiresAt',
        )
        .lean(),
      Review.find({ subjectUserId: host._id, direction: 'guest_to_listing' })
        .select('direction ratings.overall publishedAt hiddenAt')
        .lean(),
    ]);
    const stats = superhostMetrics(bookings, reviews, now());
    await User.updateOne({ _id: host._id }, { $set: { hostStats: stats } });
  }
}
