import { PrivacyActions } from '../../components/security/PrivacyActions.jsx';
import { Link } from 'react-router';
import { PageContainer, PageHeader, Stack } from '../../components/layout/Layout.jsx';
import { Card } from '../../components/ui/Card.jsx';
export function PrivacyPage() {
  return (
    <PageContainer width="narrow">
      <Link className="text-link" to="/account">
        ← Account
      </Link>
      <PageHeader title="Privacy" subtitle="Know what you share when you use ebd bn'b." />
      <PrivacyActions />
      {[
        [
          'Your public profile',
          'Your name, profile photo, bio, languages, home city, joined year and email-verification badge are visible to visitors. Published reviews and active host listings also appear on your profile. Your email address and account security details are excluded from public profiles.',
        ],
        [
          'Saved stays',
          'Wishlists start private. Anyone you give a share link can view the available stays. Only you can edit the list or turn off the link.',
        ],
        [
          'Locations & arrival details',
          'Visitors see an approximate area for a stay. The exact booked address and current arrival guide are available to the host, authorized administrators and the currently confirmed guest. Former and cancelled guests do not retain access to private arrival details.',
        ],
        [
          'Reviews',
          'A review stays private to its author until both sides submit, or until 14 days after checkout. Published reviews and host responses are public. Keep contact details and other private information out of your comments.',
        ],
        [
          'Messages & support',
          'Only the guest and host in a reservation conversation can read it. Before confirmation, contact information in messages is masked. Reports are shared with support and may include relevant reservation context.',
        ],
        [
          'This university demonstration',
          'The simulated payment form accepts only its documented test numbers. Card data is not stored or logged. Development email appears in a visibly labelled local mailbox, so use demo information when exploring that mode.',
        ],
      ].map(([title, copy]) => (
        <Card key={title}>
          <Stack>
            <h2>{title}</h2>
            <p>{copy}</p>
          </Stack>
        </Card>
      ))}
      <Link className="button button-secondary" to="/account/personal-info">
        Manage public profile details
      </Link>
    </PageContainer>
  );
}
