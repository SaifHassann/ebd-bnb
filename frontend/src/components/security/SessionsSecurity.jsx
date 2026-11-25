import { useState } from 'react';
import { useSessions, useSecurityAction } from '../../hooks/useSecurity.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { formatDate } from '../../lib/format.js';
import { QueryView, Pager } from '../admin/AdminTools.jsx';
import { Stack, Inline } from '../layout/Layout.jsx';
import { Card } from '../ui/Card.jsx';
import { Button } from '../ui/Button.jsx';
import { Dialog } from '../ui/Dialog.jsx';
export function SessionsSecurity() {
  const [page, setPage] = useState(1),
    [target, setTarget] = useState(null),
    [message, setMessage] = useState('');
  const query = useSessions(page),
    action = useSecurityAction(),
    { acceptUser } = useAuth();
  async function revoke() {
    try {
      await action.mutateAsync({
        path: target === 'others' ? 'sessions' : `sessions/${target._id}`,
        method: 'DELETE',
      });
      if (target.current) acceptUser(null);
      else {
        setMessage(target === 'others' ? 'All other devices signed out.' : 'Device signed out.');
        setPage(1);
      }
      setTarget(null);
      action.reset();
    } catch {
      /* Keep the confirmation open with its error. */
    }
  }
  return (
    <Card as="section">
      <Stack>
        <h2>Active sessions & devices</h2>
        <p>Recognize every device here? Locations use approximate IP addresses.</p>
        <QueryView query={query} empty="No active devices. Refresh or sign in again to continue.">
          {(result) => (
            <Stack>
              <Button
                variant="secondary"
                disabled={result.total < 2}
                onClick={() => setTarget('others')}
              >
                Sign out all other devices
              </Button>
              <ul className="security-sessions">
                {result.data.map((session) => (
                  <li key={session._id}>
                    <Stack>
                      <Inline>
                        <h3>
                          {session.browser} on {session.operatingSystem}
                        </h3>
                        {session.current && <strong>This device</strong>}
                      </Inline>
                      <p>
                        {session.device} · Approximate IP: {session.approximateIp}
                      </p>
                      <p>
                        Signed in: {formatDate(session.createdAt, 'datetime')}
                        <br />
                        Last active: {formatDate(session.lastUsedAt, 'datetime')}
                      </p>
                      <Button variant="secondary" onClick={() => setTarget(session)}>
                        {session.current ? 'Revoke this session' : 'Revoke session'}
                      </Button>
                    </Stack>
                  </li>
                ))}
              </ul>
              <Pager result={result} onPage={setPage} />
            </Stack>
          )}
        </QueryView>
        {message && <p role="status">{message}</p>}
        <Dialog
          open={Boolean(target)}
          title="Sign out devices"
          onClose={() => !action.isPending && setTarget(null)}
        >
          <Stack>
            <p>
              {target === 'others'
                ? 'All your other devices will need to sign in again.'
                : target?.current
                  ? 'This device will be signed out immediately.'
                  : 'This device will need to sign in again immediately.'}
            </p>
            {action.error && <p role="alert">{action.error.message}</p>}
            <Button variant="danger" disabled={action.isPending} onClick={revoke}>
              {action.isPending ? 'Signing out…' : 'Confirm sign-out'}
            </Button>
          </Stack>
        </Dialog>
      </Stack>
    </Card>
  );
}
