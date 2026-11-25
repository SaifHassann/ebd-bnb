import { useState } from 'react';
import { Link } from 'react-router';
import { useAuth } from '../../context/AuthContext.jsx';
import { useSecurity } from '../../hooks/useSecurity.js';
import { PageContainer, PageHeader, Stack } from '../../components/layout/Layout.jsx';
import { Card } from '../../components/ui/Card.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { QueryView } from '../../components/admin/AdminTools.jsx';
import { PasswordSecurity } from '../../components/security/PasswordSecurity.jsx';
import { GoogleSecurity } from '../../components/security/GoogleSecurity.jsx';
import { TwoFactorSecurity } from '../../components/security/TwoFactorSecurity.jsx';
import { SessionsSecurity } from '../../components/security/SessionsSecurity.jsx';
export function SecurityPage() {
  const { user, signOut, signingOut } = useAuth(),
    query = useSecurity(),
    [failure, setFailure] = useState('');
  async function leave() {
    try {
      await signOut();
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
      <Card as="section">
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
      <QueryView query={query}>
        {(security) => (
          <>
            <PasswordSecurity security={security} />
            <GoogleSecurity security={security} />
            <TwoFactorSecurity security={security} />
          </>
        )}
      </QueryView>
      <SessionsSecurity />
      <Card as="section">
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
