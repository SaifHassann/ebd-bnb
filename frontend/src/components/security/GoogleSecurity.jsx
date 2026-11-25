import { useState } from 'react';
import { useConfig } from '../../context/ConfigContext.jsx';
import { useSecurityAction } from '../../hooks/useSecurity.js';
import { GoogleButton } from '../auth/GoogleButton.jsx';
import { Card } from '../ui/Card.jsx';
import { Stack } from '../layout/Layout.jsx';
import { Button } from '../ui/Button.jsx';
import { Dialog } from '../ui/Dialog.jsx';
import { SecurityFeedback } from './SecurityFeedback.jsx';
export function GoogleSecurity({ security }) {
  const config = useConfig(),
    action = useSecurityAction();
  const [open, setOpen] = useState(false),
    [message, setMessage] = useState('');
  async function run(method, body = {}) {
    try {
      await action.mutateAsync({ path: 'google-link', method, body });
      setMessage(
        method === 'POST'
          ? 'Google linked. You can use it to sign in.'
          : 'Google unlinked. Use your password to sign in.',
      );
      setOpen(false);
      action.reset();
    } catch {
      /* Show actionable provider and recent-auth feedback. */
    }
  }
  return (
    <Card as="section">
      <Stack>
        <h2>Google sign-in</h2>
        <p>
          {security.googleLinked
            ? 'Your Google account is linked.'
            : 'Link a verified Google account with the same email address.'}
        </p>
        {security.googleLinked ? (
          security.hasPassword ? (
            <Button variant="secondary" onClick={() => setOpen(true)}>
              Unlink Google
            </Button>
          ) : (
            <p>Set a password using the reset email before unlinking Google.</p>
          )
        ) : config.googleClientId ? (
          <GoogleButton
            disabled={action.isPending}
            onCredential={(credential) => run('POST', { credential })}
          />
        ) : (
          <p>
            Google sign-in is not configured on this site. You can continue using your password.
          </p>
        )}
        {!open && (
          <SecurityFeedback
            action={action}
            onConfirmed={() => setMessage('Identity confirmed. Submit your change again.')}
          />
        )}
        {message && <p role="status">{message}</p>}
        <Dialog
          open={open}
          title="Unlink Google"
          onClose={() => !action.isPending && setOpen(false)}
        >
          <Stack>
            <p>You’ll use your password the next time you sign in.</p>
            {open && (
              <SecurityFeedback
                action={action}
                onConfirmed={() => setMessage('Identity confirmed. Submit your change again.')}
              />
            )}
            <Button variant="danger" disabled={action.isPending} onClick={() => run('DELETE')}>
              {action.isPending ? 'Unlinking…' : 'Confirm unlink'}
            </Button>
          </Stack>
        </Dialog>
      </Stack>
    </Card>
  );
}
