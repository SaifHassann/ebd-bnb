import { useEffect, useId, useRef, useState } from 'react';
import { messageSchema } from '@ebd/shared';
import { useConversationTyping } from '../../hooks/useConversationTyping.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useUnread } from '../../context/UnreadContext.jsx';
import { useMessagingRead, useMessagingAction } from '../../hooks/useMessaging.js';
import { formatDate } from '../../lib/format.js';
import { Button } from '../ui/Button.jsx';
import { Inline } from '../layout/Layout.jsx';
import { ReportButton } from '../booking/ReportDialog.jsx';
import { MessagingView } from './MessagingView.jsx';
import { QuickReplyPicker } from './QuickReplyPicker.jsx';
export function MessageThread({ conversation }) {
  const { user } = useAuth(),
    { socketRef } = useUnread(),
    fieldId = useId();
  const [text, setText] = useState(''),
    [before, setBefore] = useState(''),
    [validation, setValidation] = useState(''),
    [picker, setPicker] = useState(false);
  const historyRef = useRef(null),
    followLatest = useRef(true);
  const path = `/conversations/${conversation._id}/messages`;
  const query = useMessagingRead(path, { before }),
    action = useMessagingAction();
  const { mutate: markRead } = useMessagingAction();
  const unread =
    query.data?.data.some((m) => m.kind === 'text' && m.senderId !== user._id && !m.readAt) ||
    conversation.unread > 0;
  const latestId = query.data?.data.at(-1)?._id;
  useEffect(() => {
    if (!before && followLatest.current && historyRef.current)
      historyRef.current.scrollTop = historyRef.current.scrollHeight;
  }, [latestId, before]);
  const { peerTyping, signalTyping } = useConversationTyping(socketRef, conversation._id, user._id);
  useEffect(() => {
    if (!unread) return;
    const read = () => {
      if (document.visibilityState === 'visible')
        markRead({ path: `/conversations/${conversation._id}/read` });
    };
    read();
    document.addEventListener('visibilitychange', read);
    window.addEventListener('focus', read);
    return () => {
      document.removeEventListener('visibilitychange', read);
      window.removeEventListener('focus', read);
    };
  }, [conversation._id, unread, latestId, markRead]);
  async function submit(event) {
    event.preventDefault();
    const parsed = messageSchema.safeParse({ body: text });
    if (!parsed.success) {
      setValidation(parsed.error.issues[0].message);
      return;
    }
    setValidation('');
    signalTyping(false);
    followLatest.current = true;
    try {
      await action.mutateAsync({ path, body: parsed.data });
      setText('');
      setBefore('');
    } catch {
      /* Retain the draft for retry. */
    }
  }
  return (
    <div className="message-thread">
      {!conversation.contactAllowed && (
        <p className="messaging-notice">
          Contact details are hidden until a booking is confirmed. You can plan your stay here.
        </p>
      )}
      <MessagingView query={query} empty="Start the conversation below.">
        {(result) => (
          <>
            <Inline>
              {result.nextCursor && (
                <Button variant="secondary" onClick={() => setBefore(result.nextCursor)}>
                  Older messages
                </Button>
              )}
              {before && (
                <Button variant="secondary" onClick={() => setBefore('')}>
                  Latest messages
                </Button>
              )}
            </Inline>
            <ol
              ref={historyRef}
              tabIndex={0}
              onScroll={(e) => {
                const node = e.currentTarget;
                followLatest.current = node.scrollHeight - node.scrollTop - node.clientHeight < 64;
              }}
              className="reservation-messages"
              aria-label="Conversation messages"
            >
              {result.data.map((m) => (
                <li
                  key={m._id}
                  className={
                    m.kind === 'system'
                      ? 'system-message'
                      : m.senderId === user._id
                        ? 'own-message'
                        : ''
                  }
                >
                  <small>
                    {m.kind === 'system'
                      ? 'Reservation update'
                      : m.senderId === user._id
                        ? 'You'
                        : (conversation.participant?.firstName ?? 'Member')}{' '}
                    · {formatDate(m.createdAt, 'datetime')}
                  </small>
                  <p>{m.body}</p>
                  {m.kind === 'text' && m.senderId === user._id && m.readAt && (
                    <small className="message-seen">Seen</small>
                  )}
                  {m.kind === 'text' && m.senderId !== user._id && (
                    <ReportButton
                      title="Report message"
                      targetType="message"
                      targetId={m._id}
                      bookingId={conversation.booking?._id}
                    />
                  )}
                </li>
              ))}
            </ol>
          </>
        )}
      </MessagingView>
      <span role="status" aria-live="polite">
        {peerTyping ? 'The other participant is typing…' : ''}
      </span>
      {user.emailVerifiedAt ? (
        <form className="booking-form message-composer" onSubmit={submit}>
          <label htmlFor={fieldId}>Your message</label>
          <textarea
            id={fieldId}
            rows={3}
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              signalTyping(Boolean(e.target.value.trim()));
            }}
            onBlur={() => signalTyping(false)}
            maxLength={2000}
            required
            placeholder="Make yourself at home. Say hello…"
          />
          {(validation || action.error) && <p role="alert">{validation || action.error.message}</p>}
          <Inline>
            <Button type="submit" disabled={action.isPending}>
              {action.isPending ? 'Sending…' : 'Send message'}
            </Button>
            {conversation.viewerRole === 'host' && user.roles.includes('host') && (
              <Button type="button" variant="secondary" onClick={() => setPicker(true)}>
                Quick reply
              </Button>
            )}
          </Inline>
        </form>
      ) : (
        <p>Verify your email to send a message.</p>
      )}
      {picker && (
        <QuickReplyPicker
          conversationId={conversation._id}
          onClose={() => setPicker(false)}
          onChoose={(body) => {
            setText(body);
            setPicker(false);
          }}
        />
      )}
    </div>
  );
}
