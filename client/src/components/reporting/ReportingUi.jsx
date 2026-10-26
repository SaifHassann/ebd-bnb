import { useId } from 'react';
import { useMutation } from '@tanstack/react-query';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import { Link } from 'react-router';
import { Card } from '../ui/Card.jsx';
import { Button } from '../ui/Button.jsx';
import { ErrorState } from '../ui/ErrorState.jsx';
import { Skeleton } from '../ui/Skeleton.jsx';
import { Stack, Inline } from '../layout/Layout.jsx';
import { formatMoney, formatDate } from '../../lib/format.js';
import { downloadReport } from '../../services/reportingService.js';
export const percent = (value) =>
  value === null || value === undefined
    ? 'No data'
    : new Intl.NumberFormat('en-US', {
        style: 'percent',
        minimumFractionDigits: 1,
        maximumFractionDigits: 2,
      }).format(value);
export const number = (value) =>
  value === null || value === undefined
    ? 'No data'
    : new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 }).format(value);
export function ReportState({ query, children }) {
  if (query.isPending)
    return (
      <div aria-busy="true">
        <p role="status">Loading report…</p>
        <Skeleton className="boot-skeleton" />
      </div>
    );
  if (query.isError) return <ErrorState message={query.error.message} onRetry={query.refetch} />;
  return children(query.data);
}
export function CsvButton({ path, query, filename }) {
  const action = useMutation({ mutationFn: () => downloadReport(path, query, filename) });
  return (
    <Stack>
      <Button variant="secondary" disabled={action.isPending} onClick={() => action.mutate()}>
        {action.isPending ? 'Preparing CSV…' : 'Download CSV'}
      </Button>
      {action.error && <p role="alert">{action.error.message}</p>}
      {action.isSuccess && <p role="status">CSV downloaded. Money columns use integer cents.</p>}
    </Stack>
  );
}
export function MetricCards({ items }) {
  return (
    <dl className="report-metrics">
      {items.map(([label, value]) => (
        <Card key={label}>
          <dt>{label}</dt>
          <dd className="report-value">{value}</dd>
        </Card>
      ))}
    </dl>
  );
}
export function DataTable({ title, columns, rows }) {
  if (!rows.length) return <p className="muted">No data for this period.</p>;
  return (
    <Stack>
      <p className="scroll-hint">Scroll horizontally to see all columns.</p>
      <div className="table-scroll" role="region" aria-label={`${title} table`} tabIndex={0}>
        <table className="report-table">
          <caption>{title}</caption>
          <thead>
            <tr>
              {columns.map((c) => (
                <th key={c.key} scope="col">
                  {c.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, i) => (
              <tr key={row._id ?? row.bookingId ?? i}>
                {columns.map((c) => (
                  <td key={c.key}>{c.render ? c.render(row) : (row[c.key] ?? 'No data')}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Stack>
  );
}
const colors = [
  'var(--color-brand)',
  'var(--color-success)',
  'var(--color-warning)',
  'var(--color-ink)',
];
export function DataChart({
  title,
  description,
  rows,
  xKey,
  series,
  valueLabel,
  currency,
  line = false,
  stacked = false,
}) {
  const unique = useId().replaceAll(':', '');
  const format = (value) => (currency ? formatMoney(value, currency) : number(value));
  const populated = rows.some((r) =>
    series.some((s) => r[s.key] !== null && Number(r[s.key]) !== 0),
  );
  const Chart = line ? LineChart : BarChart;
  const formatX = (value) =>
    formatDate(xKey === 'month' ? value + '-01' : value, xKey === 'month' ? 'month' : 'short');
  return (
    <Card as="section">
      <Stack>
        <h2>{title}</h2>
        <p className="muted">{description}</p>
        {!populated ? (
          <p role="status">No data for this period.</p>
        ) : (
          <div
            className="report-chart"
            role="img"
            aria-label={`${title}. ${valueLabel} by ${xKey}. Exact values are in the table below.`}
          >
            <ResponsiveContainer width="100%" height={288}>
              <Chart data={rows} margin={{ top: 16, right: 16, bottom: 24, left: 16 }}>
                <defs>
                  {series.map((s, i) => (
                    <pattern
                      id={`${unique}-${s.key}`}
                      key={s.key}
                      width={8}
                      height={8}
                      patternUnits="userSpaceOnUse"
                    >
                      <rect width={8} height={8} fill={colors[i % colors.length]} />
                      {i % 4 === 1 ? (
                        <path d="M0 0 L8 8" stroke="var(--color-sand)" strokeWidth={1} />
                      ) : i % 4 === 2 ? (
                        <path d="M0 4 H8" stroke="var(--color-sand)" strokeWidth={1} />
                      ) : i % 4 === 3 ? (
                        <path d="M0 4 H8 M4 0 V8" stroke="var(--color-sand)" strokeWidth={1} />
                      ) : (
                        <circle cx={4} cy={4} r={1} fill="var(--color-sand)" />
                      )}
                    </pattern>
                  ))}
                </defs>
                <CartesianGrid stroke="var(--color-line)" strokeDasharray="4 4" />
                <XAxis
                  dataKey={xKey}
                  tickFormatter={formatX}
                  label={{
                    value: xKey === 'date' ? 'Date (UTC)' : xKey === 'month' ? 'Month' : 'Listing',
                    position: 'insideBottom',
                    offset: -16,
                  }}
                  tick={{ fontSize: 12, fill: 'var(--color-ink)' }}
                />
                <YAxis
                  width={72}
                  domain={line ? [0, 5] : undefined}
                  allowDecimals={line || Boolean(currency)}
                  tickFormatter={format}
                  label={{ value: valueLabel, angle: -90, position: 'insideLeft', offset: -8 }}
                  tick={{ fontSize: 12, fill: 'var(--color-ink)' }}
                />
                <Tooltip formatter={format} labelFormatter={formatX} />
                <Legend verticalAlign="top" />
                {series.map((s, i) =>
                  line ? (
                    <Line
                      key={s.key}
                      type="linear"
                      dataKey={s.key}
                      name={s.label}
                      stroke={colors[i % colors.length]}
                      strokeDasharray={i ? '4 4' : undefined}
                      dot={{ r: 4 }}
                      isAnimationActive={false}
                      connectNulls={false}
                    />
                  ) : (
                    <Bar
                      stackId={stacked ? 'total' : undefined}
                      key={s.key}
                      dataKey={s.key}
                      name={s.label}
                      fill={`url(#${unique}-${s.key})`}
                      isAnimationActive={false}
                    />
                  ),
                )}
              </Chart>
            </ResponsiveContainer>
          </div>
        )}
        <details>
          <summary>View {title.toLowerCase()} data table</summary>
          <DataTable
            title={title}
            columns={[
              {
                key: xKey,
                label: xKey === 'date' ? 'Date (UTC)' : 'Month',
                render: (r) => formatX(r[xKey]),
              },
              ...series.map((s) => ({
                key: s.key,
                label: s.label,
                render: (r) => (r[s.key] === null ? 'No data' : format(r[s.key])),
              })),
            ]}
            rows={rows}
          />
        </details>
      </Stack>
    </Card>
  );
}
export function SuperhostCard({ stats }) {
  const criteria = [
    ['Completed stays', `${number(stats.completedStays)} / 10`, stats.completedStays >= 10],
    ['Published guest reviews', `${number(stats.reviewCount)} / 5`, stats.reviewCount >= 5],
    [
      'Average rating',
      `${number(stats.averageRating)} / 4.8`,
      stats.averageRating !== null && stats.averageRating >= 4.8,
    ],
    [
      'Host cancellation rate',
      `${percent(stats.cancellationRate)} · below 1%`,
      stats.cancellationRate !== null && stats.cancellationRate < 0.01,
    ],
    [
      'Responses within 24 hours',
      `${percent(stats.responseRate)} · at least 90%`,
      stats.responseRate !== null && stats.responseRate >= 0.9,
    ],
  ];
  return (
    <Card as="section">
      <Stack>
        <h2>{stats.superhost ? 'You’re a Superhost' : 'Your Superhost progress'}</h2>
        <p>
          Based on the trailing 365 days. New requests have their full response window before they
          count.
        </p>
        <dl className="report-criteria">
          {criteria.map(([label, value, met]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>
                <strong>{value}</strong> · {met ? 'Met' : 'Not yet met'}
              </dd>
            </div>
          ))}
        </dl>
        <Inline>
          <Link className="text-link" to="/hosting/reviews">
            Read guest feedback
          </Link>
          <Link className="text-link" to="/hosting/reservations">
            Manage reservations
          </Link>
        </Inline>
      </Stack>
    </Card>
  );
}
