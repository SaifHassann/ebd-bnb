import { Card } from '../../components/ui/Card.jsx';
import { Select } from '../../components/ui/Select.jsx';
import { PageHeader, FormRow, Inline, PageContainer } from '../../components/layout/Layout.jsx';
import { CalendarExport } from '../../components/hosting/CalendarExport.jsx';
import { useState } from 'react';
import { useParams, Link, Navigate, useNavigate } from 'react-router';
import { addDays, parseDateOnly } from '@ebd/shared';
import { useHostCalendar, useHostingAction } from '../../hooks/useHosting.js';
import { useConfig } from '../../context/ConfigContext.jsx';
import { formatMoney, formatDate } from '../../lib/format.js';
import { Button } from '../../components/ui/Button.jsx';
import { Input } from '../../components/ui/Input.jsx';
import { Skeleton } from '../../components/ui/Skeleton.jsx';
import { ErrorState } from '../../components/ui/ErrorState.jsx';
import { EmptyState } from '../../components/ui/EmptyState.jsx';
function reservationPath(row, bookingId) {
  return row.isOwner ? `/hosting/reservations?booking=${bookingId}` : `/trips/${bookingId}`;
}
function shiftMonth(start, delta) {
  const date = parseDateOnly(start);
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + delta, 1))
    .toISOString()
    .slice(0, 10);
}
export function CalendarPage() {
  const navigate = useNavigate();
  const { id } = useParams();
  const { currency } = useConfig();
  const [month, setMonth] = useState(() => `${new Date().toISOString().slice(0, 7)}-01`),
    [page, setPage] = useState(1);
  const [start, setStart] = useState(''),
    [end, setEnd] = useState(''),
    [action, setAction] = useState('block'),
    [price, setPrice] = useState(''),
    [message, setMessage] = useState('');
  const query = useHostCalendar({
    id,
    start: month,
    end: shiftMonth(month, 1),
    page,
  });
  const edit = useHostingAction('editCalendar');
  const rows = query.data ? (id ? [query.data] : query.data.data) : [];
  const selectionEnd = start ? end || addDays(start, 1) : '';
  function select(date) {
    if (!start || end || date < start) {
      setStart(date);
      setEnd('');
    } else setEnd(addDays(date, 1));
  }
  if (query.error?.status === 403) return <Navigate to="/access-denied" replace />;
  return (
    <PageContainer className="content-page host-calendar">
      <Link className="text-link" to="/hosting/listings">
        ← My listings
      </Link>

      <PageHeader
        eyebrow={<>MAKE ROOM FOR YOUR NEXT GUEST</>}
        subtitle={
          <>
            Booked nights show the guest’s first name. Past, booked and held nights are read-only. A
            range ends on checkout day.
          </>
        }
      >
        {id ? 'Listing calendar' : 'Host calendar'}
      </PageHeader>

      <Inline className="calendar-toolbar">
        <Button
          variant="secondary"
          aria-label="Previous month"
          onClick={() => setMonth(shiftMonth(month, -1))}
        >
          ←
        </Button>
        <h2>{formatDate(month, 'month')}</h2>
        <Button
          variant="secondary"
          aria-label="Next month"
          onClick={() => setMonth(shiftMonth(month, 1))}
        >
          →
        </Button>
      </Inline>
      <p className="calendar-legend">
        <span>○ Available</span>
        <span>▧ Blocked</span>
        <span>● Booked / held</span>
      </p>
      {query.isPending ? (
        <Skeleton className="boot-skeleton" />
      ) : query.isError ? (
        <ErrorState message={query.error.message} onRetry={query.refetch} />
      ) : !rows.length ? (
        <EmptyState
          title="No listings yet"
          message="Create a listing to start planning availability."
        />
      ) : id ? (
        <>
          <h2>{rows[0].title}</h2>
          <p className="scroll-hint">
            Scroll the calendar horizontally to see every day and price.
          </p>
          <div
            className="host-month-scroll"
            role="region"
            aria-label="Listing month calendar"
            tabIndex={0}
          >
            <div className="host-month-grid">
              {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day) => (
                <strong key={day}>{day}</strong>
              ))}
              {Array.from(
                {
                  length: parseDateOnly(month).getUTCDay(),
                },
                (_, i) => (
                  <span key={`blank-${i}`} />
                ),
              )}
              {rows[0].nights.map((night) => (
                <button
                  key={night.date}
                  className={`host-night ${night.kind} ${night.date >= start && night.date < selectionEnd ? 'selected' : ''}`}
                  aria-pressed={
                    night.bookingId ? undefined : night.date >= start && night.date < selectionEnd
                  }
                  disabled={night.readOnly && !night.bookingId}
                  onClick={() =>
                    night.bookingId
                      ? navigate(reservationPath(rows[0], night.bookingId))
                      : select(night.date)
                  }
                >
                  <span className="sr-only">
                    {night.date} {night.kind}
                    {night.guestName ? ' ' + night.guestName : ''}
                  </span>
                  <strong>{Number(night.date.slice(-2))}</strong>
                  <span>{night.guestName || night.kind}</span>
                  <small>
                    {night.price === null ? 'No price' : formatMoney(night.price, currency)}
                    {night.customPrice ? ' *' : ''}
                  </small>
                </button>
              ))}
            </div>
          </div>
          <Card
            className="calendar-editor form-card"
            onSubmit={async (event) => {
              event.preventDefault();
              setMessage('');
              try {
                await edit.mutateAsync({
                  id,
                  body: {
                    start,
                    end,
                    action,
                    ...(action === 'price'
                      ? {
                          price: Math.round(Number(price) * 100),
                        }
                      : {}),
                  },
                });
                setMessage('Calendar updated');
              } catch {
                /* Error stays beside the range controls. */
              }
            }}
            as="form"
          >
            <h2>Edit nights</h2>
            <FormRow className="form-row">
              <Input
                label="First night"
                type="date"
                min={rows[0].today}
                required
                value={start}
                onChange={(e) => setStart(e.target.value)}
              />
              <Input
                label="Checkout / range end"
                type="date"
                min={start ? addDays(start, 1) : rows[0].today}
                required
                value={end}
                onChange={(e) => setEnd(e.target.value)}
              />
            </FormRow>
            <div className="field">
              <label htmlFor="calendar-action">Action</label>
              <Select
                id="calendar-action"
                value={action}
                onChange={(e) => setAction(e.target.value)}
              >
                <option value="block">Block nights</option>
                <option value="unblock">Unblock nights</option>
                <option value="price">Set nightly price</option>
                <option value="reset_price">Reset nightly price</option>
              </Select>
            </div>
            {action === 'price' && (
              <Input
                label={`Custom nightly price (${currency})`}
                type="number"
                min="0"
                step="0.01"
                required
                value={price}
                onChange={(e) => setPrice(e.target.value)}
              />
            )}
            {edit.error && <p role="alert">{edit.error.message}</p>}
            {message && <p role="status">{message}</p>}
            <Button type="submit" disabled={edit.isPending}>
              {edit.isPending ? 'Saving…' : 'Apply to range'}
            </Button>
          </Card>
          <CalendarExport id={id} />
        </>
      ) : (
        <>
          <p className="scroll-hint">Scroll horizontally to see every night and price.</p>
          <div
            className="multi-calendar-scroll"
            tabIndex={0}
            role="region"
            aria-label="Multi-listing availability"
          >
            <table className="multi-calendar">
              <thead>
                <tr>
                  <th>Listing</th>
                  {rows[0].nights.map((n) => (
                    <th key={n.date} scope="col">
                      {formatDate(n.date, 'short')}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.listingId}>
                    <th scope="row">
                      <Link to={`/hosting/listings/${row.listingId}/calendar`}>{row.title}</Link>
                    </th>
                    {row.nights.map((n) => (
                      <td key={n.date} className={n.kind}>
                        {n.bookingId ? (
                          <Link to={reservationPath(row, n.bookingId)}>
                            {n.guestName || 'Reservation'}
                          </Link>
                        ) : (
                          <span>{n.guestName || n.kind}</span>
                        )}
                        <small>{n.price === null ? '—' : formatMoney(n.price, currency)}</small>
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Inline className="form-actions">
            <Button variant="secondary" disabled={page === 1} onClick={() => setPage(page - 1)}>
              Previous listings
            </Button>
            <span>
              Page {page} of {Math.max(1, Math.ceil(query.data.total / 10))}
            </span>
            <Button
              variant="secondary"
              disabled={page * 10 >= query.data.total}
              onClick={() => setPage(page + 1)}
            >
              Next listings
            </Button>
          </Inline>
        </>
      )}
    </PageContainer>
  );
}
