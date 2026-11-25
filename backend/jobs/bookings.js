import { refreshSuperhosts } from '../services/superhostService.js';
import { reconcilePayments } from '../services/paymentReconciliationService.js';
import cron from 'node-cron';
import mongoose from 'mongoose';
import { reconcileBookings } from '../services/bookingLifecycleService.js';
import { reconcileLedger } from '../services/ledgerService.js';
import { reconcileReviewWindows, sendReviewReminders } from '../services/reviewLifecycleService.js';
import { runScheduledMessages } from '../services/hostMessagingService.js';
export async function runBookingJobs(context) {
  await reconcileBookings({}, context);
  await reconcilePayments(context);
  await reconcileLedger();
  await reconcileReviewWindows({}, context);
  await sendReviewReminders(context);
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
  // A sleeping free-tier service can miss the hour. Milestone claims also protect concurrent starts.
  const catchUp = sendReviewReminders(context).catch(() =>
    context.logger.error(
      { code: 'REVIEW_CATCHUP_FAILED' },
      'Review reminders will retry at the next hour',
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
    return catchUp;
  };
}
