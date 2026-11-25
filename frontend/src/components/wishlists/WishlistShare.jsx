import { useState } from 'react';
import { useQueryClient, useMutation } from '@tanstack/react-query';
import { changeShare } from '../../services/wishlistService.js';
import { Button } from '../ui/Button.jsx';
import { Input } from '../ui/Input.jsx';
import { Inline, Stack } from '../layout/Layout.jsx';
export function WishlistShare({ list }) {
  const client = useQueryClient();
  const [url, setUrl] = useState('');
  const [message, setMessage] = useState('');
  const mutation = useMutation({
    mutationFn: changeShare,
    onSuccess(result) {
      setUrl(result ? new URL(result.path, location.origin).href : '');
      setMessage(
        result
          ? 'Link ready. Anyone with this link can view available stays.'
          : 'Sharing is off. The previous link has expired.',
      );
      client.invalidateQueries({ queryKey: ['wishlist'] });
    },
  });
  function activate(enable) {
    setMessage('');
    mutation.mutate({ id: list._id, enable });
  }
  return (
    <Stack>
      <h2>Share this wishlist</h2>
      <Inline>
        <Button variant="secondary" disabled={mutation.isPending} onClick={() => activate(true)}>
          {list.sharingEnabled ? 'Replace share link' : 'Create share link'}
        </Button>
        {list.sharingEnabled && (
          <Button variant="ghost" disabled={mutation.isPending} onClick={() => activate(false)}>
            Stop sharing
          </Button>
        )}
      </Inline>
      {url && (
        <>
          <Input
            label="Read-only share link"
            value={url}
            readOnly
            onFocus={(e) => e.target.select()}
          />
          <Inline>
            <Button
              variant="secondary"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(url);
                  setMessage('Share link copied.');
                } catch {
                  setMessage('Select the share link and copy it.');
                }
              }}
            >
              Copy link
            </Button>
            <a className="text-link" href={url}>
              Open shared wishlist
            </a>
          </Inline>
        </>
      )}
      {message && <p role="status">{message}</p>}
      {mutation.error && <p role="alert">{mutation.error.message}</p>}
    </Stack>
  );
}
