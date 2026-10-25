import { lazy, Suspense, useState } from 'react';
import { Link, useParams } from 'react-router';
import { useAuth } from '../../context/AuthContext.jsx';
import { useBookingRead, useBookingAction } from '../../hooks/useBookings.js';
import {
  BookingView,
  BookingFacts,
  PolicySummary,
  Deadline,
  statusLabel,
} from '../../components/booking/BookingUi.jsx';
import { CancellationDialog } from '../../components/booking/CancellationDialog.jsx';
import { MessagesDialog } from '../../components/booking/MessagesDialog.jsx';
import { ReportButton } from '../../components/booking/ReportDialog.jsx';
import { PriceBreakdown } from '../../components/listings/QuoteWidget.jsx';
import { Button } from '../../components/ui/Button.jsx';
const TripMap = lazy(() =>
  import('../../components/booking/TripMap.jsx').then((m) => ({ default: m.TripMap })),
);
export function TripContent({ booking, refetch }) {
  const { user } = useAuth(),
    action = useBookingAction(),
    [cancel, setCancel] = useState(false),
    [message, setMessage] = useState(false);
  const isGuest = booking.guestId === user._id;
  const isParticipant = [booking.guestId, booking.hostId].includes(user._id);
  return (
    <>
      <div className="trip-hero">
        <div>
          <span className={`status-badge status-${booking.status}`}>
            {statusLabel(booking.status)}
          </span>
          <h1>{booking.bookedTerms.title}</h1>
          <p>
            {booking.bookedTerms.address.city}, {booking.bookedTerms.address.country} ·{' '}
            {booking.code}
          </p>
        </div>
        {booking.bookedTerms.photos[0] && (
          <img src={booking.bookedTerms.photos[0]} alt={booking.bookedTerms.title} />
        )}
      </div>
      <div className="checkout-grid">
        <div className="booking-stack">
          <section className="booking-panel">
            <h2>Your stay</h2>
            <BookingFacts booking={booking} />
            {['requested', 'pending_payment'].includes(booking.status) && (
              <Deadline
                at={
                  booking.status === 'requested' ? booking.requestExpiresAt : booking.holdExpiresAt
                }
                onExpire={refetch}
              />
            )}
            {booking.status === 'pending_payment' && isGuest && (
              <Link
                className="button button-primary"
                to={`/book/${booking.listingId}?reservation=${booking._id}`}
              >
                Complete payment
              </Link>
            )}
            {booking.status === 'requested' && isGuest && user.emailVerifiedAt && (
              <Button
                variant="secondary"
                disabled={action.isPending}
                onClick={() => action.mutate({ path: `/bookings/${booking._id}/withdrawal` })}
              >
                Withdraw request
              </Button>
            )}
            {booking.listingUnavailable && (
              <p className="warning-box">
                This listing is currently unavailable for new reservations. Your existing
                reservation is shown here; contact support if you need help.
              </p>
            )}
            {action.error && <p role="alert">{action.error.message}</p>}
          </section>
          {booking.guidebook && (
            <section className="booking-panel guidebook">
              <p className="eyebrow">READY FOR YOUR ARRIVAL</p>
              <h2>Check-in & guidebook</h2>
              <p>
                {[
                  booking.bookedTerms.address.line1,
                  booking.bookedTerms.address.city,
                  booking.bookedTerms.address.postalCode,
                ]
                  .filter(Boolean)
                  .join(', ')}
              </p>
              <p>
                {booking.checkInInstructions ||
                  'Your host has not added arrival instructions yet. Ask in the reservation conversation.'}
              </p>
              {booking.bookedTerms.location && (
                <Suspense fallback={<p role="status">Loading your map…</p>}>
                  <TripMap location={booking.bookedTerms.location} />
                </Suspense>
              )}
              <h3>Wi-Fi</h3>
              <p>
                {booking.guidebook.wifiName || 'Ask your host for Wi-Fi details.'}
                {booking.guidebook.wifiPassword && (
                  <>
                    <br />
                    Password: <strong>{booking.guidebook.wifiPassword}</strong>
                  </>
                )}
              </p>
              <h3>House manual</h3>
              <p>{booking.guidebook.houseManual || 'No house manual added yet.'}</p>
              <h3>Local recommendations</h3>
              <p>
                {booking.guidebook.recommendations ||
                  'Ask your host for their favourite local spots.'}
              </p>
            </section>
          )}
          <section className="booking-panel">
            <h2>Your host</h2>
            <p>
              <strong>
                {booking.host?.firstName} {booking.host?.lastName}
              </strong>{' '}
              · {booking.host?.emailVerifiedAt ? 'Email verified' : 'Email not verified'}
            </p>
            {booking.host?.bio && <p>{booking.host.bio}</p>}
            <div className="form-actions">
              {booking.conversationId && [booking.guestId, booking.hostId].includes(user._id) && (
                <Button variant="secondary" onClick={() => setMessage(true)}>
                  Message host
                </Button>
              )}
              {isGuest && (
                <ReportButton
                  targetType="user"
                  targetId={booking.hostId}
                  bookingId={booking._id}
                  title="Report host"
                />
              )}
            </div>
          </section>
          <section className="booking-panel">
            <h2>Reservation timeline</h2>
            <ol className="booking-timeline">
              {booking.statusHistory.map((h, index) => (
                <li key={index}>
                  <strong>{statusLabel(h.status)}</strong>
                  <time dateTime={h.at}>{new Date(h.at).toLocaleString()}</time>
                  {h.reason && <p>{h.reason.replaceAll('_', ' ')}</p>}
                </li>
              ))}
            </ol>
          </section>
        </div>
        <aside className="booking-stack">
          <section className="booking-panel">
            <h2>Price details</h2>
            <PriceBreakdown quote={booking.priceSnapshot} />
            {booking.payment?.paidAt && (
              <Link className="text-link" to={`/trips/${booking._id}/receipt`}>
                View receipt →
              </Link>
            )}
          </section>
          <section className="booking-panel">
            <h2>Changes & support</h2>
            <PolicySummary policy={booking.policySnapshot} />
            {booking.canCancel && isGuest && (
              <Button variant="secondary" onClick={() => setCancel(true)}>
                Cancel reservation
              </Button>
            )}
            {booking.contactSupport && isGuest && (
              <p>Check-in has started. Contact support for help with this reservation.</p>
            )}
            {isParticipant && (
              <ReportButton
                targetType="listing"
                targetId={booking.listingId}
                bookingId={booking._id}
              />
            )}
            {booking.cancellation && <p>Cancelled: {booking.cancellation.reason}</p>}
          </section>
        </aside>
      </div>
      {cancel && (
        <CancellationDialog booking={booking} onClose={() => setCancel(false)} onDone={refetch} />
      )}
      {message && <MessagesDialog booking={booking} onClose={() => setMessage(false)} />}
    </>
  );
}
export function TripPage() {
  const { id } = useParams(),
    query = useBookingRead(
      `/bookings/${id}`,
      {},
      {
        refetchInterval: (query) =>
          ['requested', 'pending_payment'].includes(query.state.data?.status) ? 5000 : false,
      },
    );
  return (
    <section className="content-page booking-page">
      <Link className="text-link" to="/trips">
        ← Your trips
      </Link>
      <BookingView query={query}>
        {(booking) => <TripContent booking={booking} refetch={query.refetch} />}
      </BookingView>
    </section>
  );
}
