import { ShieldCheck } from 'lucide-react';
import { PageHeader, PageContainer } from '../../components/layout/Layout.jsx';
import { Link, useLocation } from 'react-router';
export function AccessPage() {
  const verify = useLocation().pathname === '/verify-required';
  return (
    <PageContainer className="content-page narrow" width="narrow">
      <ShieldCheck className="state-icon" size={40} aria-hidden="true" />
      <PageHeader
        eyebrow={<>ACCOUNT ACCESS</>}
        subtitle={
          <>
            {verify
              ? 'Open your verification email or use Resend email above to unlock booking and hosting. Continue after verification to return to your trip.'
              : 'Your account does not have access to this page.'}
          </>
        }
      >
        {verify ? 'Verify your email to continue' : 'Access restricted'}
      </PageHeader>

      <Link className="text-link" to="/">
        Back to explore
      </Link>
    </PageContainer>
  );
}
