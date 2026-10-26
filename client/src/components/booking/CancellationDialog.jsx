import { useState } from 'react';
import { cancellationSchema } from '@ebd/shared';
import { useBookingRead, useBookingAction } from '../../hooks/useBookings.js';
import { Dialog } from '../ui/Dialog.jsx';
import { Button } from '../ui/Button.jsx';
import { Input } from '../ui/Input.jsx';
import { BookingView } from './BookingUi.jsx';
import { formatMoney, formatDate } from '../../lib/format.js';
export function CancellationDialog({ booking, onClose, onDone, admin = false }) {
  const path = `${admin ? '/admin' : ''}/bookings/${booking._id}/cancellation`;
  const query = useBookingRead(path),
    action = useBookingAction();
  const [reason, setReason] = useState(''),
    [changed, setChanged] = useState(null),
    [validation, setValidation] = useState('');
  const preview = changed ?? query.data;
  const submit = async (event) => {
    event.preventDefault();
    const parsed = cancellationSchema.safeParse({
      version: preview.version,
      reason,
    });
    if (!parsed.success) {
      setValidation(parsed.error.issues[0].message);
      return;
    }
    setValidation('');
    try {
      await action.mutateAsync({
        path,
        body: parsed.data,
      });
      onDone?.();
      onClose();
    } catch (error) {
      if (error.preview) setChanged(error.preview);
    }
  };
  return (
    <Dialog open onClose={() => !action.isPending && onClose()} title="Review your cancellation">
      <BookingView query={query}>
        {() => (
          <form onSubmit={submit} className="booking-form">
            {preview.actor === 'host' && (
              <p className="warning-box">
                Cancelling disrupts your guest’s plans. They receive a full refund, and this
                cancellation counts toward your hosting record.
              </p>
            )}
            <p>
              {booking.bookedTerms.title} · {formatDate(booking.checkIn)}–
              {formatDate(booking.checkOut)}
            </p>
            <dl className="refund-lines">
              {[
                ['accommodation', 'Accommodation refund'],
                ['cleaningFee', 'Cleaning fee refund'],
                ['guestServiceFee', 'Service fee refund'],
                ['taxes', 'Tax refund'],
                ['amount', 'Total refund'],
              ].map(([key, title]) => (
                <div key={key}>
                  <dt>{title}</dt>
                  <dd>{formatMoney(preview[key], preview.currency)}</dd>
                </div>
              ))}
            </dl>
            {preview.alreadyRefunded > 0 && (
              <p>Earlier refunds are already deducted from this preview.</p>
            )}
            {!preview.paid && <p>No payment was taken. Your held nights will be released.</p>}
            <Input
              label="Cancellation reason"
              required
              minLength={3}
              maxLength={1000}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              error={validation}
            />
            {action.error && <p role="alert">{action.error.message}</p>}
            <Button variant="danger" type="submit" disabled={action.isPending}>
              {action.isPending
                ? 'Cancelling…'
                : changed
                  ? 'Confirm updated refund and cancel'
                  : 'Confirm cancellation'}
            </Button>
          </form>
        )}
      </BookingView>
    </Dialog>
  );
}
