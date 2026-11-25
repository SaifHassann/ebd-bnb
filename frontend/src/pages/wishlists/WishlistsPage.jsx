import { useState } from 'react';
import { Link } from 'react-router';
import { Heart } from 'lucide-react';
import { useWishlists } from '../../hooks/useWishlists.js';
import { PageContainer, PageHeader, Stack } from '../../components/layout/Layout.jsx';
import { QueryState } from '../../components/ui/QueryState.jsx';
import { EmptyState } from '../../components/ui/EmptyState.jsx';
import { Card } from '../../components/ui/Card.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { Dialog } from '../../components/ui/Dialog.jsx';
import { WishlistForm } from '../../components/wishlists/WishlistForm.jsx';
import { formatCount } from '../../lib/format.js';
export function WishlistsPage() {
  const query = useWishlists(),
    [create, setCreate] = useState(false);
  return (
    <PageContainer>
      <PageHeader
        eyebrow="PLACES YOU’LL WANT TO REMEMBER"
        title="Wishlists"
        subtitle="Keep a few favourites for your next trip. Your lists are private."
        actions={<Button onClick={() => setCreate(true)}>Create wishlist</Button>}
      />
      <QueryState query={query}>
        {(lists) =>
          lists.length ? (
            <div className="community-grid">
              {lists.map((list) => (
                <Card key={list._id} padding={false} className="wishlist-card">
                  {list.cover ? (
                    <img src={list.cover.url} alt={list.cover.caption || list.name} />
                  ) : (
                    <div className="wishlist-cover-empty">
                      <Heart size={48} aria-hidden="true" />
                    </div>
                  )}
                  <Stack className="p-6">
                    <h2>
                      <Link className="text-link" to={`/wishlists/${list._id}`}>
                        {list.name}
                      </Link>
                    </h2>
                    <p>{formatCount(list.count, 'saved stay')}</p>
                  </Stack>
                </Card>
              ))}
            </div>
          ) : (
            <EmptyState title="Start with a place you love">
              Tap the heart on a stay to save it here.
              <Link className="text-link" to="/">
                Explore stays
              </Link>
            </EmptyState>
          )
        }
      </QueryState>
      {create && (
        <Dialog open title="Create wishlist" onClose={() => setCreate(false)}>
          <WishlistForm
            onDone={() => {
              setCreate(false);
            }}
          />
        </Dialog>
      )}
    </PageContainer>
  );
}
