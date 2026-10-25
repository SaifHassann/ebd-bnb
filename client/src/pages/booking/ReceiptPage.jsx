import { Link, useParams } from 'react-router';
import { useBookingRead } from '../../hooks/useBookings.js';
import { BookingView, BookingFacts, statusLabel } from '../../components/booking/BookingUi.jsx';
import { PriceBreakdown } from '../../components/listings/QuoteWidget.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { Wordmark } from '../../components/layout/Wordmark.jsx';
import { formatMoney } from '../../lib/format.js';
export function ReceiptPage() {
  const { id } = useParams(),
    query = useBookingRead(`/bookings/${id}/receipt`);
  return (
    <section className="content-page narrow receipt-page">
      <div className="form-actions no-print">
        <Link className="text-link" to={`/trips/${id}`}>
          ← Trip details
        </Link>
        <Button variant="secondary" onClick={() => window.print()}>
          Print receipt
        </Button>
      </div>
      <BookingView query={query}>
        {(b) => (
          <article className="booking-panel receipt">
            <Wordmark />
            <p className="eyebrow">PAYMENT RECEIPT</p>
            <h1>{b.code}</h1>
            <p>{statusLabel(b.status)}</p>
            <h2>{b.bookedTerms.title}</h2>
            <BookingFacts booking={b} />
            <PriceBreakdown quote={b.priceSnapshot} />
            <h2>Payment</h2>
            <p>
              {b.payment.method} · {new Date(b.payment.paidAt).toLocaleString()}
            </p>
            <p>
              Paid: <strong>{formatMoney(b.priceSnapshot.total, b.priceSnapshot.currency)}</strong>
            </p>
            <h2>Refunds</h2>
            {b.refunds.length ? (
              <ul className="receipt-refunds">
                {b.refunds.map((r, i) => (
                  <li key={i}>
                    <strong>{formatMoney(r.amount, b.priceSnapshot.currency)}</strong> ·{' '}
                    {r.status === 'pending' ? 'Pending at provider' : r.status}
                    <p>
                      {r.reason} · {new Date(r.at).toLocaleString()}
                    </p>
                  </li>
                ))}
              </ul>
            ) : (
              <p>No refunds.</p>
            )}
            <p className="receipt-net">
              Net payment:{' '}
              <strong>
                {formatMoney(
                  b.priceSnapshot.total -
                    b.refunds
                      .filter((r) => r.status === 'succeeded')
                      .reduce((sum, r) => sum + r.amount, 0),
                  b.priceSnapshot.currency,
                )}
              </strong>
            </p>
            <p className="muted">Test-mode receipt. No real money has moved.</p>
          </article>
        )}
      </BookingView>
    </section>
  );
}
