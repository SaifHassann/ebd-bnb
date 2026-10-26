import { Card } from '../../components/ui/Card.jsx';
import { formatDate } from '../../lib/format.js';
import { Badge } from '../../components/ui/Badge.jsx';
import {
  Section,
  PageHeader,
  Inline,
  Stack,
  PageContainer,
} from '../../components/layout/Layout.jsx';
import { useState } from 'react';
import { Link, useSearchParams, Navigate } from 'react-router';
import { useAuth } from '../../context/AuthContext.jsx';
import { useBookingRead, useBookingAction } from '../../hooks/useBookings.js';
import {
  BookingView,
  BookingCard,
  BookingFacts,
  Deadline,
  statusLabel,
} from '../../components/booking/BookingUi.jsx';
import { MessagesDialog } from '../../components/booking/MessagesDialog.jsx';
import { CancellationDialog } from '../../components/booking/CancellationDialog.jsx';
import { ReportButton } from '../../components/booking/ReportDialog.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { Input } from '../../components/ui/Input.jsx';
import { Pager } from '../../components/admin/AdminTools.jsx';
import { PriceBreakdown } from '../../components/listings/QuoteWidget.jsx';
function GuestReviews({ id }) {
  const [page, setPage] = useState(1),
    query = useBookingRead(`/bookings/${id}/guest-reviews`, {
      page,
      limit: 5,
    });
  return (
    <Section className="guest-reviews" as="section">
      <h3>Reviews from previous hosts</h3>
      <BookingView query={query} empty="No published reviews from hosts yet.">
        {(result) => (
          <>
            <p>
              {result.average.toFixed(1)} / 5 · {result.total} published{' '}
              {result.total === 1 ? 'review' : 'reviews'}
            </p>
            {result.data.map((r) => (
              <blockquote key={r._id}>
                <p>{r.comment}</p>
                <footer>
                  {r.authorName} · {r.ratings.overall} / 5
                </footer>
              </blockquote>
            ))}
            {result.total > result.limit && <Pager result={result} onPage={setPage} />}
          </>
        )}
      </BookingView>
    </Section>
  );
}
function ReservationDetail({ id }) {
  const { user } = useAuth();
  const query = useBookingRead(
      `/bookings/${id}`,
      {},
      {
        refetchInterval: 5000,
      },
    ),
    action = useBookingAction();
  const [message, setMessage] = useState(''),
    [chat, setChat] = useState(false),
    [cancel, setCancel] = useState(false);
  if (query.data && query.data.hostId !== user._id) return <Navigate to="/access-denied" replace />;
  return (
    <>
      {!query.data && <PageHeader title="Reservation details" />}
      <BookingView query={query}>
        {(b) => (
          <>
            <div className="trip-hero">
              <div>
                <Badge className="status-badge">{statusLabel(b.status)}</Badge>
                <PageHeader subtitle={<>{b.code}</>}>{b.bookedTerms.title}</PageHeader>
              </div>
              <img src={b.bookedTerms.photos[0]} alt={b.bookedTerms.title} />
            </div>
            <div className="checkout-grid">
              <Stack className="booking-stack">
                <Card className="booking-panel" as="section">
                  <h2>Reservation details</h2>
                  <BookingFacts booking={b} />
                  {['requested', 'pending_payment'].includes(b.status) && (
                    <Deadline
                      at={b.status === 'requested' ? b.requestExpiresAt : b.holdExpiresAt}
                      onExpire={query.refetch}
                    />
                  )}
                  <p>
                    <strong>Guest’s introduction</strong>
                  </p>
                  <p>{b.messageToHost || 'No introduction was added.'}</p>
                </Card>
                <Card className="booking-panel" as="section">
                  <h2>
                    Meet {b.guest?.firstName} {b.guest?.lastName}
                  </h2>
                  <p>
                    {b.guest?.emailVerifiedAt ? 'Email verified' : 'Email not verified'} · Joined{' '}
                    {formatDate(b.guest?.createdAt, 'year')}
                  </p>
                  <p>{b.guest?.bio || 'This guest has not added a bio.'}</p>
                  {b.guest?.homeCity && <p>From {b.guest.homeCity}</p>}
                  <p>{b.guest?.languages?.join(', ')}</p>
                  <Inline className="form-actions">
                    <Link className="text-link" to={`/users/${b.guestId}`}>
                      View guest profile
                    </Link>
                    <Button variant="secondary" onClick={() => setChat(true)}>
                      Message guest
                    </Button>
                    <ReportButton
                      title="Report guest"
                      targetType="user"
                      targetId={b.guestId}
                      bookingId={b._id}
                    />
                  </Inline>
                  <GuestReviews id={b._id} />
                </Card>
              </Stack>
              <Stack className="booking-stack" as="aside">
                <Card className="booking-panel" as="section">
                  <h2>Price details</h2>
                  <PriceBreakdown quote={b.priceSnapshot} />
                  {b.payment.paidAt && <Link to={`/trips/${b._id}/receipt`}>View receipt</Link>}
                </Card>
                <Card className="booking-panel reservation-actions" as="section">
                  <h2>{b.status === 'requested' ? 'Review this request' : 'Manage reservation'}</h2>
                  {b.status === 'requested' ? (
                    <>
                      <p>Accepting holds these dates for up to 24 hours while the guest pays.</p>
                      <Input
                        label="Optional reply"
                        value={message}
                        maxLength={2000}
                        onChange={(e) => setMessage(e.target.value)}
                      />
                      <Inline className="form-actions">
                        <Button
                          disabled={action.isPending}
                          onClick={() =>
                            action.mutate({
                              path: `/bookings/${b._id}/decision`,
                              body: {
                                decision: 'accept',
                                message,
                              },
                            })
                          }
                        >
                          Accept request
                        </Button>
                        <Button
                          variant="secondary"
                          disabled={action.isPending}
                          onClick={() =>
                            action.mutate({
                              path: `/bookings/${b._id}/decision`,
                              body: {
                                decision: 'decline',
                                message,
                              },
                            })
                          }
                        >
                          Decline request
                        </Button>
                      </Inline>
                    </>
                  ) : b.status === 'pending_payment' ? (
                    <p>
                      Waiting for the guest’s payment. The dates are held until the deadline above.
                    </p>
                  ) : (
                    <p>{statusLabel(b.status)}</p>
                  )}
                  {b.status === 'completed' && (
                    <Link className="button button-secondary" to={`/hosting/reviews/${b._id}`}>
                      Review guest
                    </Link>
                  )}
                  {action.error && <p role="alert">{action.error.message}</p>}
                  {b.canCancel && (
                    <Button variant="secondary" onClick={() => setCancel(true)}>
                      Cancel reservation
                    </Button>
                  )}
                  <ReportButton targetType="listing" targetId={b.listingId} bookingId={b._id} />
                </Card>
              </Stack>
            </div>
            {chat && <MessagesDialog booking={b} host onClose={() => setChat(false)} />}
            {cancel && (
              <CancellationDialog
                booking={b}
                onClose={() => setCancel(false)}
                onDone={query.refetch}
              />
            )}
          </>
        )}
      </BookingView>
    </>
  );
}
export function ReservationsPage() {
  const [params, setParams] = useSearchParams(),
    selected = params.get('booking'),
    tab = params.get('tab') || 'pending',
    page = Number(params.get('page') || 1);
  const query = useBookingRead(
    '/bookings',
    {
      role: 'host',
      tab,
      page,
    },
    {
      enabled: !selected,
      refetchInterval: 10000,
    },
  );
  return (
    <PageContainer className="content-page booking-page">
      {selected ? (
        <>
          <Link className="text-link" to="/hosting/reservations">
            ← All reservations
          </Link>
          <ReservationDetail key={selected} id={selected} />
        </>
      ) : (
        <>
          <PageHeader eyebrow="MAKE EVERY ARRIVAL FEEL WELCOME">Reservations</PageHeader>
          <nav className="booking-tabs" aria-label="Reservation filters">
            {[
              ['pending', 'Pending requests'],
              ['upcoming', 'Upcoming'],
              ['current', 'Currently hosting'],
              ['completed', 'Completed'],
              ['cancelled', 'Cancelled'],
            ].map(([key, title]) => (
              <button
                key={key}
                aria-current={tab === key ? 'page' : undefined}
                onClick={() =>
                  setParams({
                    tab: key,
                  })
                }
              >
                {title}
              </button>
            ))}
          </nav>
          <BookingView query={query}>
            {(result) => (
              <>
                <div className="trips-grid">
                  {result.data.map((b) => (
                    <div key={b._id}>
                      <BookingCard booking={b} host />
                      {b.status === 'requested' && (
                        <Deadline at={b.requestExpiresAt} onExpire={query.refetch} />
                      )}
                    </div>
                  ))}
                </div>
                <Pager
                  result={result}
                  onPage={(page) =>
                    setParams({
                      tab,
                      page,
                    })
                  }
                />
              </>
            )}
          </BookingView>
        </>
      )}
    </PageContainer>
  );
}
