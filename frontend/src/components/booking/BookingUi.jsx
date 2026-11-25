import { Card } from '../ui/Card.jsx';
import { Badge } from '../ui/Badge.jsx';
import { useEffect, useState } from 'react';
import { Link, Navigate } from 'react-router';
import { Skeleton } from '../ui/Skeleton.jsx';
import { ErrorState } from '../ui/ErrorState.jsx';
import { EmptyState } from '../ui/EmptyState.jsx';
import { formatMoney, formatDate, formatCount } from '../../lib/format.js';
import { label } from '../../lib/search.js';
export function BookingView({ query, children, empty = 'No reservations in this tab yet.' }) {
  if (query.isPending)
    return (
      <div aria-busy="true">
        <p role="status">Loading your reservation…</p>
        <Skeleton className="boot-skeleton" />
      </div>
    );
  if (query.error?.status === 403) return <Navigate to="/access-denied" replace />;
  if (query.isError) return <ErrorState message={query.error.message} onRetry={query.refetch} />;
  if (query.data.data?.length === 0) return <EmptyState title="Nothing here yet" message={empty} />;
  return children(query.data);
}
export const statusLabel = (status) =>
  ({
    pending_payment: 'Payment due',
    requested: 'Awaiting host',
    cancelled_by_guest: 'Cancelled by guest',
    cancelled_by_host: 'Cancelled by host',
  })[status] ?? label(status);
export function Deadline({ at, onExpire }) {
  const [tick, setTick] = useState(() => Date.now());
  const remaining = Math.max(0, Math.ceil((new Date(at).getTime() - tick) / 1000));
  useEffect(() => {
    const timer = setInterval(() => setTick(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  useEffect(() => {
    if (remaining === 0) onExpire?.();
  }, [remaining, onExpire]);
  return (
    <p className="deadline">
      <strong>
        {remaining
          ? `${Math.floor(remaining / 3600)}h ${Math.floor((remaining % 3600) / 60)}m ${remaining % 60}s remaining`
          : 'Time expired · refreshing status'}
      </strong>
      <br />
      <small>Deadline: {formatDate(at, 'datetime')}</small>
    </p>
  );
}
export function BookingCard({ booking, host = false }) {
  return (
    <Card className="trip-card" as="article" padding={false}>
      {booking.bookedTerms.photos[0] && (
        <img src={booking.bookedTerms.photos[0]} alt={booking.bookedTerms.title} />
      )}
      <div>
        <Badge className={`status-badge status-${booking.status}`}>
          {statusLabel(booking.status)}
        </Badge>
        <h2>
          <Link
            to={host ? `/hosting/reservations?booking=${booking._id}` : `/trips/${booking._id}`}
          >
            {booking.bookedTerms.title}
          </Link>
        </h2>
        <p>
          {formatDate(booking.checkIn)} → {formatDate(booking.checkOut)} ·{' '}
          {formatCount(booking.nights, 'night')}
        </p>
        <p>
          {formatCount(booking.guests.adults + booking.guests.children, 'guest')} ·{' '}
          {booking.bookedTerms.address.city}
        </p>
        <p>
          <strong>
            {formatMoney(booking.priceSnapshot.total, booking.priceSnapshot.currency)}
          </strong>{' '}
          · {booking.code}
        </p>
      </div>
    </Card>
  );
}
export function BookingFacts({ booking }) {
  return (
    <dl className="booking-facts">
      <div>
        <dt>Check-in</dt>
        <dd>
          {formatDate(booking.checkIn)}
          <small>
            {booking.bookedTerms.checkInFrom}–{booking.bookedTerms.checkInTo}
          </small>
        </dd>
      </div>
      <div>
        <dt>Checkout</dt>
        <dd>
          {formatDate(booking.checkOut)}
          <small>By {booking.bookedTerms.checkOut}</small>
        </dd>
      </div>
      <div>
        <dt>Guests</dt>
        <dd>
          {formatCount(booking.guests.adults, 'adult')} ·{' '}
          {formatCount(booking.guests.children, 'child')}
          <small>
            {formatCount(booking.guests.infants, 'infant')} ·{' '}
            {formatCount(booking.guests.pets, 'pet')}
          </small>
        </dd>
      </div>
      <div>
        <dt>Local timezone</dt>
        <dd>{booking.bookedTerms.timezone}</dd>
      </div>
    </dl>
  );
}
export function PolicySummary({ policy }) {
  return (
    <p>
      <strong>{label(policy)} cancellation.</strong>{' '}
      {
        {
          flexible:
            'Full refund at least 24 hours before check-in; afterwards, 50% of accommodation and the cleaning fee.',
          moderate:
            'Full refund at least 5 days before check-in; afterwards, 50% of accommodation and the cleaning fee.',
          strict:
            'Full refund at least 14 days before check-in, 50% of accommodation plus cleaning at least 7 days before; afterwards, cleaning only.',
        }[policy]
      }{' '}
      Service fees are kept on partial refunds. Applicable taxes follow the refunded items. Guest
      cancellation closes at check-in.
    </p>
  );
}
