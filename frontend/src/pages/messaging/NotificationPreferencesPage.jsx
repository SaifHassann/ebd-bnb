import { useState } from 'react';
import { Link } from 'react-router';
import { toast } from 'sonner';
import { ShieldCheck } from 'lucide-react';
import { useMessagingRead, useMessagingAction } from '../../hooks/useMessaging.js';
import { PageContainer, PageHeader, Stack, Inline } from '../../components/layout/Layout.jsx';
import { Card } from '../../components/ui/Card.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { MessagingView } from '../../components/messaging/MessagingView.jsx';
function PreferencesForm({ preferences }) {
  const [values, setValues] = useState(preferences),
    action = useMessagingAction();
  return (
    <form
      className="booking-form"
      onSubmit={async (e) => {
        e.preventDefault();
        try {
          await action.mutateAsync({
            path: '/users/me/notification-preferences',
            method: 'PATCH',
            body: values,
          });
          toast.success('Notification preferences saved');
        } catch {
          /* Keep choices for retry. */
        }
      }}
    >
      <Card>
        <Stack>
          <h2>Email updates</h2>
          {[
            [
              'booking',
              'Booking updates',
              'Requests, confirmations, cancellations and payment updates.',
            ],
            [
              'messages',
              'Messages',
              'Email when you are offline, at most once per conversation every 15 minutes.',
            ],
            ['reviews', 'Reviews', 'Updates when reviews are received or published.'],
          ].map(([key, title, description]) => (
            <label className="notification-preference" key={key}>
              <span>
                <strong>{title}</strong>
                <span className="muted">{description}</span>
              </span>
              <input
                type="checkbox"
                checked={values[key]}
                onChange={(e) => setValues({ ...values, [key]: e.target.checked })}
              />
            </label>
          ))}
        </Stack>
      </Card>
      <Card>
        <Stack>
          <Inline>
            <ShieldCheck size={24} aria-hidden="true" />
            <h2>Security updates</h2>
          </Inline>
          <p>
            Always on. We’ll email you about password changes and important account activity to help
            keep your account safe.
          </p>
          <p className="muted">In-app notifications stay on so you can always find your updates.</p>
        </Stack>
      </Card>
      {action.error && <p role="alert">{action.error.message}</p>}
      <Button type="submit" disabled={action.isPending}>
        {action.isPending ? 'Saving…' : 'Save preferences'}
      </Button>
    </form>
  );
}
export function NotificationPreferencesPage() {
  const query = useMessagingRead('/users/me/notification-preferences');
  return (
    <PageContainer width="narrow">
      <PageHeader
        title="Notification preferences"
        eyebrow="STAY IN THE LOOP, YOUR WAY"
        subtitle="Choose which updates arrive in your email inbox."
      />
      <Inline>
        <Link className="text-link" to="/account">
          ← Account
        </Link>
        <Link className="text-link" to="/notifications">
          View notifications
        </Link>
      </Inline>
      <MessagingView query={query}>
        {(preferences) => (
          <PreferencesForm key={JSON.stringify(preferences)} preferences={preferences} />
        )}
      </MessagingView>
    </PageContainer>
  );
}
