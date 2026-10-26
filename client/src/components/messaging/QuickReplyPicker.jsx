import { useState } from 'react';
import { Link } from 'react-router';
import { useMessagingRead, useMessagingAction } from '../../hooks/useMessaging.js';
import { Dialog } from '../ui/Dialog.jsx';
import { Button } from '../ui/Button.jsx';
import { MessagingView } from './MessagingView.jsx';
import { Pager } from '../admin/AdminTools.jsx';
export function QuickReplyPicker({ conversationId, onChoose, onClose }) {
  const [page, setPage] = useState(1),
    [preview, setPreview] = useState(null);
  const query = useMessagingRead('/hosting/quick-replies', { page }),
    action = useMessagingAction();
  return (
    <Dialog open title="Choose a quick reply" onClose={onClose}>
      <MessagingView query={query} empty="Create a quick reply to reuse your welcome messages.">
        {(result) => (
          <>
            <div className="quick-reply-options">
              {result.data.map((reply) => (
                <Button
                  key={reply._id}
                  variant="secondary"
                  disabled={action.isPending}
                  onClick={async () => {
                    setPreview(null);
                    try {
                      setPreview(
                        await action.mutateAsync({
                          path: `/hosting/quick-replies/${reply._id}/preview`,
                          body: { conversationId },
                        }),
                      );
                    } catch {
                      /* Keep the picker available for retry. */
                    }
                  }}
                >
                  {reply.name}
                </Button>
              ))}
            </div>
            <Pager result={result} onPage={setPage} />
          </>
        )}
      </MessagingView>
      {action.error && <p role="alert">{action.error.message}</p>}
      {preview && (
        <div className="message-preview">
          <h3>Preview: {preview.name}</h3>
          <p>{preview.body}</p>
          <Button onClick={() => onChoose(preview.body)}>Use this reply</Button>
          <p className="muted">You can edit it before sending.</p>
        </div>
      )}
      <Link className="text-link" to="/hosting/quick-replies">
        Manage quick replies
      </Link>
    </Dialog>
  );
}
