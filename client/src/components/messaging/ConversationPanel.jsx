import { useState } from 'react';
import { Link } from 'react-router';
import { useAuth } from '../../context/AuthContext.jsx';
import { useBookingAction } from '../../hooks/useBookings.js';
import { formatDate } from '../../lib/format.js';
import { Card } from '../ui/Card.jsx';
import { Badge } from '../ui/Badge.jsx';
import { Avatar } from '../ui/Avatar.jsx';
import { Button } from '../ui/Button.jsx';
import { Stack, Inline } from '../layout/Layout.jsx';
import { BookingFacts, statusLabel } from '../booking/BookingUi.jsx';
import { CancellationDialog } from '../booking/CancellationDialog.jsx';
import { ScheduleDialog } from './ScheduleDialog.jsx';
export function ConversationPanel({ conversation }) {
  const { booking, viewerRole, guest, listing, listingId } = conversation;
  const { user } = useAuth();
  const host = viewerRole === 'host';
  const [cancel, setCancel] = useState(false),
    [schedule, setSchedule] = useState(false);
  const action = useBookingAction();
  return (
    <Card as="aside" className="conversation-panel">
      <Stack>
        <h2>{host ? 'Your guest & reservation' : 'Your stay'}</h2>
        {host && (
          <>
            <Inline>
              <Avatar user={guest} />
              <div>
                <h3>
                  {guest?.firstName} {guest?.lastName}
                </h3>
                <p className="muted">
                  {guest?.emailVerifiedAt ? 'Email verified' : 'Email not verified'}
                </p>
              </div>
            </Inline>
            <p>{guest?.bio || 'This guest has not added a bio yet.'}</p>
            <Link className="text-link" to={`/users/${guest?._id}`}>
              View guest profile & reviews
            </Link>
          </>
        )}
        {listing.photo && (
          <img className="conversation-stay-photo" src={listing.photo} alt={listing.title} />
        )}
        <h3>{listing.title}</h3>
        {booking ? (
          <>
            <Badge>{statusLabel(booking.status)}</Badge>
            <p className="muted">{booking.code}</p>
            <BookingFacts booking={booking} />
            <Link
              className="button button-secondary"
              to={host ? `/hosting/reservations?booking=${booking._id}` : `/trips/${booking._id}`}
            >
              {host && booking.status === 'requested'
                ? 'Review request & decide'
                : host
                  ? 'Manage reservation'
                  : 'View trip details'}
            </Link>
            {host && booking.status === 'requested' && (
              <p className="muted">
                Review the guest’s introduction and previous reviews before accepting or declining.
                Request expires {formatDate(booking.requestExpiresAt, 'datetime')}.
              </p>
            )}
            {booking.canCancel && user.emailVerifiedAt && (
              <Button variant="secondary" onClick={() => setCancel(true)}>
                Cancel reservation
              </Button>
            )}
            {host && user.roles.includes('host') && booking.status === 'confirmed' && (
              <Button variant="secondary" onClick={() => setSchedule(true)}>
                Schedule a message
              </Button>
            )}
          </>
        ) : (
          <>
            <Badge>Inquiry</Badge>
            <p>No reservation yet. Discuss dates and details here.</p>
            {listing.available && (
              <Link className="button button-secondary" to={`/rooms/${listingId}`}>
                View listing
              </Link>
            )}
          </>
        )}
        {host && user.roles.includes('host') && (
          <Link className="text-link" to="/hosting/scheduled-messages">
            Upcoming scheduled messages
          </Link>
        )}
        {cancel && (
          <CancellationDialog
            booking={booking}
            onClose={() => setCancel(false)}
            onDone={() => {
              setCancel(false);
              action.reset();
            }}
          />
        )}
        {schedule && <ScheduleDialog booking={booking} onClose={() => setSchedule(false)} />}
      </Stack>
    </Card>
  );
}
