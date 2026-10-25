import { useSearchParams, Link } from 'react-router';
import { useBookingRead } from '../../hooks/useBookings.js';
import { BookingView, BookingCard } from '../../components/booking/BookingUi.jsx';
import { Pager } from '../../components/admin/AdminTools.jsx';
export function TripsPage() {
  const [params, setParams] = useSearchParams(),
    tab = params.get('tab') || 'upcoming',
    page = Number(params.get('page') || 1);
  const query = useBookingRead('/bookings', { tab, page });
  return (
    <section className="content-page booking-page">
      <p className="eyebrow">PLACES, PEOPLE, MEMORIES</p>
      <h1>Your trips</h1>
      <p>Everything for your next arrival, and the places you’ve called home.</p>
      <nav className="booking-tabs" aria-label="Trip filters">
        {[
          ['upcoming', 'Upcoming'],
          ['past', 'Past'],
          ['cancelled', 'Cancelled'],
        ].map(([key, name]) => (
          <button
            key={key}
            aria-current={tab === key ? 'page' : undefined}
            onClick={() => setParams({ tab: key })}
          >
            {name}
          </button>
        ))}
      </nav>
      <BookingView query={query}>
        {(result) => (
          <>
            <div className="trips-grid">
              {result.data.map((b) => (
                <BookingCard key={b._id} booking={b} />
              ))}
            </div>
            <Pager result={result} onPage={(page) => setParams({ tab, page })} />
          </>
        )}
      </BookingView>
      <Link className="text-link" to="/">
        Find your next stay →
      </Link>
    </section>
  );
}
