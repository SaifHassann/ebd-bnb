import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { toast } from 'sonner';
import { useMessagingRead, useMessagingAction } from '../../hooks/useMessaging.js';
import { formatDate } from '../../lib/format.js';
import { PageContainer, PageHeader, Stack, Inline } from '../../components/layout/Layout.jsx';
import { Card } from '../../components/ui/Card.jsx';
import { Badge } from '../../components/ui/Badge.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { Dialog } from '../../components/ui/Dialog.jsx';
import { Pager } from '../../components/admin/AdminTools.jsx';
import { MessagingView } from '../../components/messaging/MessagingView.jsx';
export function ScheduledMessagesPage() {
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') === 'history' ? 'history' : 'upcoming';
  const [page, setPage] = useState(1),
    [cancel, setCancel] = useState(null);
  const query = useMessagingRead('/hosting/scheduled-messages', { tab, page }),
    action = useMessagingAction();
  return (
    <PageContainer width="narrow">
      <PageHeader
        title="Scheduled messages"
        eyebrow="READY FOR THEIR ARRIVAL"
        subtitle="Review upcoming messages or check what has already been sent. Schedule a reply from a confirmed reservation’s conversation."
      />
      <Inline>
        <Link className="text-link" to="/hosting/inbox">
          ← Inbox
        </Link>
        <Link className="text-link" to="/hosting/quick-replies">
          Quick replies
        </Link>
      </Inline>
      <nav className="booking-tabs" aria-label="Scheduled message filters">
        {['upcoming', 'history'].map((value) => (
          <button
            key={value}
            aria-current={tab === value ? 'page' : undefined}
            onClick={() => {
              setParams(value === 'history' ? { tab: 'history' } : {});
              setPage(1);
            }}
          >
            {value === 'upcoming' ? 'Upcoming' : 'History'}
          </button>
        ))}
      </nav>
      <MessagingView
        query={query}
        empty={
          tab === 'upcoming'
            ? 'No upcoming messages. Open a confirmed reservation in your inbox to schedule one.'
            : 'Sent, cancelled and suppressed messages will appear here.'
        }
      >
        {(result) => (
          <>
            <Stack>
              {result.data.map((row) => (
                <Card as="article" key={row._id}>
                  <Stack>
                    <Inline>
                      <Badge>{row.status === 'pending' ? 'Scheduled' : row.status}</Badge>
                      <strong>{formatDate(row.scheduledFor, 'datetime')}</strong>
                    </Inline>
                    <h2>{row.name}</h2>
                    <p>
                      {row.listingTitle} · {row.bookingCode}
                    </p>
                    <p className="reply-body">{row.body}</p>
                    {row.status === 'suppressed' && (
                      <p className="muted">
                        Not sent because the reservation or a participant was no longer eligible.
                      </p>
                    )}
                    <Inline>
                      <Link className="text-link" to={`/hosting/inbox/${row.conversationId}`}>
                        Open conversation
                      </Link>
                      {row.status === 'pending' && (
                        <Button variant="secondary" onClick={() => setCancel(row)}>
                          Cancel scheduled message
                        </Button>
                      )}
                    </Inline>
                  </Stack>
                </Card>
              ))}
            </Stack>
            <Pager result={result} onPage={setPage} />
          </>
        )}
      </MessagingView>
      {cancel && (
        <Dialog open title="Cancel scheduled message?" onClose={() => setCancel(null)}>
          <p>“{cancel.name}” will not be sent. Your reservation stays the same.</p>
          {action.error && <p role="alert">{action.error.message}</p>}
          <Button
            variant="danger"
            disabled={action.isPending}
            onClick={async () => {
              try {
                await action.mutateAsync({
                  path: '/hosting/scheduled-messages/' + cancel._id,
                  method: 'DELETE',
                });
                setCancel(null);
                setPage(1);
                toast.success('Scheduled message cancelled');
              } catch {
                /* Show the API error. */
              }
            }}
          >
            Confirm cancellation
          </Button>
        </Dialog>
      )}
    </PageContainer>
  );
}
