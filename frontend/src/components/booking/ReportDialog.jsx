import { Select } from '../ui/Select.jsx';
import { useId, useState } from 'react';
import { REPORT_REASONS, reportSchema } from '@ebd/shared';
import { useBookingAction } from '../../hooks/useBookings.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { Dialog } from '../ui/Dialog.jsx';
import { Button } from '../ui/Button.jsx';
import { label } from '../../lib/search.js';
export function ReportButton({ targetType, targetId, bookingId, title = 'Contact support' }) {
  const { user } = useAuth(),
    [open, setOpen] = useState(false);
  if (!user?.emailVerifiedAt) return null;
  return (
    <>
      <Button variant="secondary" onClick={() => setOpen(true)}>
        {title}
      </Button>
      {open && (
        <ReportDialog
          context={{
            targetType,
            targetId,
            bookingId,
          }}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}
export function ReportDialog({ context, onClose }) {
  const id = useId(),
    [reason, setReason] = useState('other'),
    [details, setDetails] = useState(''),
    [validation, setValidation] = useState('');
  const action = useBookingAction();
  const submit = async (event) => {
    event.preventDefault();
    const parsed = reportSchema.safeParse({
      ...context,
      reason,
      details,
    });
    if (!parsed.success) {
      setValidation(parsed.error.issues[0].message);
      return;
    }
    setValidation('');
    try {
      await action.mutateAsync({
        path: '/reports',
        body: parsed.data,
      });
    } catch {
      /* Preserve the report for retry. */
    }
  };
  return (
    <Dialog open onClose={() => !action.isPending && onClose()} title="Contact support">
      {action.isSuccess ? (
        <>
          <p role="status">Your report was submitted. Reference: {action.data._id}</p>
          <Button onClick={onClose}>Done</Button>
        </>
      ) : (
        <form className="booking-form" onSubmit={submit}>
          <p>Tell us what happened. Your report is shared with the support team.</p>
          <label htmlFor={`${id}-reason`}>Reason</label>
          <Select id={`${id}-reason`} value={reason} onChange={(e) => setReason(e.target.value)}>
            {REPORT_REASONS.map((r) => (
              <option key={r} value={r}>
                {label(r)}
              </option>
            ))}
          </Select>
          <label htmlFor={`${id}-details`}>Details</label>
          <textarea
            id={`${id}-details`}
            required
            minLength={10}
            maxLength={2000}
            rows={5}
            value={details}
            onChange={(e) => setDetails(e.target.value)}
          />
          {(validation || action.error) && <p role="alert">{validation || action.error.message}</p>}
          <Button type="submit" disabled={action.isPending}>
            {action.isPending ? 'Submitting…' : 'Submit report'}
          </Button>
        </form>
      )}
    </Dialog>
  );
}
