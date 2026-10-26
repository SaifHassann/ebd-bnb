import { createPortal } from 'react-dom';
import { useState } from 'react';
import { reauthenticationSchema } from '@ebd/shared';
import { useSecurity, useSecurityAction } from '../../hooks/useSecurity.js';
import { QueryView } from '../admin/AdminTools.jsx';
import { Dialog } from '../ui/Dialog.jsx';
import { Input } from '../ui/Input.jsx';
import { Button } from '../ui/Button.jsx';
import { Stack } from '../layout/Layout.jsx';
import { GoogleButton } from './GoogleButton.jsx';
export function RecentAuthenticationPrompt({ onConfirmed }) {
  const [open, setOpen] = useState(true),
    [password, setPassword] = useState(''),
    [code, setCode] = useState(''),
    [error, setError] = useState('');
  const query = useSecurity(),
    action = useSecurityAction();
  async function confirm(credentials) {
    const parsed = reauthenticationSchema.safeParse({ ...credentials, ...(code ? { code } : {}) });
    if (!parsed.success) {
      setError(parsed.error.issues[0].message);
      return;
    }
    setError('');
    try {
      await action.mutateAsync({ path: 'reauthentication', body: parsed.data });
      setOpen(false);
      onConfirmed();
    } catch {
      /* Keep entered fields until verification succeeds. */
    }
  }
  return (
    <>
      <Button type="button" variant="secondary" onClick={() => setOpen(true)}>
        Confirm your identity
      </Button>
      {createPortal(
        <Dialog
          open={open}
          title="Confirm your identity"
          onClose={() => !action.isPending && setOpen(false)}
        >
          <QueryView query={query}>
            {(security) => (
              <Stack>
                <p>
                  For your security, confirm your identity before continuing. Then submit your
                  change again.
                </p>
                {security.twoFactorEnabled && (
                  <Input
                    label="Authenticator or backup code"
                    autoComplete="one-time-code"
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    maxLength={19}
                  />
                )}
                {security.hasPassword && (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      confirm({ password });
                    }}
                  >
                    <Input
                      label="Password"
                      type="password"
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                    />
                    <Button type="submit" disabled={action.isPending}>
                      {action.isPending ? 'Checking…' : 'Confirm identity'}
                    </Button>
                  </form>
                )}
                {security.googleLinked && (
                  <GoogleButton
                    disabled={action.isPending}
                    onCredential={(credential) => confirm({ credential })}
                  />
                )}
                {(error || action.error) && <p role="alert">{error || action.error.message}</p>}
              </Stack>
            )}
          </QueryView>
        </Dialog>,
        document.body,
      )}
    </>
  );
}
