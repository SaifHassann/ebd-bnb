import { WishlistShare } from '../../components/wishlists/WishlistShare.jsx';
import { lazy, Suspense, useState } from 'react';
import { Link, useParams, useNavigate, useSearchParams } from 'react-router';
import { toast } from 'sonner';
import { useWishlist, useWishlistAction, useWishlistBusy } from '../../hooks/useWishlists.js';
import {
  PageContainer,
  PageHeader,
  Inline,
  Stack,
  Section,
} from '../../components/layout/Layout.jsx';
import { QueryState } from '../../components/ui/QueryState.jsx';
import { EmptyState } from '../../components/ui/EmptyState.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { Dialog } from '../../components/ui/Dialog.jsx';
import { WishlistForm } from '../../components/wishlists/WishlistForm.jsx';
import { ListingCard } from '../../components/listings/ListingCard.jsx';
import { Pager } from '../../components/admin/AdminTools.jsx';
const ListingMap = lazy(() =>
  import('../../components/listings/ListingMap.jsx').then((module) => ({
    default: module.ListingMap,
  })),
);
export function WishlistPage() {
  const { id } = useParams(),
    navigate = useNavigate(),
    [params, setParams] = useSearchParams(),
    page = Number(params.get('page') || 1);
  const query = useWishlist(id, page),
    action = useWishlistAction(),
    busy = useWishlistBusy();
  const [rename, setRename] = useState(false),
    [remove, setRemove] = useState(false);
  async function removeStay(listingId) {
    try {
      await action.mutateAsync({ id, listingId, method: 'DELETE' });
      toast.success('Stay removed');
    } catch {
      /* Show the restored list and retryable error. */
    }
  }
  async function deleteList() {
    try {
      await action.mutateAsync({ id, method: 'DELETE' });
      navigate('/wishlists');
      toast.success('Wishlist deleted');
    } catch {
      /* Keep confirmation open for retry. */
    }
  }
  return (
    <PageContainer>
      <Link className="text-link" to="/wishlists">
        ← Your wishlists
      </Link>
      <PageHeader
        eyebrow="YOUR COLLECTION"
        title={query.data?.wishlist.name || 'Wishlist'}
        actions={
          query.data && (
            <>
              <Button variant="secondary" onClick={() => setRename(true)}>
                Rename
              </Button>
              <Button variant="danger" onClick={() => setRemove(true)}>
                Delete wishlist
              </Button>
            </>
          )
        }
      />
      <QueryState query={query} redirectForbidden>
        {(result) => (
          <Stack space="section">
            <WishlistShare key={id} list={result.wishlist} />
            {action.error && <p role="alert">{action.error.message}</p>}
            {result.unavailableCount > 0 && (
              <p className="notice">
                {result.unavailableCount} saved{' '}
                {result.unavailableCount === 1 ? 'stay is' : 'stays are'} currently unavailable and
                hidden from this view.
              </p>
            )}
            {result.data.length ? (
              <>
                <div className="community-grid">
                  {result.data.map((listing) => (
                    <Stack key={listing._id}>
                      <ListingCard listing={listing} />
                      <Button
                        variant="secondary"
                        disabled={busy}
                        onClick={() => removeStay(listing._id)}
                      >
                        Remove {listing.title}
                      </Button>
                    </Stack>
                  ))}
                </div>
                <Section>
                  <h2>Your saved places on the map</h2>
                  <p className="muted">Approximate locations for the stays on this page.</p>
                  <Suspense fallback={<p role="status">Loading map…</p>}>
                    <ListingMap listings={result.data} />
                  </Suspense>
                </Section>
              </>
            ) : (
              <EmptyState
                title={result.total ? 'No stays on this page' : 'Room for your next adventure'}
              >
                {result.total ? (
                  <Link className="text-link" to={`/wishlists/${id}`}>
                    Return to the first page
                  </Link>
                ) : (
                  <>
                    Save a stay from Explore to add it to this list.
                    <Link className="text-link" to="/">
                      Explore stays
                    </Link>
                  </>
                )}
              </EmptyState>
            )}
            {result.total > 0 && <Pager result={result} onPage={(page) => setParams({ page })} />}
            {result.unavailableListingIds?.length > 0 && (
              <Inline>
                {result.unavailableListingIds.map((listingId, index) => (
                  <Button
                    key={listingId}
                    variant="secondary"
                    disabled={busy}
                    onClick={() => removeStay(listingId)}
                  >
                    Remove unavailable stay {index + 1}
                  </Button>
                ))}
              </Inline>
            )}
            {rename && (
              <Dialog open title="Rename wishlist" onClose={() => !busy && setRename(false)}>
                <WishlistForm
                  wishlist={result.wishlist}
                  label="Save name"
                  onDone={() => {
                    setRename(false);
                    toast.success('Wishlist renamed');
                  }}
                />
              </Dialog>
            )}
            {remove && (
              <Dialog open title="Delete wishlist?" onClose={() => !busy && setRemove(false)}>
                <p>This removes “{result.wishlist.name}” and its saved stays from your account.</p>
                <Inline>
                  <Button variant="secondary" disabled={busy} onClick={() => setRemove(false)}>
                    Keep wishlist
                  </Button>
                  <Button variant="danger" disabled={busy} onClick={deleteList}>
                    Confirm delete
                  </Button>
                </Inline>
                {action.error && <p role="alert">{action.error.message}</p>}
              </Dialog>
            )}
          </Stack>
        )}
      </QueryState>
    </PageContainer>
  );
}
