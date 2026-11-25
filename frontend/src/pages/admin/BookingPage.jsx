import { AdminAction } from '../../components/admin/AdminTools.jsx';
import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { goodwillRefundSchema } from '@ebd/shared';
import { useAdminRead, useAdminWrite } from '../../hooks/useAdmin.js';
import { PageContainer, PageHeader, Stack, Inline } from '../../components/layout/Layout.jsx';
import { ReportState, DataTable } from '../../components/reporting/ReportingUi.jsx';
import { Card } from '../../components/ui/Card.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { Input } from '../../components/ui/Input.jsx';
import { Dialog } from '../../components/ui/Dialog.jsx';
import { BookingFacts, statusLabel } from '../../components/booking/BookingUi.jsx';
import { CancellationDialog } from '../../components/booking/CancellationDialog.jsx';
import { PriceBreakdown } from '../../components/listings/QuoteWidget.jsx';
import { formatMoney, formatDate } from '../../lib/format.js';
function RefundDialog({ booking, onClose }) {
  const mutation = useAdminWrite(),
    [amount, setAmount] = useState(''),
    [reason, setReason] = useState(''),
    [validation, setValidation] = useState('');
  return (
    <Dialog open title="Goodwill partial refund" onClose={() => !mutation.isPending && onClose()}>
      <Stack
        as="form"
        onSubmit={async (e) => {
          e.preventDefault();
          const parsed = goodwillRefundSchema.safeParse({
            amount: Number(amount),
            expectedRevision: booking.revision,
            reason,
          });
          if (!parsed.success) {
            setValidation(parsed.error.issues[0].message);
            return;
          }
          setValidation('');
          try {
            await mutation.mutateAsync({
              path: `/bookings/${booking._id}/refunds`,
              method: 'POST',
              body: parsed.data,
            });
          } catch {
            /* Keep the entered values and display the provider error. */
          }
        }}
      >
        <p>
          Remaining paid: {formatMoney(booking.remainingPaid, booking.priceSnapshot.currency)}. This
          changes the guest payment and host ledger; it does not cancel the stay.
        </p>
        <Input
          label={`Refund amount (${booking.priceSnapshot.currency} cents)`}
          type="number"
          min={1}
          max={booking.remainingPaid}
          step={1}
          required
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
        />
        <Input
          label="Reason"
          required
          minLength={3}
          maxLength={500}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
        />
        {validation && <p role="alert">{validation}</p>}
        {mutation.error && <p role="alert">{mutation.error.message}</p>}
        {mutation.data ? (
          <p role="status">
            Refund {mutation.data.status}:{' '}
            {formatMoney(mutation.data.amount, booking.priceSnapshot.currency)}.{' '}
            {mutation.data.status === 'pending'
              ? 'The provider is still processing it.'
              : mutation.data.status === 'succeeded'
                ? 'The refund is recorded.'
                : 'The payment was not reduced.'}
          </p>
        ) : (
          <Button type="submit" disabled={mutation.isPending}>
            {mutation.isPending ? 'Submitting…' : 'Confirm refund'}
          </Button>
        )}
        <Button variant="secondary" onClick={onClose} disabled={mutation.isPending}>
          Close
        </Button>
      </Stack>
    </Dialog>
  );
}
export function BookingPage() {
  const { id } = useParams(),
    query = useAdminRead(`/bookings/${id}`),
    [cancel, setCancel] = useState(false),
    [refund, setRefund] = useState(false);
  return (
    <PageContainer>
      <PageHeader
        title={query.data?.code ?? 'Booking details'}
        eyebrow="ADMIN RESERVATION"
        subtitle="Payment, participant and support context in one place."
        actions={
          <Link className="text-link" to="/admin/bookings">
            All bookings
          </Link>
        }
      />
      <ReportState query={query}>
        {(b) => (
          <Stack space="page">
            <Card>
              <Stack>
                <h2>{b.bookedTerms.title}</h2>
                <p>
                  {statusLabel(b.status)}
                  {b.listingUnavailable ? ' · Listing currently unavailable for new bookings' : ''}
                </p>
                <BookingFacts booking={b} />
                <Inline>
                  <Link className="text-link" to={`/admin/users/${b.guestId}`}>
                    Guest: {b.guest?.firstName} {b.guest?.lastName}
                  </Link>
                  <Link className="text-link" to={`/admin/users/${b.hostId}`}>
                    Host: {b.host?.firstName} {b.host?.lastName}
                  </Link>
                  {b.payment.paidAt && (
                    <Link className="text-link" to={`/trips/${b._id}/receipt`}>
                      View receipt and ledger
                    </Link>
                  )}
                </Inline>
                <p>{b.messageToHost}</p>
              </Stack>
            </Card>
            <div className="report-grid">
              <Card>
                <Stack>
                  <h2>Booking price</h2>
                  <PriceBreakdown quote={b.priceSnapshot} />
                </Stack>
              </Card>
              <Card>
                <Stack>
                  <h2>Payment and actions</h2>
                  <AdminAction
                    label="Reconcile payment"
                    path={'/bookings/' + b._id + '/payment-reconciliation'}
                    method="POST"
                    explanation="Check the payment provider for a settled payment or refund. This never creates a new charge."
                  />
                  <p>Payment: {b.payment.status ?? 'Not paid'}</p>
                  <p>Refunded or pending: {formatMoney(b.refunded, b.priceSnapshot.currency)}</p>
                  <p>Remaining paid: {formatMoney(b.remainingPaid, b.priceSnapshot.currency)}</p>
                  {b.remainingPaid > 0 && (
                    <Button variant="secondary" onClick={() => setRefund(true)}>
                      Goodwill partial refund
                    </Button>
                  )}
                  {b.status === 'confirmed' && (
                    <Button variant="danger" onClick={() => setCancel(true)}>
                      Cancel with full refund
                    </Button>
                  )}
                  <p>All admin actions require a reason and are recorded in the audit log.</p>
                </Stack>
              </Card>
            </div>
            <DataTable
              title="Refund history"
              rows={b.refunds}
              columns={[
                { key: 'at', label: 'Requested at', render: (r) => formatDate(r.at, 'datetime') },
                {
                  key: 'amount',
                  label: 'Amount',
                  render: (r) => formatMoney(r.amount, b.priceSnapshot.currency),
                },
                { key: 'status', label: 'Provider status' },
                { key: 'reason', label: 'Reason' },
              ]}
            />
            <DataTable
              title="Reservation timeline"
              rows={b.statusHistory}
              columns={[
                { key: 'status', label: 'Status', render: (r) => statusLabel(r.status) },
                { key: 'at', label: 'Time', render: (r) => formatDate(r.at, 'datetime') },
                { key: 'reason', label: 'Reason' },
              ]}
            />
            {cancel && (
              <CancellationDialog
                booking={b}
                admin
                onClose={() => setCancel(false)}
                onDone={query.refetch}
              />
            )}
            {refund && <RefundDialog booking={b} onClose={() => setRefund(false)} />}
          </Stack>
        )}
      </ReportState>
    </PageContainer>
  );
}
