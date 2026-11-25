import { Link, useSearchParams } from 'react-router';
import { useReport } from '../../hooks/useReporting.js';
import { PageContainer, PageHeader, Stack, Toolbar } from '../../components/layout/Layout.jsx';
import {
  ReportState,
  MetricCards,
  DataChart,
  DataTable,
  CsvButton,
} from '../../components/reporting/ReportingUi.jsx';
import { Input } from '../../components/ui/Input.jsx';
import { Select } from '../../components/ui/Select.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { Pager } from '../../components/admin/AdminTools.jsx';
import { formatMoney, formatDate } from '../../lib/format.js';
const series = [
  { key: 'paid_out', label: 'Paid out' },
  { key: 'available', label: 'Available' },
  { key: 'pending', label: 'Pending' },
  { key: 'upcoming', label: 'Upcoming' },
];
export function EarningsPage() {
  const [params, setParams] = useSearchParams(),
    filters = Object.fromEntries(params),
    query = useReport('/hosting/earnings', filters);
  return (
    <PageContainer>
      <PageHeader
        eyebrow="YOUR HOSTING BUSINESS"
        title="Earnings"
        subtitle="Payouts are simulated. Earnings and refund adjustments come directly from your ledger."
        actions={
          <Link className="button button-secondary" to="/hosting/payouts">
            Payout preferences
          </Link>
        }
      />
      <ReportState query={query}>
        {(data) => (
          <Stack space="page">
            <Toolbar
              as="form"
              key={params.toString()}
              onSubmit={(event) => {
                event.preventDefault();
                setParams(
                  Object.fromEntries(
                    [...new FormData(event.currentTarget)].filter(([, v]) => v !== ''),
                  ),
                );
              }}
            >
              <Input
                label="Year"
                name="year"
                type="number"
                min={2000}
                max={2200}
                defaultValue={data.year}
              />
              <div className="field">
                <label htmlFor="earnings-listing">Listing</label>
                <Select
                  id="earnings-listing"
                  name="listingId"
                  defaultValue={filters.listingId ?? ''}
                >
                  <option value="">All my listings</option>
                  {data.listings.map((l) => (
                    <option key={l._id} value={l._id}>
                      {l.title}
                    </option>
                  ))}
                </Select>
              </div>
              <Button type="submit">Apply filters</Button>
              <CsvButton
                path="/hosting/earnings.csv"
                query={filters}
                filename={`earnings-${data.year}.csv`}
              />
            </Toolbar>
            <MetricCards
              items={[
                ...series.map((s) => [s.label, formatMoney(data.totals[s.key], data.currency)]),
                ['Year net earnings', formatMoney(data.totals.net, data.currency)],
                ['Year to date net', formatMoney(data.ytd.net, data.currency)],
              ]}
            />
            <p className="muted">
              The selected year follows check-in dates. Year to date includes arrivals through{' '}
              {formatDate(data.through)}. Upcoming means a paid reservation before check-in; pending
              becomes available 24 hours after check-in and paid out after 3 days. Refund
              adjustments reduce the same booking’s balance.
            </p>
            <DataChart
              title="Monthly earnings"
              stacked
              description="Net ledger amounts, grouped by check-in month and current payout status. Patterns and labels identify each series."
              rows={data.months}
              xKey="month"
              series={series}
              valueLabel={data.currency}
              currency={data.currency}
            />
            <section>
              <Stack>
                <h2>Per-booking ledger</h2>
                <DataTable
                  title="Earnings by booking"
                  rows={data.rows}
                  columns={[
                    {
                      key: 'code',
                      label: 'Booking',
                      render: (r) => (
                        <Link to={`/hosting/reservations?booking=${r.bookingId}`}>{r.code}</Link>
                      ),
                    },
                    { key: 'title', label: 'Listing' },
                    { key: 'checkIn', label: 'Check-in', render: (r) => formatDate(r.checkIn) },
                    ...['gross', 'adjustments', ...series.map((s) => s.key), 'net'].map((key) => ({
                      key,
                      label: { paid_out: 'Paid out' }[key] ?? key[0].toUpperCase() + key.slice(1),
                      render: (r) => formatMoney(r[key], r.currency),
                    })),
                  ]}
                />
                <Pager result={data} onPage={(page) => setParams({ ...filters, page })} />
              </Stack>
            </section>
          </Stack>
        )}
      </ReportState>
    </PageContainer>
  );
}
