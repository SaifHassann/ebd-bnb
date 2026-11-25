import { useState } from 'react';
import { Link } from 'react-router';
import { useAdminRead } from '../../hooks/useAdmin.js';
import { Card } from '../ui/Card.jsx';
import { Stack } from '../layout/Layout.jsx';
import { QueryView, Pager } from '../admin/AdminTools.jsx';
import { DataTable } from './ReportingUi.jsx';
import { formatDate, formatMoney } from '../../lib/format.js';
export function UserPayments({ id }) {
  const [page, setPage] = useState(1),
    query = useAdminRead(`/users/${id}/payments`, { page });
  return (
    <Card as="section">
      <Stack>
        <h2>Payments and refunds</h2>
        <QueryView query={query} empty="No captured payments as a guest or host.">
          {(data) => (
            <>
              <DataTable
                title="User payment context"
                rows={data.data}
                columns={[
                  {
                    key: 'code',
                    label: 'Booking',
                    render: (r) => <Link to={`/admin/bookings/${r._id}`}>{r.code}</Link>,
                  },
                  {
                    key: 'paid',
                    label: 'Paid',
                    render: (r) => formatMoney(r.priceSnapshot.total, r.priceSnapshot.currency),
                  },
                  {
                    key: 'refunded',
                    label: 'Refunded / pending',
                    render: (r) => formatMoney(r.refunded, r.priceSnapshot.currency),
                  },
                  {
                    key: 'net',
                    label: 'Net',
                    render: (r) => formatMoney(r.net, r.priceSnapshot.currency),
                  },
                  { key: 'status', label: 'Payment status', render: (r) => r.payment.status },
                ]}
              />
              <Pager label="User payments pagination" result={data} onPage={setPage} />
            </>
          )}
        </QueryView>
      </Stack>
    </Card>
  );
}
export function UserReports({ id, relation }) {
  const [page, setPage] = useState(1),
    query = useAdminRead(`/users/${id}/reports`, { page, relation });
  return (
    <Card as="section">
      <Stack>
        <h2>
          Reports{' '}
          {relation === 'filed' ? 'filed by this user' : 'against this user or their content'}
        </h2>
        <QueryView query={query} empty="No reports in this section.">
          {(data) => (
            <>
              <DataTable
                title={`Reports ${relation}`}
                rows={data.data}
                columns={[
                  {
                    key: 'targetType',
                    label: 'Report',
                    render: (r) => (
                      <Link to={`/admin/reports/${r._id}`}>
                        {r.targetType} · {r.reason.replaceAll('_', ' ')}
                      </Link>
                    ),
                  },
                  { key: 'status', label: 'Status' },
                  {
                    key: 'createdAt',
                    label: 'Filed',
                    render: (r) => formatDate(r.createdAt, 'datetime'),
                  },
                ]}
              />
              <Pager
                label={
                  relation === 'filed'
                    ? 'Reports filed by this user pagination'
                    : 'Reports about this user pagination'
                }
                result={data}
                onPage={setPage}
              />
            </>
          )}
        </QueryView>
      </Stack>
    </Card>
  );
}
