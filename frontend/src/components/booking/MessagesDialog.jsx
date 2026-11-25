import { useMessagingRead } from '../../hooks/useMessaging.js';
import { Dialog } from '../ui/Dialog.jsx';
import { MessagingView } from '../messaging/MessagingView.jsx';
import { MessageThread } from '../messaging/MessageThread.jsx';
export function MessagesDialog({ booking, onClose, host = false }) {
  const query = useMessagingRead(`/conversations/${booking.conversationId}`);
  return (
    <Dialog open onClose={onClose} title={host ? 'Message guest' : 'Message host'}>
      <p>{booking.bookedTerms.title}</p>
      <MessagingView query={query}>
        {(conversation) => <MessageThread conversation={conversation} />}
      </MessagingView>
    </Dialog>
  );
}
