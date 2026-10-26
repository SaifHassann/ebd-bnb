import { PageHeader, Toolbar, PageContainer } from '../../components/layout/Layout.jsx';
import { Link } from 'react-router';
import { useAdminRead } from '../../hooks/useAdmin.js';
import {
  QueryView,
  Pager,
  useFilters,
  SelectFilter,
  timestamp,
} from '../../components/admin/AdminTools.jsx';
import { Input } from '../../components/ui/Input.jsx';
import { Button } from '../../components/ui/Button.jsx';
export function AuditPage() {
  const filters = useFilters();
  const query = useAdminRead('/audit-logs', filters.query);
  return (
    <PageContainer className="admin-page">
      <PageHeader
        eyebrow={<>ACCOUNTABILITY</>}
        subtitle={<>A record of administrative changes, their reasons and their authors.</>}
      >
        Audit log
      </PageHeader>

      <Toolbar className="admin-filters" onSubmit={filters.submit} as="form">
        <Input
          name="action"
          label="Action"
          defaultValue={filters.query.action}
          placeholder="e.g. user.status"
        />
        <SelectFilter
          name="targetType"
          label="Target type"
          values={['user', 'listing', 'settings', 'booking', 'report', 'review', 'message']}
          value={filters.query.targetType}
        />
        <Input name="targetId" label="Target ID" defaultValue={filters.query.targetId} />
        <Button type="submit">Apply filters</Button>
      </Toolbar>
      <QueryView query={query} empty="No audit entries match these filters.">
        {(result) => (
          <>
            <p className="scroll-hint">Scroll horizontally to see all columns.</p>
            <div
              className="table-scroll"
              role="region"
              aria-label="Scrollable results table"
              tabIndex={0}
            >
              <table>
                <caption>Administrative audit entries</caption>
                <thead>
                  <tr>
                    <th>Time</th>
                    <th>Actor</th>
                    <th>Action / target</th>
                    <th>Reason</th>
                    <th>Changes</th>
                  </tr>
                </thead>
                <tbody>
                  {result.data.map((entry) => (
                    <tr key={entry._id}>
                      <td>{timestamp(entry.createdAt)}</td>
                      <td>
                        <Link to={`/admin/users/${entry.actorId}`}>View actor</Link>
                      </td>
                      <td>
                        {entry.action}
                        <br />
                        <small>
                          {entry.targetType}: {entry.targetId}
                        </small>
                      </td>
                      <td>{entry.reason}</td>
                      <td>
                        <details>
                          <summary>Before / after</summary>
                          <pre>
                            {JSON.stringify(
                              {
                                before: entry.before,
                                after: entry.after,
                              },
                              null,
                              2,
                            )}
                          </pre>
                        </details>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pager result={result} onPage={filters.page} />
          </>
        )}
      </QueryView>
    </PageContainer>
  );
}
