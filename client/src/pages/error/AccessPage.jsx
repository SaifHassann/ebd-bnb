import { Link, useLocation } from 'react-router';
export function AccessPage() {
  const verify = useLocation().pathname === '/verify-required';
  return (
    <section className="content-page narrow">
      <p className="eyebrow">ACCOUNT ACCESS</p>
      <h1>{verify ? 'Verify your email to continue' : 'Access restricted'}</h1>
      <p>
        {verify
          ? 'Open your verification email or use Resend email above to unlock booking and hosting. Continue after verification to return to your trip.'
          : 'Your account does not have access to this page.'}
      </p>
      <Link className="text-link" to="/">
        Back to explore
      </Link>
    </section>
  );
}
