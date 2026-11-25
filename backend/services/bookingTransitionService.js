import { User } from '../models/User.js';
import { Booking } from '../models/Booking.js';
import { assertTransition } from './bookingStateMachine.js';
import { persistBookingEvent } from './bookingEventService.js';
import { AppError } from '../utils/AppError.js';
import { now } from '../utils/clock.js';
export async function transitionBooking(
  booking,
  status,
  session,
  { by, reason, fields = {}, message, ...evidence } = {},
) {
  assertTransition(booking.status, status, evidence);
  const updated = await Booking.findOneAndUpdate(
    { _id: booking._id, status: booking.status, revision: booking.revision ?? 0 },
    {
      $set: { ...fields, status },
      $inc: { revision: 1 },
      $push: { statusHistory: { status, at: now(), by, reason } },
    },
    { returnDocument: 'after', session, runValidators: true },
  ).lean();
  if (!updated)
    throw new AppError(409, 'ILLEGAL_TRANSITION', 'This booking changed. Refresh and try again');
  await User.updateOne(
    { _id: booking.hostId },
    { $unset: { 'hostStats.lastComputedAt': 1 } },
    { session },
  );
  return {
    booking: updated,
    event: await persistBookingEvent(updated, session, { message, senderId: by }),
  };
}
