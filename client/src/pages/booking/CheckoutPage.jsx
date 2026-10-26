import { Card } from '../../components/ui/Card.jsx';
import { FormRow, PageHeader, PageContainer } from '../../components/layout/Layout.jsx';
import { useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { bookingInputSchema } from '@ebd/shared';
import { useListing, useQuote } from '../../hooks/useListings.js';
import { useBookingRead, useBookingAction } from '../../hooks/useBookings.js';
import {
  BookingView,
  BookingFacts,
  PolicySummary,
  Deadline,
  statusLabel,
} from '../../components/booking/BookingUi.jsx';
import { PriceBreakdown } from '../../components/listings/QuoteWidget.jsx';
import { PaymentForm } from '../../components/booking/PaymentForm.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { Input } from '../../components/ui/Input.jsx';
function CheckoutDetails({ listing, trip }) {
  const form = useForm({
    resolver: zodResolver(bookingInputSchema),
    defaultValues: {
      listingId: listing._id,
      checkIn: trip.checkIn ?? '',
      checkOut: trip.checkOut ?? '',
      adults: trip.adults ?? 1,
      children: trip.children ?? 0,
      infants: trip.infants ?? 0,
      pets: trip.pets ?? 0,
      messageToHost: '',
    },
  });
  const values = form.watch(),
    quote = useQuote(listing._id, values),
    mutation = useBookingAction(),
    navigate = useNavigate();
  const identity = useRef({
    input: '',
    key: '',
  });
  const submit = form.handleSubmit(async (body) => {
    const serialized = JSON.stringify(body);
    if (identity.current.input !== serialized)
      identity.current = {
        input: serialized,
        key: crypto.randomUUID(),
      };
    try {
      const booking = await mutation.mutateAsync({
        path: '/bookings',
        body,
        key: identity.current.key,
      });
      navigate(
        booking.status === 'requested'
          ? `/trips/${booking._id}`
          : `/book/${listing._id}?reservation=${booking._id}`,
      );
    } catch {
      /* Keep all trip details and the idempotency key for retry. */
    }
  });
  return (
    <div className="checkout-grid">
      <Card className="booking-form booking-panel" onSubmit={submit} as="form">
        <h2>Your trip</h2>
        <FormRow className="form-grid">
          <Input
            label="Check-in"
            type="date"
            {...form.register('checkIn')}
            error={form.formState.errors.checkIn?.message}
          />
          <Input
            label="Checkout"
            type="date"
            {...form.register('checkOut')}
            error={form.formState.errors.checkOut?.message}
          />
          {['adults', 'children', 'infants', 'pets'].map((key) => (
            <Input
              key={key}
              label={key[0].toUpperCase() + key.slice(1)}
              type="number"
              min={key === 'adults' ? 1 : 0}
              {...form.register(key)}
              error={form.formState.errors[key]?.message}
            />
          ))}
        </FormRow>
        <label htmlFor="message-to-host">
          Message to host{!listing.settings.instantBook && ' (required)'}
        </label>
        <textarea
          id="message-to-host"
          rows={4}
          maxLength={2000}
          required={!listing.settings.instantBook}
          {...form.register('messageToHost')}
        />
        <p className="muted">
          Tell your host a little about your visit. Contact details are hidden before confirmation.
        </p>
        <PolicySummary policy={listing.settings.cancellationPolicy} />
        {mutation.error && <p role="alert">{mutation.error.message}</p>}
        <Button
          type="submit"
          disabled={mutation.isPending || !quote.data || quote.isFetching || quote.isError}
        >
          {mutation.isPending
            ? 'Reserving…'
            : listing.settings.instantBook
              ? 'Continue to payment'
              : 'Request to book'}
        </Button>
        <p className="muted">
          You won’t be charged yet.
          {!listing.settings.instantBook && ' Your host has up to 24 hours to respond.'}
        </p>
      </Card>
      <Card className="booking-panel checkout-summary" as="aside">
        <img className="booking-cover" src={listing.photos[0]?.url} alt={listing.title} />
        <h2>{listing.title}</h2>
        <p>
          {listing.address.city}, {listing.address.country}
        </p>
        {!values.checkIn || !values.checkOut ? (
          <p>Select your dates to see the price.</p>
        ) : (
          <BookingView query={quote}>{(price) => <PriceBreakdown quote={price} />}</BookingView>
        )}
      </Card>
    </div>
  );
}
function HeldCheckout({ id }) {
  const navigate = useNavigate(),
    [waiting, setWaiting] = useState(false);
  const query = useBookingRead(
    `/bookings/${id}`,
    {},
    {
      refetchInterval: 2000,
    },
  );
  const onPaid = async () => {
    const result = await query.refetch();
    if (result.data?.status !== 'pending_payment') navigate(`/trips/${id}`);
    else setWaiting(true);
  };
  return (
    <BookingView query={query}>
      {(booking) =>
        booking.status === 'pending_payment' ? (
          <div className="checkout-grid">
            <Card className="booking-panel" as="section">
              <Deadline at={booking.holdExpiresAt} onExpire={query.refetch} />
              <PaymentForm booking={booking} onPaid={onPaid} />
              {waiting && <p role="status">Waiting for payment verification…</p>}
            </Card>
            <Card className="booking-panel checkout-summary" as="aside">
              <img
                className="booking-cover"
                src={booking.bookedTerms.photos[0]}
                alt={booking.bookedTerms.title}
              />
              <h2>{booking.bookedTerms.title}</h2>
              <BookingFacts booking={booking} />
              <PriceBreakdown quote={booking.priceSnapshot} />
              <PolicySummary policy={booking.policySnapshot} />
              <Link to={`/trips/${booking._id}`}>View reservation</Link>
            </Card>
          </div>
        ) : (
          <Card className="booking-panel" as="section">
            <h2>{statusLabel(booking.status)}</h2>
            <p>Your reservation status has changed.</p>
            <Link className="button button-primary" to={`/trips/${id}`}>
              View trip
            </Link>
          </Card>
        )
      }
    </BookingView>
  );
}
export function CheckoutPage() {
  const { listingId } = useParams(),
    [params] = useSearchParams();
  const query = useListing(listingId);
  return (
    <PageContainer className="content-page booking-page">
      <Link to={`/rooms/${listingId}`} className="text-link">
        ← Back to the listing
      </Link>

      <PageHeader eyebrow={<>YOUR NEXT PLACE TO BELONG</>}>Review your trip</PageHeader>
      {params.get('reservation') ? (
        <HeldCheckout key={params.get('reservation')} id={params.get('reservation')} />
      ) : (
        <BookingView query={query}>
          {(listing) => <CheckoutDetails listing={listing} trip={Object.fromEntries(params)} />}
        </BookingView>
      )}
    </PageContainer>
  );
}
