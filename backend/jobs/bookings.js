import { refreshSuperhosts } from '../services/superhostService.js';
import cron from 'node-cron';
import mongoose from 'mongoose';
import { reconcileBookings } from '../services/bookingLifecycleService.js';
import { reconcileLedger } from '../services/ledgerService.js';
import { reconcileReviewWindows } from '../services/reviewLifecycleService.js';
import { runScheduledMessages } from '../services/hostMessagingService.js';
export async function runBookingJobs(context) {
  await reconcileBookings({}, context);
  await reconcileLedger();
  await reconcileReviewWindows({}, context);
  await runScheduledMessages(context);
}
export function startBookingJobs(context) {
  const schedule = (expression, work) =>
    cron.schedule(
      expression,
      async () => {
        try {
          await work();
        } catch {
          context.logger.error({ code: 'BOOKING_JOB_FAILED' }, 'Booking lifecycle job failed');
        }
      },
      { noOverlap: true },
    );
  const expiry = schedule('* * * * *', () =>
    reconcileBookings(
      { status: mongoose.trusted({ $in: ['requested', 'pending_payment'] }) },
      context,
    ),
  );
  const completion = schedule('0 * * * *', () => runBookingJobs(context));
  const messages = schedule('* * * * *', () => runScheduledMessages(context));
  const superhosts = schedule('0 0 * * *', () => refreshSuperhosts(context));
  return () => {
    superhosts.destroy();
    expiry.destroy();
    completion.destroy();
    messages.destroy();
  };
}
