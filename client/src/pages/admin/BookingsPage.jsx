import { Link } from 'react-router';
import { useAdminRead } from '../../hooks/useAdmin.js';
import { PageContainer, PageHeader, Toolbar, Stack } from '../../components/layout/Layout.jsx';
import { QueryView, Pager, useFilters, SelectFilter } from '../../components/admin/AdminTools.jsx';
import { DataTable } from '../../components/reporting/ReportingUi.jsx';
import { Input } from '../../components/ui/Input.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { formatDate, formatMoney } from '../../lib/format.js';
import { BOOKING_STATUSES } from '@ebd/shared';
import { statusLabel } from '../../components/booking/BookingUi.jsx';
export function BookingsPage() {
  const filters = useFilters(),
    query = useAdminRead('/bookings', filters.query);
  return (
    <PageContainer>
      <PageHeader
        title="Bookings"
        subtitle="Find a reservation by booking code, guest or host. Review its payment history before taking action."
      />
      <Toolbar as="form" onSubmit={filters.submit}>
        <Input label="Search bookings" name="q" defaultValue={filters.query.q ?? ''} />
        <SelectFilter
          name="status"
          label="Status"
          values={BOOKING_STATUSES}
          value={filters.query.status}
        />
        <Button type="submit">Apply filters</Button>
      </Toolbar>
      <QueryView query={query} empty="No bookings match these filters.">
        {(data) => (
          <Stack>
            <DataTable
              title="Platform reservations"
              rows={data.data}
              columns={[
                {
                  key: 'code',
                  label: 'Booking',
                  render: (r) => <Link to={`/admin/bookings/${r._id}`}>{r.code}</Link>,
                },
                { key: 'title', label: 'Listing', render: (r) => r.bookedTerms.title },
                {
                  key: 'guest',
                  label: 'Guest',
                  render: (r) => (
                    <Link to={`/admin/users/${r.guestId}`}>
                      {r.guest?.firstName} {r.guest?.lastName}
                    </Link>
                  ),
                },
                {
                  key: 'host',
                  label: 'Host',
                  render: (r) => (
                    <Link to={`/admin/users/${r.hostId}`}>
                      {r.host?.firstName} {r.host?.lastName}
                    </Link>
                  ),
                },
                { key: 'checkIn', label: 'Arrival', render: (r) => formatDate(r.checkIn) },
                { key: 'status', label: 'Status', render: (r) => statusLabel(r.status) },
                {
                  key: 'total',
                  label: 'Total',
                  render: (r) => formatMoney(r.priceSnapshot.total, r.priceSnapshot.currency),
                },
              ]}
            />
            <Pager result={data} onPage={filters.page} />
          </Stack>
        )}
      </QueryView>
    </PageContainer>
  );
}
