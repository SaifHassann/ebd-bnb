import { useState } from 'react';
import { Link } from 'react-router';
import { useBookingRead } from '../../hooks/useBookings.js';
import { BookingView } from '../../components/booking/BookingUi.jsx';
import { Pager } from '../../components/admin/AdminTools.jsx';
import { formatMoney } from '../../lib/format.js';
export function PaymentsPage() {
  const [page, setPage] = useState(1),
    query = useBookingRead('/payments', { page });
  return (
    <section className="content-page booking-page">
      <p className="eyebrow">YOUR PAYMENT RECORDS</p>
      <h1>Payments & receipts</h1>
      <BookingView
        query={query}
        empty="Your payments and refunds will appear here after your first payment."
      >
        {(result) => (
          <>
            <div className="booking-stack">
              {result.data.map((b) => (
                <article className="booking-panel payment-row" key={b._id}>
                  <div>
                    <h2>{b.bookedTerms.title}</h2>
                    <p>
                      {b.checkIn} → {b.checkOut} · {b.code}
                    </p>
                    <p>
                      {b.payment.method} · {new Date(b.payment.paidAt).toLocaleDateString()}
                    </p>
                    {b.refunds.map((r, i) => (
                      <p key={i}>
                        Refund: {formatMoney(r.amount, b.priceSnapshot.currency)} · {r.status}
                      </p>
                    ))}
                  </div>
                  <div>
                    <strong>{formatMoney(b.priceSnapshot.total, b.priceSnapshot.currency)}</strong>
                    <p>
                      <Link to={`/trips/${b._id}/receipt`}>View receipt</Link>
                    </p>
                  </div>
                </article>
              ))}
            </div>
            <Pager result={result} onPage={setPage} />
          </>
        )}
      </BookingView>
    </section>
  );
}
