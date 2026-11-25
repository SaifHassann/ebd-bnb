import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { useSecurity } from '../../hooks/useSecurity.js';
import { deleteAccount, downloadAccount } from '../../services/profileService.js';
import { Card } from '../ui/Card.jsx';
import { Button } from '../ui/Button.jsx';
import { Input } from '../ui/Input.jsx';
import { Dialog } from '../ui/Dialog.jsx';
import { Stack, Inline } from '../layout/Layout.jsx';
import { QueryView } from '../admin/AdminTools.jsx';
import { GoogleButton } from '../auth/GoogleButton.jsx';

function DeleteAccount({ onClose }) {
  const security = useSecurity();
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const action = useMutation({
    mutationFn: deleteAccount,
    gcTime: 0,
    // End the authenticated document even when socket revocation has already redirected its route.
    onSuccess() {
      window.location.replace('/');
    },
  });
  function submit(credentials) {
    action.mutate({ ...credentials, ...(code ? { code } : {}) });
  }
  return (
    <Dialog open title="Permanently delete account" onClose={() => !action.isPending && onClose()}>
      <QueryView query={security}>
        {(account) => (
          <Stack>
            <p>
              Your profile and sign-in details will be erased, your listings unlisted and your
              devices signed out. Published reviews will show “Former user”. This is permanent.
            </p>
            {account.twoFactorEnabled && (
              <Input
                label="Authenticator or backup code"
                autoComplete="one-time-code"
                value={code}
                onChange={(e) => setCode(e.target.value)}
              />
            )}
            {account.hasPassword ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  submit({ password });
                }}
              >
                <Stack>
                  <Input
                    type="password"
                    label="Current password"
                    required
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                  <Button variant="danger" type="submit" disabled={action.isPending}>
                    Permanently delete my account
                  </Button>
                </Stack>
              </form>
            ) : (
              <GoogleButton
                disabled={action.isPending}
                onCredential={(credential) => submit({ credential })}
              />
            )}
            {action.isError && <p role="alert">{action.error.message}</p>}
            <Button variant="secondary" onClick={onClose} disabled={action.isPending}>
              Keep account
            </Button>
          </Stack>
        )}
      </QueryView>
    </Dialog>
  );
}
export function PrivacyActions() {
  const [deleting, setDeleting] = useState(false);
  const download = useMutation({ mutationFn: downloadAccount });
  return (
    <Card>
      <Stack>
        <h2>Your account data</h2>
        <p>
          Download a JSON copy of your profile, listings, reservations, reviews and conversations.
          You can delete your account after your confirmed stays have ended or been cancelled.
        </p>
        <Inline>
          <Button
            variant="secondary"
            disabled={download.isPending}
            onClick={() => download.mutate()}
          >
            Download my data
          </Button>
          <Button variant="danger" onClick={() => setDeleting(true)}>
            Delete account
          </Button>
        </Inline>
        {download.isSuccess && <p role="status">Your account data download has started.</p>}
        {download.isError && <p role="alert">{download.error.message}</p>}
        {deleting && <DeleteAccount onClose={() => setDeleting(false)} />}
      </Stack>
    </Card>
  );
}
