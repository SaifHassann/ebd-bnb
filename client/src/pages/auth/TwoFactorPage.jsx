import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { challengeSchema } from '@ebd/shared';
import { useAuth } from '../../context/AuthContext.jsx';
import { useAuthAction } from '../../hooks/useAuthQueries.js';
import { safeRedirect } from '../../components/auth/Guards.jsx';
import { loginDestination } from '../../lib/loginDestination.js';
import { PageContainer, PageHeader, Stack } from '../../components/layout/Layout.jsx';
import { Card } from '../../components/ui/Card.jsx';
import { Input } from '../../components/ui/Input.jsx';
import { Button } from '../../components/ui/Button.jsx';
export function TwoFactorPage() {
  const { state } = useLocation(),
    navigate = useNavigate(),
    { acceptUser } = useAuth();
  const mutation = useAuthAction('challenge');
  const [code, setCode] = useState(''),
    [error, setError] = useState('');
  const invalid =
    !state?.challengeToken ||
    ['INVALID_CHALLENGE', 'CHALLENGE_LOCKED'].includes(mutation.error?.code);
  async function submit(event) {
    event.preventDefault();
    const parsed = challengeSchema.safeParse({ challengeToken: state?.challengeToken, code });
    if (!parsed.success) {
      setError('Enter a six-digit authenticator code or a backup code.');
      return;
    }
    setError('');
    try {
      const result = await mutation.mutateAsync(parsed.data);
      acceptUser(result.user);
      navigate(state.redirect ? safeRedirect(state.redirect) : loginDestination(result.user), {
        replace: true,
        state: null,
      });
    } catch {
      /* Keep the challenge visible with its error. */
    }
  }
  return (
    <PageContainer width="narrow">
      <PageHeader
        title="Confirm it’s you"
        subtitle="Use your authenticator app to finish signing in."
      />
      <Card>
        <Stack>
          {invalid ? (
            <>
              <p role="status">
                Start a new login to get a fresh, five-minute verification challenge.
              </p>
              <Link className="button button-primary" to="/login" replace>
                Back to log in
              </Link>
            </>
          ) : (
            <>
              <p>
                Enter the six-digit code from your authenticator, or one of your unused backup
                codes. Each backup code works once.
              </p>
              <form onSubmit={submit}>
                <Input
                  label="Authenticator or backup code"
                  autoComplete="one-time-code"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  error={error}
                  maxLength={19}
                  required
                />
                {mutation.error && <p role="alert">{mutation.error.message}</p>}
                <Button type="submit" disabled={mutation.isPending}>
                  {mutation.isPending ? 'Checking…' : 'Verify and log in'}
                </Button>
              </form>
              <Link className="text-link" to="/login" replace>
                Start again
              </Link>
            </>
          )}
        </Stack>
      </Card>
    </PageContainer>
  );
}
