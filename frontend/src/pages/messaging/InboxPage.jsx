import { useState } from 'react';
import { Link, useLocation, useParams } from 'react-router';
import { MessageSquare } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';
import { useMessagingRead } from '../../hooks/useMessaging.js';
import { PageContainer, PageHeader, Inline } from '../../components/layout/Layout.jsx';
import { Card } from '../../components/ui/Card.jsx';
import { Avatar } from '../../components/ui/Avatar.jsx';
import { Pager } from '../../components/admin/AdminTools.jsx';
import { MessagingView } from '../../components/messaging/MessagingView.jsx';
import { MessageThread } from '../../components/messaging/MessageThread.jsx';
import { ConversationPanel } from '../../components/messaging/ConversationPanel.jsx';
import { formatDate } from '../../lib/format.js';
export function InboxPage() {
  const { conversationId } = useParams(),
    { pathname } = useLocation(),
    { user } = useAuth();
  const base = pathname.startsWith('/hosting') ? '/hosting/inbox' : '/inbox';
  const [page, setPage] = useState(1),
    [role, setRole] = useState('all');
  const query = useMessagingRead('/conversations', { page, role });
  const detail = useMessagingRead(
    `/conversations/${conversationId}`,
    {},
    { enabled: Boolean(conversationId) },
  );
  return (
    <PageContainer className="inbox-page">
      <PageHeader
        title="Inbox"
        eyebrow="A GOOD STAY STARTS WITH HELLO"
        subtitle="All your conversations, wherever you’re headed."
        actions={
          user.roles.includes('host') && (
            <>
              <Link className="button button-secondary" to="/hosting/quick-replies">
                Quick replies
              </Link>
              <Link className="text-link" to="/hosting/scheduled-messages">
                Scheduled messages
              </Link>
            </>
          )
        }
      />
      <div className={`inbox-grid ${conversationId ? 'inbox-selected' : ''}`}>
        <Card className="conversation-list-panel" as="section">
          <h2>Conversations</h2>
          <nav className="booking-tabs" aria-label="Conversation filters">
            {[
              ['all', 'All'],
              ['guest', 'Traveling'],
              ['host', 'Hosting'],
            ].map(([key, label]) => (
              <button
                key={key}
                aria-current={role === key ? 'page' : undefined}
                onClick={() => {
                  setRole(key);
                  setPage(1);
                }}
              >
                {label}
              </button>
            ))}
          </nav>
          <MessagingView query={query}>
            {(result) => (
              <>
                <ul className="conversation-list" tabIndex={0} aria-label="Conversation list">
                  {result.data.map((c) => (
                    <li key={c._id}>
                      <Link
                        to={`${base}/${c._id}`}
                        aria-current={conversationId === c._id ? 'page' : undefined}
                        className={c.unread ? 'conversation-unread' : ''}
                      >
                        <Avatar user={c.participant} />
                        <div className="conversation-summary">
                          <Inline>
                            <strong>{c.participant?.firstName ?? 'Member'}</strong>
                            {c.unread > 0 && (
                              <span
                                className="unread-dot"
                                aria-label={`${c.unread} unread messages`}
                              />
                            )}
                          </Inline>
                          <span>{c.listing.title}</span>
                          <p>{c.lastMessagePreview || 'Start the conversation'}</p>
                          <small>
                            {formatDate(c.lastMessageAt, 'datetime')} ·{' '}
                            {c.viewerRole === 'host' ? 'Hosting' : 'Traveling'}
                          </small>
                        </div>
                      </Link>
                    </li>
                  ))}
                </ul>
                <Pager result={result} onPage={setPage} />
              </>
            )}
          </MessagingView>
        </Card>
        {conversationId ? (
          <MessagingView query={detail}>
            {(conversation) => (
              <>
                <Card className="conversation-thread-panel" as="section">
                  <Link className="text-link conversation-back" to={base}>
                    ← All conversations
                  </Link>
                  <div className="conversation-heading">
                    <Avatar user={conversation.participant} />
                    <div>
                      <h2>{conversation.participant?.firstName ?? 'Member'}</h2>
                      <p className="muted">{conversation.listing.title}</p>
                    </div>
                  </div>
                  <MessageThread key={conversation._id} conversation={conversation} />
                </Card>
                <ConversationPanel key={conversation._id} conversation={conversation} />
              </>
            )}
          </MessagingView>
        ) : (
          <Card className="inbox-welcome">
            <MessageSquare size={40} aria-hidden="true" />
            <h2>A little hello goes a long way</h2>
            <p>Choose a conversation to plan an arrival, ask a question or share a local tip.</p>
            <Link className="text-link" to="/">
              Explore stays
            </Link>
          </Card>
        )}
      </div>
    </PageContainer>
  );
}
