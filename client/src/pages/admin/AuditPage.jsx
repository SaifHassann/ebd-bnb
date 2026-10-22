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
    <section className="admin-page">
      <p className="eyebrow">ACCOUNTABILITY</p>
      <h1>Audit log</h1>
      <p>A record of administrative changes, their reasons and their authors.</p>
      <form className="admin-filters" onSubmit={filters.submit}>
        <Input
          name="action"
          label="Action"
          defaultValue={filters.query.action}
          placeholder="e.g. user.status"
        />
        <SelectFilter
          name="targetType"
          label="Target type"
          values={['user', 'listing', 'settings']}
          value={filters.query.targetType}
        />
        <Input name="targetId" label="Target ID" defaultValue={filters.query.targetId} />
        <Button type="submit">Apply filters</Button>
      </form>
      <QueryView query={query} empty="No audit entries match these filters.">
        {(result) => (
          <>
            <div className="table-scroll">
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
                            {JSON.stringify({ before: entry.before, after: entry.after }, null, 2)}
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
    </section>
  );
}
