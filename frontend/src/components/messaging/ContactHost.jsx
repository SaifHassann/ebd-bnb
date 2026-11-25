import { useId, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { conversationInputSchema } from '@ebd/shared';
import { useAuth } from '../../context/AuthContext.jsx';
import { useMessagingAction } from '../../hooks/useMessaging.js';
import { Button } from '../ui/Button.jsx';
import { Dialog } from '../ui/Dialog.jsx';
export function ContactHost({ listing }) {
  const { user } = useAuth(),
    navigate = useNavigate(),
    action = useMessagingAction(),
    id = useId();
  const [open, setOpen] = useState(false),
    [message, setMessage] = useState(''),
    [error, setError] = useState('');
  if (user?._id === listing.hostId) return null;
  if (!user)
    return (
      <Link
        className="button button-secondary"
        to={`/login?redirect=${encodeURIComponent('/rooms/' + listing._id)}`}
      >
        Contact host
      </Link>
    );
  if (!user.emailVerifiedAt)
    return (
      <Link className="button button-secondary" to="/verify-required">
        Verify email to contact host
      </Link>
    );
  async function submit(event) {
    event.preventDefault();
    const parsed = conversationInputSchema.safeParse({ listingId: listing._id, message });
    if (!parsed.success) {
      setError(parsed.error.issues[0].message);
      return;
    }
    setError('');
    try {
      const result = await action.mutateAsync({ path: '/conversations', body: parsed.data });
      navigate('/inbox/' + result._id);
    } catch {
      /* Keep the inquiry for retry. */
    }
  }
  return (
    <>
      <Button variant="secondary" onClick={() => setOpen(true)}>
        Contact host
      </Button>
      <Dialog
        open={open}
        title={`Contact ${listing.host.firstName}`}
        onClose={() => setOpen(false)}
      >
        <p>Ask about {listing.title}. Contact details are hidden until a booking is confirmed.</p>
        <form className="booking-form" onSubmit={submit}>
          <label htmlFor={id}>Your message</label>
          <textarea
            id={id}
            rows={4}
            maxLength={2000}
            required
            value={message}
            onChange={(e) => setMessage(e.target.value)}
          />
          {(error || action.error) && <p role="alert">{error || action.error.message}</p>}
          <Button type="submit" disabled={action.isPending}>
            Send inquiry
          </Button>
        </form>
      </Dialog>
    </>
  );
}
