import { useState } from 'react';
import { changePasswordSchema, passwordIssues } from '@ebd/shared';
import { useAuth } from '../../context/AuthContext.jsx';
import { useAuthAction } from '../../hooks/useAuthQueries.js';
import { useSecurityAction } from '../../hooks/useSecurity.js';
import { Card } from '../ui/Card.jsx';
import { Stack } from '../layout/Layout.jsx';
import { Input } from '../ui/Input.jsx';
import { Button } from '../ui/Button.jsx';
import { SecurityFeedback } from './SecurityFeedback.jsx';
export function PasswordSecurity({ security }) {
  const { user } = useAuth(),
    action = useSecurityAction(),
    reset = useAuthAction('requestReset');
  const [currentPassword, setCurrentPassword] = useState(''),
    [password, setPassword] = useState(''),
    [error, setError] = useState(''),
    [message, setMessage] = useState('');
  async function submit(event) {
    event.preventDefault();
    setMessage('');
    const parsed = changePasswordSchema.safeParse({ currentPassword, password });
    const issues = passwordIssues(password, user.email);
    if (!parsed.success || issues.length) {
      setError(issues[0] || parsed.error.issues[0].message);
      return;
    }
    setError('');
    try {
      const result = await action.mutateAsync({
        path: 'password',
        method: 'PATCH',
        body: parsed.data,
      });
      setMessage(result.message);
      setCurrentPassword('');
      setPassword('');
      action.reset();
    } catch {
      /* Preserve fields and show validation/recent-auth feedback. */
    }
  }
  return (
    <Card as="section">
      <Stack>
        <h2>Password</h2>
        {security.hasPassword ? (
          <form onSubmit={submit}>
            <p>Changing your password signs out every other device.</p>
            <Input
              label="Current password"
              type="password"
              autoComplete="current-password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              required
            />
            <Input
              label="New password"
              type="password"
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              hint="Use at least 10 characters. Avoid common passwords and your email name."
              error={error}
              required
            />
            <SecurityFeedback
              action={action}
              onConfirmed={() => setMessage('Identity confirmed. Submit your change again.')}
            />
            <Button type="submit" disabled={action.isPending}>
              {action.isPending ? 'Saving…' : 'Change password'}
            </Button>
          </form>
        ) : (
          <p>
            You use Google to sign in. Set your first password using a reset link sent to your
            email.
          </p>
        )}
        {message && <p role="status">{message}</p>}
        <p>
          A password-reset email also lets you recover access. Completing the reset signs out every
          device.
        </p>
        <Button
          variant="secondary"
          disabled={reset.isPending}
          onClick={() => reset.mutate({ email: user.email })}
        >
          {reset.isPending ? 'Sending…' : 'Send password reset email'}
        </Button>
        {reset.isSuccess && <p role="status">Check your inbox for the password-reset link.</p>}
        {reset.error && <p role="alert">{reset.error.message}</p>}
      </Stack>
    </Card>
  );
}
