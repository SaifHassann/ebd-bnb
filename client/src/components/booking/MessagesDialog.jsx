import { formatDate } from '../../lib/format.js';
import { Inline } from '../layout/Layout.jsx';
import { useId, useState } from 'react';
import { messageSchema } from '@ebd/shared';
import { useAuth } from '../../context/AuthContext.jsx';
import { useBookingRead, useBookingAction } from '../../hooks/useBookings.js';
import { Dialog } from '../ui/Dialog.jsx';
import { Button } from '../ui/Button.jsx';
import { BookingView } from './BookingUi.jsx';
import { ReportButton } from './ReportDialog.jsx';
export function MessagesDialog({ booking, onClose, host = false }) {
  const { user } = useAuth(),
    id = useId(),
    [text, setText] = useState(''),
    [before, setBefore] = useState(''),
    [validation, setValidation] = useState('');
  const path = `/conversations/${booking.conversationId}/messages`;
  const query = useBookingRead(
      path,
      {
        before,
      },
      {
        refetchInterval: 5000,
      },
    ),
    action = useBookingAction();
  const submit = async (event) => {
    event.preventDefault();
    const parsed = messageSchema.safeParse({
      body: text,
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
      setText('');
      setBefore('');
    } catch {
      /* Keep the draft. */
    }
  };
  return (
    <Dialog open onClose={onClose} title={host ? 'Message guest' : 'Message host'}>
      <p>{booking.bookedTerms.title}</p>
      {booking.status !== 'confirmed' && (
        <p className="muted">
          Contact details are hidden until a booking is confirmed. You can plan your stay here.
        </p>
      )}
      <BookingView query={query} empty="Start the conversation below.">
        {(result) => (
          <>
            <Inline className="form-actions">
              {result.nextCursor && (
                <Button variant="secondary" onClick={() => setBefore(result.nextCursor)}>
                  Older messages
                </Button>
              )}
              {before && (
                <Button variant="secondary" onClick={() => setBefore('')}>
                  Latest messages
                </Button>
              )}
            </Inline>
            <ol className="reservation-messages">
              {result.data.map((m) => (
                <li
                  key={m._id}
                  className={
                    m.kind === 'system'
                      ? 'system-message'
                      : m.senderId === user._id
                        ? 'own-message'
                        : ''
                  }
                >
                  <small>
                    {m.kind === 'system'
                      ? 'Reservation update'
                      : m.senderId === user._id
                        ? 'You'
                        : host
                          ? booking.guest.firstName
                          : booking.host.firstName}{' '}
                    · {formatDate(m.createdAt, 'datetime')}
                  </small>
                  <p>{m.body}</p>
                  {m.kind === 'text' && m.senderId !== user._id && (
                    <ReportButton
                      title="Report message"
                      targetType="message"
                      targetId={m._id}
                      bookingId={booking._id}
                    />
                  )}
                </li>
              ))}
            </ol>
          </>
        )}
      </BookingView>
      {user.emailVerifiedAt ? (
        <form className="booking-form" onSubmit={submit}>
          <label htmlFor={id}>Your message</label>
          <textarea
            id={id}
            rows={3}
            value={text}
            onChange={(e) => setText(e.target.value)}
            required
            maxLength={2000}
          />
          {(validation || action.error) && <p role="alert">{validation || action.error.message}</p>}
          <Button type="submit" disabled={action.isPending}>
            {action.isPending ? 'Sending…' : 'Send message'}
          </Button>
        </form>
      ) : (
        <p>Verify your email to send a message.</p>
      )}
    </Dialog>
  );
}
