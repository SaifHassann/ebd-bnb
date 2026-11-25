import { UserPayments, UserReports } from '../../components/reporting/UserOperations.jsx';
import { formatDate } from '../../lib/format.js';
import { PageHeader, Inline, PageContainer } from '../../components/layout/Layout.jsx';
import { Card } from '../../components/ui/Card.jsx';
import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { noteSchema } from '@ebd/shared';
import { useAdminRead, useAdminWrite } from '../../hooks/useAdmin.js';
import { QueryView, Pager, AdminAction, timestamp } from '../../components/admin/AdminTools.jsx';
import { UserListings } from '../../components/admin/AdminListings.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { statusLabel } from '../../components/booking/BookingUi.jsx';
function UserBookings({ id, role }) {
  const [page, setPage] = useState(1),
    query = useAdminRead(`/users/${id}/bookings`, {
      role,
      page,
    });
  return (
    <Card className="admin-panel" as="section">
      <h2>Bookings as {role}</h2>
      <QueryView query={query} empty={`No bookings as ${role}.`}>
        {(result) => (
          <>
            <ul className="admin-notes">
              {result.data.map((b) => (
                <li key={b._id}>
                  <Inline>
                    <Link className="text-link" to={`/trips/${b._id}`}>
                      {b.code} · {b.bookedTerms.title}
                    </Link>
                    <Link className="text-link" to={`/admin/bookings/${b._id}`}>
                      Admin booking actions
                    </Link>
                  </Inline>
                  <p>
                    {formatDate(b.checkIn)} → {formatDate(b.checkOut)} · {statusLabel(b.status)}
                  </p>
                </li>
              ))}
            </ul>
            <Pager label={'Bookings as ' + role + ' pagination'} result={result} onPage={setPage} />
          </>
        )}
      </QueryView>
    </Card>
  );
}
function Sessions({ id }) {
  const [page, setPage] = useState(1);
  const query = useAdminRead(`/users/${id}/sessions`, {
    page,
  });
  return (
    <Card className="admin-panel" as="section">
      <h2>Active sessions</h2>
      <QueryView query={query} empty="No active sessions.">
        {(result) => (
          <>
            <AdminAction
              label="Force sign-out everywhere"
              path={`/users/${id}/sessions`}
              method="DELETE"
              explanation="All devices will need to log in again immediately."
            />
            <p className="scroll-hint">Scroll horizontally to see all columns.</p>
            <div
              className="table-scroll"
              role="region"
              aria-label="Scrollable results table"
              tabIndex={0}
            >
              <table>
                <caption>Signed-in devices</caption>
                <thead>
                  <tr>
                    <th>Device</th>
                    <th>Signed in</th>
                    <th>Last active</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {result.data.map((session) => (
                    <tr key={session._id}>
                      <td className="device-cell">
                        {session.browser} on {session.operatingSystem}
                        <br />
                        {session.device} · {session.approximateIp}
                      </td>
                      <td>{timestamp(session.authenticatedAt)}</td>
                      <td>{timestamp(session.lastUsedAt)}</td>
                      <td>
                        <AdminAction
                          label="Force sign-out"
                          path={`/users/${id}/sessions/${session._id}`}
                          method="DELETE"
                          explanation="This device will need to log in again immediately."
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pager label="Active sessions pagination" result={result} onPage={setPage} />
          </>
        )}
      </QueryView>
    </Card>
  );
}
function Notes({ id }) {
  const [page, setPage] = useState(1);
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  const query = useAdminRead(`/users/${id}/notes`, {
    page,
  });
  const mutation = useAdminWrite();
  const submit = async (event) => {
    event.preventDefault();
    setSaved(false);
    const parsed = noteSchema.safeParse({
      text,
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0].message);
      return;
    }
    setError('');
    try {
      await mutation.mutateAsync({
        path: `/users/${id}/notes`,
        method: 'POST',
        body: parsed.data,
      });
      setText('');
      setSaved(true);
    } catch {
      /* Display the mutation error; preserve the note. */
    }
  };
  return (
    <Card className="admin-panel" as="section">
      <h2>Internal notes</h2>
      <p>Visible only to administrators. Keep notes factual and relevant.</p>
      <form onSubmit={submit} className="admin-note-form">
        <label htmlFor="admin-note">New internal note</label>
        <textarea
          id="admin-note"
          rows={3}
          value={text}
          maxLength={2000}
          onChange={(e) => setText(e.target.value)}
        />
        {(error || mutation.error) && <p role="alert">{error || mutation.error.message}</p>}
        <Button type="submit" disabled={mutation.isPending}>
          {mutation.isPending ? 'Adding…' : 'Add note'}
        </Button>
        {saved && <p role="status">Note added</p>}
      </form>
      <QueryView query={query} empty="No internal notes yet.">
        {(result) => (
          <>
            <ul className="admin-notes">
              {result.data.map((note) => (
                <li key={note._id}>
                  <p>{note.text}</p>
                  <small>
                    {timestamp(note.createdAt)} ·{' '}
                    <Link to={`/admin/users/${note.actorId}`}>Author</Link>
                  </small>
                </li>
              ))}
            </ul>
            <Pager label="Internal notes pagination" result={result} onPage={setPage} />
          </>
        )}
      </QueryView>
    </Card>
  );
}
export function UserPage() {
  const [securityMessage, setSecurityMessage] = useState('');
  const { id } = useParams();
  const query = useAdminRead(`/users/${id}`);
  return (
    <PageContainer className="admin-page">
      <Link to="/admin/users" className="text-link">
        ← Users
      </Link>
      {!query.data && <PageHeader title="User profile" eyebrow="USER 360" />}
      <QueryView query={query}>
        {(user) => (
          <>
            <PageHeader eyebrow="USER 360">
              {user.firstName} {user.lastName}
            </PageHeader>
            <Card className="admin-panel" as="section">
              <h2>Profile & access</h2>
              <dl className="profile-facts">
                <div>
                  <dt>Email</dt>
                  <dd>{user.email}</dd>
                </div>
                <div>
                  <dt>Roles</dt>
                  <dd>{user.roles.join(', ')}</dd>
                </div>
                <div>
                  <dt>Status</dt>
                  <dd>{user.status}</dd>
                </div>
                <div>
                  <dt>Verification</dt>
                  <dd>{user.emailVerifiedAt ? timestamp(user.emailVerifiedAt) : 'Unverified'}</dd>
                </div>
                <div>
                  <dt>Two-factor authentication</dt>
                  <dd>{user.security.twoFactorEnabled ? 'Enabled' : 'Disabled'}</dd>
                </div>
                <div>
                  <dt>Google sign-in</dt>
                  <dd>{user.security.googleLinked ? 'Linked' : 'Not linked'}</dd>
                </div>
                <div>
                  <dt>Joined</dt>
                  <dd>{timestamp(user.createdAt)}</dd>
                </div>
                {user.homeCity && (
                  <div>
                    <dt>Home city</dt>
                    <dd>{user.homeCity}</dd>
                  </div>
                )}
              </dl>
              {user.bio && <p>{user.bio}</p>}
              {user.suspendedReason && <p>Suspension reason: {user.suspendedReason}</p>}
              {securityMessage && <p role="status">{securityMessage}</p>}
              <Inline className="admin-actions">
                {user.security.twoFactorEnabled && (
                  <AdminAction
                    label="Reset 2FA"
                    onCompleted={setSecurityMessage}
                    path={`/users/${id}/2fa`}
                    method="DELETE"
                    variant="danger"
                    explanation="Remove the lost authenticator and all backup codes. Every device will be signed out immediately. The user receives a security email and your reason is saved in the audit log. Confirm the account owner’s identity before proceeding."
                  />
                )}
                {!user.roles.includes('admin') && user.status !== 'deleted' && (
                  <AdminAction
                    label={user.status === 'suspended' ? 'Reactivate user' : 'Suspend user'}
                    path={`/users/${id}`}
                    body={{
                      status: user.status === 'suspended' ? 'active' : 'suspended',
                    }}
                    explanation={
                      user.status === 'suspended'
                        ? 'Allow new logins. Revoked sessions stay revoked.'
                        : 'Block login and revoke all current sessions immediately. This user’s listings will disappear from public reads.'
                    }
                  />
                )}
                {user.status === 'active' && (
                  <AdminAction
                    label="Send password-reset email"
                    path={`/users/${id}/password-reset`}
                    method="POST"
                    explanation="Send a single-use reset link to the account email. The link expires after 30 minutes."
                  />
                )}
              </Inline>
            </Card>
            <Sessions key={`sessions-${id}`} id={id} />
            <UserListings key={`listings-${id}`} userId={id} />
            <UserBookings key={`guest-bookings-${id}`} id={id} role="guest" />
            <UserBookings key={`host-bookings-${id}`} id={id} role="host" />
            <UserPayments key={`payments-${id}`} id={id} />
            <UserReports key={`filed-${id}`} id={id} relation="filed" />
            <UserReports key={`against-${id}`} id={id} relation="against" />
            <Notes key={`notes-${id}`} id={id} />
          </>
        )}
      </QueryView>
    </PageContainer>
  );
}
