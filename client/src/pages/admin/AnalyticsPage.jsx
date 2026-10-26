import { Link, useSearchParams } from 'react-router';
import { useAdminRead } from '../../hooks/useAdmin.js';
import { PageContainer, PageHeader, Stack, Toolbar } from '../../components/layout/Layout.jsx';
import {
  ReportState,
  MetricCards,
  DataChart,
  DataTable,
  CsvButton,
  percent,
  number,
} from '../../components/reporting/ReportingUi.jsx';
import { Input } from '../../components/ui/Input.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { formatMoney, formatDate } from '../../lib/format.js';
export function AnalyticsPage({ dashboard = false }) {
  const [params, setParams] = useSearchParams(),
    filters = dashboard ? {} : Object.fromEntries(params),
    query = useAdminRead(dashboard ? '/stats' : '/analytics', filters);
  return (
    <PageContainer>
      <PageHeader
        eyebrow="PLATFORM OPERATIONS"
        title={dashboard ? 'Admin dashboard' : 'Analytics'}
        subtitle={
          dashboard
            ? 'The last 30 days at a glance. Open a workspace to take action.'
            : 'Explore booking cohorts and their recorded payments, refunds and ledger balances.'
        }
        actions={
          dashboard ? (
            <Link className="button button-secondary" to="/admin/analytics">
              Explore analytics
            </Link>
          ) : (
            <Link className="text-link" to="/admin">
              Back to dashboard
            </Link>
          )
        }
      />
      <ReportState query={query}>
        {(data) => (
          <Stack space="page">
            {!dashboard && (
              <Toolbar
                as="form"
                key={params.toString()}
                onSubmit={(e) => {
                  e.preventDefault();
                  setParams(Object.fromEntries(new FormData(e.currentTarget)));
                }}
              >
                <Input
                  label="From date"
                  name="from"
                  type="date"
                  required
                  defaultValue={data.from}
                />
                <Input label="Through date" name="to" type="date" required defaultValue={data.to} />
                <Button type="submit">Apply dates</Button>
                <CsvButton
                  path="/admin/analytics.csv"
                  query={filters}
                  filename="platform-analytics.csv"
                />
              </Toolbar>
            )}
            <p>
              {formatDate(data.from)} – {formatDate(data.to)} · UTC reporting dates
            </p>
            <MetricCards
              items={[
                ['New users', number(data.users)],
                ['Active listings now', number(data.activeListings)],
                ['Bookings created', number(data.totals.bookings)],
                ['Gross booking value', formatMoney(data.totals.gmv, data.currency)],
                ['Refunds (including pending)', formatMoney(data.totals.refunds, data.currency)],
                ['Net booking value', formatMoney(data.totals.net, data.currency)],
                ['Host ledger balance', formatMoney(data.totals.hostNet, data.currency)],
                ['Cancellations', number(data.totals.cancellations)],
                ['Cancellation rate', percent(data.cancellationRate)],
                ['Views → confirmed bookings', percent(data.conversion)],
              ]}
            />
            <p className="muted">
              Bookings, cities and money use reservations created in the selected period. GMV
              includes their captured payments; net value subtracts successful and pending refunds.
              Cancellations and conversion use reservations in that cohort that reached confirmed
              status. Conversion compares them with unique daily views in the period. Active
              listings is a current count; users is registrations in the period. Zero denominators
              show No data.
            </p>
            <DataChart
              title="Bookings over time"
              description="Reservations grouped by creation date. Cancelled reservations remain in the original cohort."
              rows={data.series}
              xKey="date"
              series={[
                { key: 'bookings', label: 'Bookings created' },
                { key: 'confirmed', label: 'Reached confirmed' },
                { key: 'cancellations', label: 'Cancelled after confirmation' },
              ]}
              valueLabel="Bookings"
            />
            <DataChart
              title="Booking value over time"
              description="Captured booking totals and refunds, grouped by the booking’s creation date."
              rows={data.series}
              xKey="date"
              series={[
                { key: 'gmv', label: 'Gross booking value' },
                { key: 'refunds', label: 'Refunds' },
                { key: 'net', label: 'Net booking value' },
              ]}
              valueLabel={data.currency}
              currency={data.currency}
            />
            <section>
              <Stack>
                <h2>Top cities</h2>
                <DataTable
                  title="Cities ranked by gross booking value"
                  rows={data.cities}
                  columns={[
                    { key: 'city', label: 'City' },
                    { key: 'bookings', label: 'Bookings' },
                    { key: 'confirmed', label: 'Confirmed' },
                    { key: 'cancellations', label: 'Cancellations' },
                    ...['gmv', 'refunds', 'net', 'hostNet'].map((key) => ({
                      key,
                      label: {
                        gmv: 'Gross value',
                        refunds: 'Refunds',
                        net: 'Net value',
                        hostNet: 'Host ledger',
                      }[key],
                      render: (r) => formatMoney(r[key], data.currency),
                    })),
                  ]}
                />
              </Stack>
            </section>
          </Stack>
        )}
      </ReportState>
    </PageContainer>
  );
}
export function DashboardPage() {
  return <AnalyticsPage dashboard />;
}
