import { Link } from 'react-router';
import { useAdminRead } from '../../hooks/useAdmin.js';
import { PageContainer, PageHeader, Toolbar, Stack } from '../../components/layout/Layout.jsx';
import { QueryView, Pager, useFilters, SelectFilter } from '../../components/admin/AdminTools.jsx';
import { DataTable } from '../../components/reporting/ReportingUi.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { formatDate } from '../../lib/format.js';
export function ReportsPage() {
  const filters = useFilters(),
    query = useAdminRead('/reports', filters.query);
  return (
    <PageContainer>
      <PageHeader
        title="Reports queue"
        subtitle="Review the reported context, take a reversible moderation action and explain the outcome to the reporter."
      />
      <Toolbar as="form" onSubmit={filters.submit}>
        <SelectFilter
          label="Report status"
          name="status"
          values={['open', 'resolved', 'dismissed']}
          value={filters.query.status}
        />
        <SelectFilter
          label="Target type"
          name="targetType"
          values={['listing', 'user', 'review', 'message']}
          value={filters.query.targetType}
        />
        <Button type="submit">Apply filters</Button>
      </Toolbar>
      <QueryView query={query} empty="No reports match these filters.">
        {(data) => (
          <Stack>
            <DataTable
              title="Reported content"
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
                { key: 'details', label: 'Details' },
                { key: 'status', label: 'Status' },
                {
                  key: 'createdAt',
                  label: 'Filed',
                  render: (r) => formatDate(r.createdAt, 'datetime'),
                },
                {
                  key: 'moderation',
                  label: 'Moderation',
                  render: (r) => (r.moderation?.active ? 'Action active' : 'No active action'),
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
