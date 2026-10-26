import { useState } from 'react';
import { Link } from 'react-router';
import { useMessagingRead, useMessagingAction } from '../../hooks/useMessaging.js';
import { formatDate } from '../../lib/format.js';
import { Dialog } from '../ui/Dialog.jsx';
import { Button } from '../ui/Button.jsx';
import { Input } from '../ui/Input.jsx';
import { Select } from '../ui/Select.jsx';
import { MessagingView } from './MessagingView.jsx';
import { Pager } from '../admin/AdminTools.jsx';
export function ScheduleDialog({ booking, onClose }) {
  const [quickReplyId, setReply] = useState(''),
    [daysBefore, setDays] = useState(1),
    [preview, setPreview] = useState(null),
    [done, setDone] = useState(false),
    [page, setPage] = useState(1);
  const query = useMessagingRead('/hosting/quick-replies', { page }),
    action = useMessagingAction();
  const input = { bookingId: booking._id, quickReplyId, daysBefore: Number(daysBefore) };
  async function submit(event) {
    event.preventDefault();
    try {
      setPreview(
        await action.mutateAsync({ path: '/hosting/scheduled-messages/preview', body: input }),
      );
    } catch {
      /* Show the API error. */
    }
  }
  return (
    <Dialog open title="Schedule a message" onClose={onClose}>
      <p>
        {booking.bookedTerms.title} · {booking.code}
      </p>
      {done ? (
        <>
          <p role="status">Message scheduled. You can cancel it before it sends.</p>
          <Link className="button button-secondary" to="/hosting/scheduled-messages">
            View scheduled messages
          </Link>
        </>
      ) : (
        <>
          <p>
            Send at the listing’s check-in time, {booking.bookedTerms.checkInFrom} in{' '}
            {booking.bookedTerms.timezone}, the selected number of calendar days before arrival.
          </p>
          <MessagingView query={query} empty="Create a quick reply before scheduling a message.">
            {(result) => (
              <form className="booking-form" onSubmit={submit}>
                <label htmlFor="schedule-reply">Quick reply</label>
                <Select
                  id="schedule-reply"
                  value={quickReplyId}
                  required
                  onChange={(e) => {
                    setReply(e.target.value);
                    setPreview(null);
                  }}
                >
                  <option value="">Choose a saved reply</option>
                  {result.data.map((r) => (
                    <option key={r._id} value={r._id}>
                      {r.name}
                    </option>
                  ))}
                </Select>
                <Pager
                  result={result}
                  onPage={(p) => {
                    setPage(p);
                    setReply('');
                    setPreview(null);
                  }}
                />
                <Input
                  label="Days before arrival"
                  type="number"
                  min="0"
                  max="30"
                  required
                  value={daysBefore}
                  onChange={(e) => {
                    setDays(e.target.value);
                    setPreview(null);
                  }}
                />
                <Button type="submit" variant="secondary" disabled={action.isPending}>
                  Preview scheduled message
                </Button>
              </form>
            )}
          </MessagingView>
          {preview && (
            <div className="message-preview">
              <h3>Review before scheduling</h3>
              <p>{preview.body}</p>
              <p>
                <strong>Sends {formatDate(preview.scheduledFor, 'datetime')}</strong>
              </p>
              <p className="muted">
                This text is saved with the schedule. It sends only while the reservation remains
                confirmed and both participants are eligible.
              </p>
              <Button
                disabled={action.isPending}
                onClick={async () => {
                  try {
                    await action.mutateAsync({
                      path: '/hosting/scheduled-messages',
                      body: { ...input, previewVersion: preview.previewVersion },
                    });
                    setDone(true);
                  } catch {
                    /* Retain the preview. */
                  }
                }}
              >
                Confirm schedule
              </Button>
            </div>
          )}
          {action.error && <p role="alert">{action.error.message}</p>}
          <Link className="text-link" to="/hosting/quick-replies">
            Manage quick replies
          </Link>
        </>
      )}
    </Dialog>
  );
}
