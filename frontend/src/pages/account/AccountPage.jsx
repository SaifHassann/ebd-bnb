import { Link } from 'react-router';
import { UserRound, ShieldCheck, Bell, CreditCard, LockKeyhole } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';
import { PageContainer, PageHeader, Stack, Inline } from '../../components/layout/Layout.jsx';
import { Card } from '../../components/ui/Card.jsx';
import { Avatar } from '../../components/ui/Avatar.jsx';
export function AccountPage() {
  const { user } = useAuth();
  return (
    <PageContainer>
      <PageHeader
        eyebrow="MAKE YOURSELF AT HOME"
        title="Account"
        subtitle="Your profile, preferences and the details that keep your trips running smoothly."
      />
      <Card>
        <Inline>
          <Avatar user={user} large />
          <Stack>
            <h2>
              {user.firstName} {user.lastName}
            </h2>
            <p className="muted">{user.email}</p>
            <Link className="text-link" to={`/users/${user._id}`}>
              View public profile
            </Link>
          </Stack>
        </Inline>
      </Card>
      <div className="community-grid">
        {[
          [
            '/account/personal-info',
            'Personal info',
            'Edit your name, photo, bio, languages and home city.',
            UserRound,
          ],
          [
            '/account/login-security',
            'Login & security',
            'Check email verification, reset your password and sign out.',
            ShieldCheck,
          ],
          [
            '/account/notifications',
            'Notifications',
            'Choose your email updates and find your notification center.',
            Bell,
          ],
          [
            '/account/payments',
            'Payments & receipts',
            'Find payment details, refunds and printable receipts.',
            CreditCard,
          ],
          [
            '/account/privacy',
            'Privacy',
            'Understand what your profile shares and how stay details are protected.',
            LockKeyhole,
          ],
        ].map(([path, title, description, Icon]) => (
          <Card key={path}>
            <Stack>
              <Icon size={28} aria-hidden="true" />
              <h2>
                <Link className="text-link" to={path}>
                  {title}
                </Link>
              </h2>
              <p className="muted">{description}</p>
            </Stack>
          </Card>
        ))}
      </div>
    </PageContainer>
  );
}
