import { MailCheck } from 'lucide-react';
import { PageHeader, PageContainer } from '../../components/layout/Layout.jsx';
import { useSearchParams, useNavigate, Link } from 'react-router';
import { tokenSchema } from '@ebd/shared';
import { useAuthAction } from '../../hooks/useAuthQueries.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { safeRedirect } from '../../components/auth/Guards.jsx';
import { Button } from '../../components/ui/Button.jsx';
export function VerifyEmailPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const token = params.get('token');
  const valid = tokenSchema.safeParse(token).success;
  const verify = useAuthAction('verify');
  const { acceptUser } = useAuth();
  const confirm = async () => {
    try {
      const result = await verify.mutateAsync({
        token,
      });
      if (result.twoFactorRequired) {
        acceptUser(null);
        navigate('/login/2fa', {
          state: {
            challengeToken: result.challengeToken,
            redirect: safeRedirect(sessionStorage.getItem('ebd-return-to')),
          },
          replace: true,
        });
      } else acceptUser(result.user);
    } catch {
      /* The mutation state renders the actionable error below. */
    }
  };
  return (
    <PageContainer className="content-page narrow" width="narrow">
      <MailCheck className="state-icon" size={40} aria-hidden="true" />
      <PageHeader eyebrow={<>EMAIL VERIFICATION</>}>
        {verify.isSuccess ? 'You’re verified and signed in' : 'Confirm your email'}
      </PageHeader>
      {verify.isSuccess ? (
        <>
          <p>You can now create listings and use your account.</p>
          <Link
            className="button button-primary"
            to={safeRedirect(sessionStorage.getItem('ebd-return-to'))}
          >
            Continue
          </Link>
          <Link className="text-link" to="/hosting/listings">
            My listings
          </Link>
        </>
      ) : !valid ? (
        <>
          <p role="alert">This link is invalid or missing a token.</p>
          <Link className="text-link" to="/login">
            Log in to request a new email
          </Link>
        </>
      ) : (
        <>
          <p>
            Confirm this email address to finish signing up. You’ll be signed in on this device.
          </p>
          {verify.error && (
            <p role="alert" className="field-error">
              {verify.error.message}
            </p>
          )}
          <Button onClick={confirm} disabled={verify.isPending}>
            {verify.isPending ? 'Verifying…' : 'Verify email'}
          </Button>
          {verify.error && (
            <Link className="text-link" to="/login">
              Log in to resend verification
            </Link>
          )}
        </>
      )}
    </PageContainer>
  );
}
