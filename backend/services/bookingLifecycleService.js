import mongoose from 'mongoose';
import { Booking } from '../models/Booking.js';
import { ReservedNight } from '../models/ReservedNight.js';
import { now } from '../utils/clock.js';
import { releaseNights } from './reservationService.js';
import { transitionBooking } from './bookingTransitionService.js';
import { bookingTransaction } from './bookingEventService.js';
import { reconcileLedger } from './ledgerService.js';
const trusted = mongoose.trusted;
export async function reconcileBooking(id, context) {
  return bookingTransaction(async (session) => {
    const booking = await Booking.findById(id).session(session).lean();
    if (!booking) return { value: null };
    await reconcileLedger({ bookingId: id }, session);
    const deadline =
      booking.status === 'requested' ? booking.requestExpiresAt : booking.holdExpiresAt;
    let result;
    if (['requested', 'pending_payment'].includes(booking.status) && deadline <= now()) {
      result = await transitionBooking(booking, 'expired', session, {
        reason: booking.status === 'requested' ? 'REQUEST_EXPIRED' : 'HOLD_EXPIRED',
      });
      await releaseNights(id, session, now());
    } else if (booking.status === 'confirmed' && booking.bookedTerms.scheduledCheckOutAt <= now()) {
      result = await transitionBooking(booking, 'completed', session, {
        fields: {
          reviewWindowClosesAt: new Date(
            booking.bookedTerms.scheduledCheckOutAt.getTime() + 14 * 86400000,
          ),
        },
      });
    }
    return { value: result?.booking ?? booking, events: result ? [result.event] : [] };
  }, context);
}
export async function reconcileBookings(filter = {}, context, reclaimOrphans = false) {
  const rows = await Booking.find({
    ...filter,
    $or: [
      { status: 'requested', requestExpiresAt: trusted({ $lte: now() }) },
      { status: 'pending_payment', holdExpiresAt: trusted({ $lte: now() }) },
      { status: 'confirmed', 'bookedTerms.scheduledCheckOutAt': trusted({ $lte: now() }) },
    ],
  })
    .select('_id')
    .lean();
  for (const row of rows) await reconcileBooking(row._id, context);
  if (!reclaimOrphans) return;
  const expiredHolds = await ReservedNight.find({
    kind: 'hold',
    expiresAt: trusted({ $lte: now() }),
    ...(filter.listingId ? { listingId: filter.listingId } : {}),
  })
    .select('_id bookingId')
    .lean();
  for (const hold of expiredHolds) {
    // Reconcile a real owner first; only an orphan can be removed outside its transition.
    const owner = hold.bookingId ? await reconcileBooking(hold.bookingId, context) : null;
    if (!owner)
      await ReservedNight.deleteOne({
        _id: hold._id,
        kind: 'hold',
        expiresAt: trusted({ $lte: now() }),
      });
  }
}
