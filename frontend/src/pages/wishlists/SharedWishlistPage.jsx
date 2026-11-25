import { useState } from 'react';
import { useLocation, Link } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { readSharedList } from '../../services/wishlistService.js';
import { PageContainer, PageHeader } from '../../components/layout/Layout.jsx';
import { QueryState } from '../../components/ui/QueryState.jsx';
import { Pager } from '../../components/admin/AdminTools.jsx';
import { ListingCard } from '../../components/listings/ListingCard.jsx';
export function SharedWishlistPage() {
  const token = useLocation().hash.slice(1);
  return <SharedList key={token} token={token} />;
}
function SharedList({ token }) {
  const [page, setPage] = useState(1);
  const enabled = /^[a-f0-9]{64}$/.test(token);
  const query = useQuery({
    queryKey: ['shared-wishlist', token, page],
    queryFn: ({ signal }) => readSharedList(token, page, signal),
    enabled,
    retry: false,
    gcTime: 0,
    staleTime: 0,
  });
  return (
    <PageContainer>
      <PageHeader
        title={query.data?.name || 'Shared wishlist'}
        subtitle="A read-only collection of stays."
      />
      {enabled ? (
        <QueryState
          query={query}
          empty={{
            title: 'No available stays',
            message: 'Available homes will appear here when the owner saves them.',
          }}
        >
          {(result) => (
            <>
              <div className="listing-grid">
                {result.data.map((listing) => (
                  <ListingCard heading="h2" key={listing._id} listing={listing} />
                ))}
              </div>
              <Pager result={result} onPage={setPage} />
            </>
          )}
        </QueryState>
      ) : (
        <p>Open the complete link from the wishlist owner to view the saved stays.</p>
      )}
      <Link className="text-link" to="/">
        Explore homes
      </Link>
    </PageContainer>
  );
}
