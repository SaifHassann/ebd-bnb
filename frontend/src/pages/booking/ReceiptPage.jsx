import { Card } from '../../components/ui/Card.jsx';
import { Inline, PageHeader, PageContainer } from '../../components/layout/Layout.jsx';
import { Link, useParams } from 'react-router';
import { useBookingRead } from '../../hooks/useBookings.js';
import { BookingView, BookingFacts, statusLabel } from '../../components/booking/BookingUi.jsx';
import { PriceBreakdown } from '../../components/listings/QuoteWidget.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { Wordmark } from '../../components/layout/Wordmark.jsx';
import { formatMoney, formatDate } from '../../lib/format.js';
export function ReceiptPage() {
  const { id } = useParams(),
    query = useBookingRead(`/bookings/${id}/receipt`);
  return (
    <PageContainer className="content-page narrow receipt-page" width="narrow">
      <Inline className="form-actions no-print">
        <Link className="text-link" to={`/trips/${id}`}>
          ← Trip details
        </Link>
        <Button variant="secondary" onClick={() => window.print()}>
          Print receipt
        </Button>
      </Inline>
      {!query.data && <PageHeader title="Payment receipt" />}
      <BookingView query={query}>
        {(b) => (
          <Card className="booking-panel receipt" as="article">
            <Wordmark />

            <PageHeader eyebrow={<>PAYMENT RECEIPT</>} subtitle={<>{statusLabel(b.status)}</>}>
              {b.code}
            </PageHeader>

            <h2>{b.bookedTerms.title}</h2>
            <BookingFacts booking={b} />
            <PriceBreakdown quote={b.priceSnapshot} />
            <h2>Payment</h2>
            <p>
              {b.payment.method} · {formatDate(b.payment.paidAt, 'datetime')}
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
                      {r.reason} · {formatDate(r.at, 'datetime')}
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
          </Card>
        )}
      </BookingView>
    </PageContainer>
  );
}
