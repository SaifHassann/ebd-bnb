import { Badge } from '../../components/ui/Badge.jsx';
import { PageHeader, Toolbar, PageContainer } from '../../components/layout/Layout.jsx';
import { Link } from 'react-router';
import { useAdminRead } from '../../hooks/useAdmin.js';
import { QueryView, Pager, useFilters, SelectFilter } from '../../components/admin/AdminTools.jsx';
import { Input } from '../../components/ui/Input.jsx';
import { Button } from '../../components/ui/Button.jsx';
export function UsersPage() {
  const filters = useFilters();
  const query = useAdminRead('/users', filters.query);
  return (
    <PageContainer className="admin-page">
      <PageHeader
        eyebrow={<>PEOPLE & TRUST</>}
        subtitle={<>Find an account, review its activity and manage access.</>}
      >
        Users
      </PageHeader>

      <Toolbar className="admin-filters" onSubmit={filters.submit} as="form">
        <Input
          label="Search users"
          name="q"
          defaultValue={filters.query.q}
          placeholder="Name or email"
        />
        <SelectFilter
          name="role"
          label="Role"
          values={['guest', 'host', 'admin']}
          value={filters.query.role}
        />
        <SelectFilter
          name="status"
          label="Status"
          values={['active', 'suspended', 'deleted']}
          value={filters.query.status}
        />
        <Button type="submit">Apply filters</Button>
      </Toolbar>
      <QueryView query={query} empty="No users match these filters.">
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
                <caption>User accounts</caption>
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Email</th>
                    <th>Roles</th>
                    <th>Verification</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {result.data.map((user) => (
                    <tr key={user._id}>
                      <td>
                        <Link to={`/admin/users/${user._id}`}>
                          {user.firstName} {user.lastName}
                        </Link>
                      </td>
                      <td>{user.email}</td>
                      <td>{user.roles.join(', ')}</td>
                      <td>{user.emailVerifiedAt ? 'Verified' : 'Unverified'}</td>
                      <td>
                        <Badge className={`status-chip ${user.status}`}>{user.status}</Badge>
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
