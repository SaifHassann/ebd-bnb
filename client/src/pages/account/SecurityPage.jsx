import { useState } from 'react';
import { Link } from 'react-router';
import { useAuth } from '../../context/AuthContext.jsx';
import { useAuthAction } from '../../hooks/useAuthQueries.js';
import { PageContainer, PageHeader, Stack } from '../../components/layout/Layout.jsx';
import { Card } from '../../components/ui/Card.jsx';
import { Button } from '../../components/ui/Button.jsx';
export function SecurityPage() {
  const { user, signOut, signingOut } = useAuth(),
    reset = useAuthAction('requestReset'),
    [failure, setFailure] = useState('');
  async function leave() {
    try {
      await signOut();
      // The auth guard owns the login redirect and preserves this return destination.
    } catch (error) {
      setFailure(error.message);
    }
  }
  return (
    <PageContainer width="narrow">
      <Link className="text-link" to="/account">
        ← Account
      </Link>
      <PageHeader title="Login & security" subtitle="Keep access to your account in your hands." />
      <Card>
        <Stack>
          <h2>Email & verification</h2>
          <p>{user.email}</p>
          <p>
            {user.emailVerifiedAt
              ? 'Your email is verified.'
              : 'Your email is not verified. Use the verification banner above to resend your link.'}
          </p>
        </Stack>
      </Card>
      <Card>
        <Stack>
          <h2>Password</h2>
          <p>
            We’ll email you a single-use link to choose a new password. The link expires after 30
            minutes. Completing the reset signs out every device.
          </p>
          {reset.isSuccess ? (
            <p role="status">Check your inbox for the password-reset link.</p>
          ) : (
            <Button disabled={reset.isPending} onClick={() => reset.mutate({ email: user.email })}>
              {reset.isPending ? 'Sending…' : 'Send password reset email'}
            </Button>
          )}
          {reset.error && <p role="alert">{reset.error.message}</p>}
        </Stack>
      </Card>
      <Card>
        <Stack>
          <h2>This session</h2>
          <p>Sign out when you finish using a shared device.</p>
          <Button variant="secondary" disabled={signingOut} onClick={leave}>
            {signingOut ? 'Signing out…' : 'Sign out of this device'}
          </Button>
          {failure && <p role="alert">{failure}</p>}
        </Stack>
      </Card>
    </PageContainer>
  );
}
