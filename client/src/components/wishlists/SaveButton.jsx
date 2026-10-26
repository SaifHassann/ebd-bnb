import { useState } from 'react';
import { Link, useLocation } from 'react-router';
import { Heart } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../../context/AuthContext.jsx';
import { useWishlists, useWishlistAction, useWishlistBusy } from '../../hooks/useWishlists.js';
import { Dialog } from '../ui/Dialog.jsx';
import { Button } from '../ui/Button.jsx';
import { QueryState } from '../ui/QueryState.jsx';
import { Stack, Inline } from '../layout/Layout.jsx';
import { WishlistForm } from './WishlistForm.jsx';
import { formatCount } from '../../lib/format.js';
export function SaveButton({ listing, compact = false }) {
  const { user } = useAuth(),
    location = useLocation(),
    query = useWishlists(),
    action = useWishlistAction(),
    busy = useWishlistBusy();
  const [open, setOpen] = useState(false),
    [create, setCreate] = useState(false);
  const saved = query.data?.some((list) => list.listingIds.includes(listing._id)) ?? false;
  async function toggle(list, add) {
    try {
      await action.mutateAsync({
        id: list._id,
        listingId: listing._id,
        listing,
        method: add ? 'PUT' : 'DELETE',
      });
      toast.success(add ? `Saved to ${list.name}` : `Removed from ${list.name}`);
    } catch {
      /* The shared optimistic state rolls back and the dialog shows the error. */
    }
  }
  return (
    <>
      <button
        type="button"
        className={compact ? 'wishlist-heart' : 'button button-secondary'}
        aria-label={`Save ${listing.title} to wishlist`}
        aria-pressed={saved}
        onClick={() => setOpen(true)}
      >
        <Heart size={20} fill={saved ? 'currentColor' : 'none'} aria-hidden="true" />
        {!compact && (saved ? 'Saved' : 'Save')}
      </button>
      {open && (
        <Dialog open title="Save to wishlist" onClose={() => !busy && setOpen(false)}>
          {!user ? (
            <Stack>
              <p>Log in to keep your favourite stays together.</p>
              <Link
                className="button button-primary"
                to={`/login?redirect=${encodeURIComponent(location.pathname + location.search)}`}
              >
                Log in to save
              </Link>
            </Stack>
          ) : (
            <Stack>
              <p>{listing.title}</p>
              <QueryState query={query}>
                {(lists) => (
                  <Stack>
                    {lists.length ? (
                      lists.map((list) => (
                        <Inline key={list._id} className="wishlist-option">
                          <div>
                            <strong>{list.name}</strong>
                            <p className="muted">{formatCount(list.count, 'saved stay')}</p>
                          </div>
                          <Button
                            variant={
                              list.listingIds.includes(listing._id) ? 'secondary' : 'primary'
                            }
                            disabled={busy}
                            onClick={() => toggle(list, !list.listingIds.includes(listing._id))}
                          >
                            {list.listingIds.includes(listing._id)
                              ? `Remove from ${list.name}`
                              : `Save to ${list.name}`}
                          </Button>
                        </Inline>
                      ))
                    ) : (
                      <p>Create your first wishlist to save this stay.</p>
                    )}
                  </Stack>
                )}
              </QueryState>
              {action.error && <p role="alert">{action.error.message}</p>}
              {create ? (
                <WishlistForm
                  onDone={async (list) => {
                    setCreate(false);
                    await toggle(list, true);
                  }}
                />
              ) : (
                <Button variant="secondary" disabled={busy} onClick={() => setCreate(true)}>
                  Create a new wishlist
                </Button>
              )}
              <Link className="text-link" to="/wishlists">
                View your wishlists
              </Link>
            </Stack>
          )}
        </Dialog>
      )}
    </>
  );
}
