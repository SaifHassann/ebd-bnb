import { useSearchParams } from 'react-router';
import { useReport } from '../../hooks/useReporting.js';
import { PageContainer, PageHeader, Stack, Toolbar } from '../../components/layout/Layout.jsx';
import {
  ReportState,
  SuperhostCard,
  DataChart,
  DataTable,
  CsvButton,
  percent,
  number,
} from '../../components/reporting/ReportingUi.jsx';
import { Select } from '../../components/ui/Select.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { Pager } from '../../components/admin/AdminTools.jsx';
import { formatDate, formatMoney } from '../../lib/format.js';
export function InsightsPage() {
  const [params, setParams] = useSearchParams(),
    filters = { days: '90', ...Object.fromEntries(params) },
    query = useReport('/hosting/insights', filters);
  return (
    <PageContainer>
      <PageHeader
        eyebrow="LEARN FROM YOUR STAYS"
        title="Insights"
        subtitle="Occupancy, discovery and guest feedback, grounded in actual bookings and nightly history."
      />
      <ReportState query={query}>
        {(data) => (
          <Stack space="page">
            <Toolbar
              as="form"
              key={params.toString()}
              onSubmit={(e) => {
                e.preventDefault();
                setParams(
                  Object.fromEntries(
                    [...new FormData(e.currentTarget)].filter(([, v]) => v !== ''),
                  ),
                );
              }}
            >
              <div className="field">
                <label htmlFor="insights-period">Period</label>
                <Select id="insights-period" name="days" defaultValue={data.days}>
                  <option value="30">Last 30 complete days</option>
                  <option value="90">Last 90 complete days</option>
                </Select>
              </div>
              <div className="field">
                <label htmlFor="insights-listing">Listing</label>
                <Select
                  id="insights-listing"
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
                path="/hosting/insights.csv"
                query={filters}
                filename="hosting-insights.csv"
              />
            </Toolbar>
            <p>
              {formatDate(data.from)} through the night before {formatDate(data.to)} (UTC reporting
              dates). Occupancy divides booked nights by nights since publication minus host blocks.
              Conversion divides confirmed bookings created in this period by unique daily listing
              views. Average nightly rate uses discounted accommodation for occupied nights; fees
              and taxes are excluded. A zero denominator shows No data.
            </p>
            <DataTable
              title="Listing performance"
              rows={data.rows}
              columns={[
                { key: 'title', label: 'Listing' },
                { key: 'bookedNights', label: 'Booked nights' },
                { key: 'blockedNights', label: 'Blocked nights' },
                { key: 'bookableNights', label: 'Bookable nights' },
                { key: 'occupancy', label: 'Occupancy', render: (r) => percent(r.occupancy) },
                { key: 'views', label: 'Views' },
                { key: 'conversions', label: 'Confirmed bookings' },
                { key: 'conversion', label: 'Conversion', render: (r) => percent(r.conversion) },
                {
                  key: 'averageNightlyRate',
                  label: 'Average nightly rate',
                  render: (r) =>
                    r.averageNightlyRate === null
                      ? 'No data'
                      : formatMoney(r.averageNightlyRate, data.currency),
                },
                { key: 'reviewCount', label: 'Published reviews' },
                { key: 'rating', label: 'Rating', render: (r) => number(r.rating) },
              ]}
            />
            <Pager result={data} onPage={(page) => setParams({ ...filters, page })} />
            {data.rows.map((row) => (
              <DataChart
                key={row.listingId}
                title={`${row.title} · rating trend`}
                description="Published guest review scores during the selected period. Hidden reviews are excluded."
                rows={row.ratingTrend}
                xKey="month"
                series={[{ key: 'rating', label: 'Average overall rating' }]}
                valueLabel="Rating / 5"
                line
              />
            ))}
            <SuperhostCard stats={data.superhost} />
          </Stack>
        )}
      </ReportState>
    </PageContainer>
  );
}
