import { useState } from 'react';
import { totpCodeSchema, disableTwoFactorSchema } from '@ebd/shared';
import { useSecurityAction } from '../../hooks/useSecurity.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { Stack, Inline } from '../layout/Layout.jsx';
import { Card } from '../ui/Card.jsx';
import { Button } from '../ui/Button.jsx';
import { Input } from '../ui/Input.jsx';
import { Dialog } from '../ui/Dialog.jsx';
import { SecurityFeedback } from './SecurityFeedback.jsx';
import { BackupCodes } from './BackupCodes.jsx';
export function TwoFactorSecurity({ security }) {
  const { user } = useAuth(),
    action = useSecurityAction();
  const [setup, setSetup] = useState(null),
    [codes, setCodes] = useState(null),
    [code, setCode] = useState('');
  const [confirmation, setConfirmation] = useState(''),
    [password, setPassword] = useState(''),
    [error, setError] = useState(''),
    [message, setMessage] = useState('');
  async function run(path, body = {}, method = 'POST') {
    setError('');
    setMessage('');
    try {
      const result = await action.mutateAsync({ path, method, body });
      action.reset();
      if (path === '2fa/setup') {
        setSetup(result);
        setCode('');
      } else if (result?.backupCodes) {
        setCodes(result.backupCodes);
        setSetup(null);
        setCode('');
        setConfirmation('');
        setMessage(
          'Two-factor protection is enabled. Other devices were signed out when it was enabled.',
        );
      } else {
        setSetup(null);
        setCodes(null);
        setConfirmation('');
        setPassword('');
        setCode('');
        setMessage('Two-factor authentication disabled. Other devices were signed out.');
      }
    } catch {
      /* The error includes a recent-auth prompt when required. */
    }
  }
  function enable(event) {
    event.preventDefault();
    const parsed = totpCodeSchema.safeParse({ code });
    if (!parsed.success) {
      setError('Enter the six-digit code from your authenticator.');
      return;
    }
    run('2fa', parsed.data);
  }
  function confirm(event) {
    event.preventDefault();
    if (confirmation === 'regenerate') {
      run('2fa/backup-codes');
      return;
    }
    const parsed = disableTwoFactorSchema.safeParse(security.hasPassword ? { password } : { code });
    if (!parsed.success) {
      setError(parsed.error.issues[0].message);
      return;
    }
    run('2fa', parsed.data, 'DELETE');
  }
  return (
    <Card as="section">
      <Stack>
        <h2>Two-factor authentication</h2>
        <p>
          {security.twoFactorEnabled
            ? `Enabled · ${security.backupCodesRemaining} unused backup codes remaining.`
            : 'Add an authenticator code to protect your account when you sign in.'}
        </p>
        {!user.emailVerifiedAt ? (
          <p>Verify your email before setting up an authenticator.</p>
        ) : (
          <>
            {codes ? (
              <BackupCodes
                codes={codes}
                onClose={() => {
                  setCodes(null);
                  setMessage('Backup codes saved. You can regenerate them if needed.');
                }}
              />
            ) : security.twoFactorEnabled ? (
              <Inline>
                <Button
                  variant="secondary"
                  onClick={() => {
                    setConfirmation('regenerate');
                    setError('');
                  }}
                >
                  Regenerate backup codes
                </Button>
                <Button
                  variant="danger"
                  onClick={() => {
                    setConfirmation('disable');
                    setCode('');
                    setError('');
                  }}
                >
                  Disable two-factor authentication
                </Button>
              </Inline>
            ) : setup ? (
              <Stack>
                <h3>Connect your authenticator</h3>
                <p>Scan this QR code in your authenticator app. Setup expires in ten minutes.</p>
                <img
                  className="totp-qr"
                  src={setup.qrCode}
                  width="256"
                  height="256"
                  alt="Authenticator setup QR code"
                />
                <p>Or enter this setup key manually:</p>
                <code className="security-secret" data-testid="totp-secret">
                  {setup.secret}
                </code>
                <form onSubmit={enable}>
                  <Input
                    label="Authenticator code"
                    autoComplete="one-time-code"
                    inputMode="numeric"
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    maxLength={6}
                    error={error}
                    required
                  />
                  <Inline>
                    <Button type="submit" disabled={action.isPending}>
                      {action.isPending ? 'Enabling…' : 'Enable two-factor authentication'}
                    </Button>
                    <Button
                      type="button"
                      variant="secondary"
                      disabled={action.isPending}
                      onClick={() => run('2fa/setup')}
                    >
                      Restart setup
                    </Button>
                  </Inline>
                </form>
              </Stack>
            ) : (
              <Button disabled={action.isPending} onClick={() => run('2fa/setup')}>
                {action.isPending ? 'Preparing…' : 'Set up authenticator'}
              </Button>
            )}
          </>
        )}
        {!confirmation && (
          <SecurityFeedback
            action={action}
            onConfirmed={() => setMessage('Identity confirmed. Submit your change again.')}
          />
        )}
        {message && <p role="status">{message}</p>}
        <Dialog
          open={Boolean(confirmation)}
          title={
            confirmation === 'regenerate'
              ? 'Replace backup codes'
              : 'Disable two-factor authentication'
          }
          onClose={() => !action.isPending && setConfirmation('')}
        >
          <form onSubmit={confirm}>
            <p>
              {confirmation === 'regenerate'
                ? 'Every old backup code will stop working. Save the ten new codes shown after confirmation.'
                : 'This removes your authenticator and backup codes and signs out your other devices.'}
            </p>
            {confirmation === 'disable' &&
              (security.hasPassword ? (
                <Input
                  label="Current password"
                  type="password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
              ) : (
                <Input
                  label="Authenticator code"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  required
                />
              ))}
            {error && <p role="alert">{error}</p>}
            {confirmation && (
              <SecurityFeedback
                action={action}
                onConfirmed={() => setMessage('Identity confirmed. Submit your change again.')}
              />
            )}
            <Button variant="danger" type="submit" disabled={action.isPending}>
              {action.isPending ? 'Saving…' : 'Confirm'}
            </Button>
          </form>
        </Dialog>
      </Stack>
    </Card>
  );
}
