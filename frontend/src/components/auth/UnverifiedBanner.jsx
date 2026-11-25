import { useAuth } from '../../context/AuthContext.jsx';
import { useAuthAction } from '../../hooks/useAuthQueries.js';
import { useCountdown } from '../../hooks/useCountdown.js';
import { Button } from '../ui/Button.jsx';
export function UnverifiedBanner() {
  const { user } = useAuth();
  const resend = useAuthAction('resend');
  const [seconds, start] = useCountdown();
  if (!user || user.emailVerifiedAt) return null;
  const send = async () => {
    try {
      const result = await resend.mutateAsync();
      start(result.retryAfter);
    } catch (error) {
      if (error.retryAfter) start(error.retryAfter);
    }
  };
  return (
    <aside className="verification-banner" aria-label="Email verification">
      <div>
        <strong>Verify your email</strong>
        <p>Check the inbox for {user.email} to unlock hosting and booking.</p>
        {resend.isSuccess && <p role="status">Verification email sent.</p>}
        {resend.error && <p role="alert">{resend.error.message}</p>}
      </div>
      <Button variant="secondary" onClick={send} disabled={resend.isPending || seconds > 0}>
        {seconds > 0 ? `Resend in ${seconds}s` : resend.isPending ? 'Sending…' : 'Resend email'}
      </Button>
    </aside>
  );
}
