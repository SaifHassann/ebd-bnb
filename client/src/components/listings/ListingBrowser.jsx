import { useState } from 'react';
import { Link } from 'react-router';
import { CATEGORIES } from '@ebd/shared';
import { useListings } from '../../hooks/useListings.js';
import { useConfig } from '../../context/ConfigContext.jsx';
import { formatMoney } from '../../lib/format.js';
import { Input } from '../ui/Input.jsx';
import { Button } from '../ui/Button.jsx';
import { Skeleton } from '../ui/Skeleton.jsx';
import { ErrorState } from '../ui/ErrorState.jsx';
import { EmptyState } from '../ui/EmptyState.jsx';
import { ListingPhoto } from './ListingPhoto.jsx';

export function ListingBrowser() {
  const [filters, setFilters] = useState({ q: '', category: '', page: 1, limit: 12 });
  const query = useListings(filters);
  const { currency } = useConfig();
  function search(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setFilters({ q: form.get('q'), category: form.get('category'), page: 1, limit: 12 });
  }
  return (
    <>
      <form className="listing-search" onSubmit={search} role="search" aria-label="Find stays">
        <Input
          label="City or listing name"
          name="q"
          maxLength={100}
          placeholder="Try Cairo or Nile"
        />
        <div className="field">
          <label htmlFor="category">Category</label>
          <select id="category" name="category">
            <option value="">All categories</option>
            {CATEGORIES.map((category) => (
              <option key={category}>{category}</option>
            ))}
          </select>
        </div>
        <Button type="submit">Find stays</Button>
      </form>
      {query.isPending ? (
        <div role="status" aria-label="Loading stays">
          <p>Loading stays…</p>
          <div className="listing-grid">
            {[0, 1, 2].map((key) => (
              <Skeleton key={key} className="listing-skeleton" />
            ))}
          </div>
        </div>
      ) : query.isError ? (
        <ErrorState
          title="We couldn’t load stays"
          message={query.error.message}
          onRetry={() => query.refetch()}
        />
      ) : !query.data.total ? (
        <EmptyState title="No stays to show">
          There are no published stays matching your search. Try another city or category.
        </EmptyState>
      ) : (
        <>
          <p role="status" className="muted">
            {query.data.total} places to explore
          </p>
          <div className="listing-grid">
            {query.data.data.map((listing) => (
              <article className="listing-card" key={listing._id}>
                <Link to={`/rooms/${listing._id}`}>
                  <ListingPhoto
                    src={listing.photos[0]?.url}
                    widths={listing.photos[0]?.widths}
                    alt={listing.photos[0]?.caption ?? listing.title}
                  />
                  <h3>{listing.title}</h3>
                </Link>
                <p className="muted">
                  {listing.neighbourhood}, {listing.address.city}
                </p>
                <p>
                  <strong>{formatMoney(listing.pricePerNight, currency)}</strong> / night
                </p>
              </article>
            ))}
          </div>
          <nav className="listing-pagination" aria-label="Listing pages">
            <Button
              variant="secondary"
              disabled={filters.page === 1}
              onClick={() => setFilters({ ...filters, page: filters.page - 1 })}
            >
              Previous
            </Button>
            <span>
              Page {filters.page} of {Math.max(1, Math.ceil(query.data.total / filters.limit))}
            </span>
            <Button
              variant="secondary"
              disabled={filters.page * filters.limit >= query.data.total}
              onClick={() => setFilters({ ...filters, page: filters.page + 1 })}
            >
              Next
            </Button>
          </nav>
        </>
      )}
    </>
  );
}
