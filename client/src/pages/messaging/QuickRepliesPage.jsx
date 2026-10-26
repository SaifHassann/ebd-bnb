import { useId, useState } from 'react';
import { Link } from 'react-router';
import { toast } from 'sonner';
import { quickReplySchema, QUICK_REPLY_PLACEHOLDERS } from '@ebd/shared';
import { useMessagingRead, useMessagingAction } from '../../hooks/useMessaging.js';
import { PageContainer, PageHeader, Stack, Inline } from '../../components/layout/Layout.jsx';
import { Card } from '../../components/ui/Card.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { Input } from '../../components/ui/Input.jsx';
import { Dialog } from '../../components/ui/Dialog.jsx';
import { Pager } from '../../components/admin/AdminTools.jsx';
import { MessagingView } from '../../components/messaging/MessagingView.jsx';
function ReplyEditor({ reply, onClose }) {
  const [name, setName] = useState(reply.name ?? ''),
    [body, setBody] = useState(reply.body ?? ''),
    [error, setError] = useState(''),
    id = useId();
  const action = useMessagingAction();
  async function submit(event) {
    event.preventDefault();
    const parsed = quickReplySchema.safeParse({ name, body });
    if (!parsed.success) {
      setError(parsed.error.issues[0].message);
      return;
    }
    setError('');
    try {
      await action.mutateAsync({
        path: '/hosting/quick-replies' + (reply._id ? '/' + reply._id : ''),
        method: reply._id ? 'PATCH' : 'POST',
        body: parsed.data,
      });
      toast.success('Quick reply saved');
      onClose();
    } catch {
      /* Keep edits for retry. */
    }
  }
  return (
    <Dialog open title={reply._id ? 'Edit quick reply' : 'Create quick reply'} onClose={onClose}>
      <form className="booking-form" onSubmit={submit}>
        <Input
          label="Reply name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={80}
          required
        />
        <label htmlFor={id}>Reply text</label>
        <textarea
          id={id}
          rows={6}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          maxLength={2000}
          required
        />
        <p className="muted">
          Use only these placeholders. The actual guest and stay are previewed in the conversation
          before sending.
        </p>
        <Inline>
          {QUICK_REPLY_PLACEHOLDERS.map((key) => (
            <Button
              key={key}
              variant="secondary"
              onClick={() => setBody((value) => value + `{${key}}`)}
            >{`{${key}}`}</Button>
          ))}
        </Inline>
        {(error || action.error) && <p role="alert">{error || action.error.message}</p>}
        <Button type="submit" disabled={action.isPending}>
          Save quick reply
        </Button>
      </form>
    </Dialog>
  );
}
export function QuickRepliesPage() {
  const [page, setPage] = useState(1),
    [editing, setEditing] = useState(null),
    [deleting, setDeleting] = useState(null);
  const query = useMessagingRead('/hosting/quick-replies', { page }),
    action = useMessagingAction();
  return (
    <PageContainer>
      <PageHeader
        title="Quick replies"
        eyebrow="A PERSONAL WELCOME, EVERY TIME"
        subtitle="Save your helpful answers. Add the guest and stay details when you use them."
        actions={<Button onClick={() => setEditing({})}>Create quick reply</Button>}
      />
      <Inline>
        <Link className="text-link" to="/hosting/inbox">
          ← Inbox
        </Link>
        <Link className="text-link" to="/hosting/scheduled-messages">
          Scheduled messages
        </Link>
      </Inline>
      <MessagingView
        query={query}
        empty="Create your first quick reply for arrival tips, a warm welcome or a thoughtful goodbye."
      >
        {(result) => (
          <>
            <div className="community-grid">
              {result.data.map((reply) => (
                <Card key={reply._id} as="article">
                  <Stack>
                    <h2>{reply.name}</h2>
                    <p className="reply-body">{reply.body}</p>
                    <Inline>
                      <Button variant="secondary" onClick={() => setEditing(reply)}>
                        Edit {reply.name}
                      </Button>
                      <Button variant="ghost" onClick={() => setDeleting(reply)}>
                        Delete {reply.name}
                      </Button>
                    </Inline>
                  </Stack>
                </Card>
              ))}
            </div>
            <Pager result={result} onPage={setPage} />
          </>
        )}
      </MessagingView>
      {editing && <ReplyEditor reply={editing} onClose={() => setEditing(null)} />}
      {deleting && (
        <Dialog open title="Delete quick reply?" onClose={() => setDeleting(null)}>
          <p>
            Delete “{deleting.name}”? Existing scheduled messages keep their saved text. You can
            cancel them from Scheduled messages.
          </p>
          {action.error && <p role="alert">{action.error.message}</p>}
          <Button
            variant="danger"
            disabled={action.isPending}
            onClick={async () => {
              try {
                await action.mutateAsync({
                  path: '/hosting/quick-replies/' + deleting._id,
                  method: 'DELETE',
                });
                setDeleting(null);
                setPage(1);
                toast.success('Quick reply deleted');
              } catch {
                /* Show the API error. */
              }
            }}
          >
            Delete quick reply
          </Button>
        </Dialog>
      )}
    </PageContainer>
  );
}
