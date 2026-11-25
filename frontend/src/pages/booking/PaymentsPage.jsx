import { Card } from '../../components/ui/Card.jsx';
import { PageHeader, Stack, PageContainer } from '../../components/layout/Layout.jsx';
import { useState } from 'react';
import { Link } from 'react-router';
import { useBookingRead } from '../../hooks/useBookings.js';
import { BookingView } from '../../components/booking/BookingUi.jsx';
import { Pager } from '../../components/admin/AdminTools.jsx';
import { formatMoney, formatDate } from '../../lib/format.js';
export function PaymentsPage() {
  const [page, setPage] = useState(1),
    query = useBookingRead('/payments', {
      page,
    });
  return (
    <PageContainer className="content-page booking-page">
      <PageHeader eyebrow={<>YOUR PAYMENT RECORDS</>}>Payments & receipts</PageHeader>
      <BookingView
        query={query}
        empty="Your payments and refunds will appear here after your first payment."
      >
        {(result) => (
          <>
            <Stack className="booking-stack">
              {result.data.map((b) => (
                <Card className="booking-panel payment-row" key={b._id} as="article">
                  <div>
                    <h2>{b.bookedTerms.title}</h2>
                    <p>
                      {formatDate(b.checkIn)} → {formatDate(b.checkOut)} · {b.code}
                    </p>
                    <p>
                      {b.payment.method} · {formatDate(b.payment.paidAt, 'date')}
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
                </Card>
              ))}
            </Stack>
            <Pager result={result} onPage={setPage} />
          </>
        )}
      </BookingView>
    </PageContainer>
  );
}
