import { formatCount } from '../../lib/format.js';
import { Toolbar } from '../layout/Layout.jsx';
import { Select } from '../ui/Select.jsx';
import { useEffect, useRef, useState, lazy, Suspense } from 'react';
import { useSearchParams } from 'react-router';
import { useInfiniteQuery } from '@tanstack/react-query';
import { CATEGORIES } from '@ebd/shared';
import { listListings } from '../../services/listingService.js';
import { readSearch, searchParams } from '../../lib/search.js';
import { Button } from '../ui/Button.jsx';
import { Skeleton } from '../ui/Skeleton.jsx';
import { ErrorState } from '../ui/ErrorState.jsx';
import { EmptyState } from '../ui/EmptyState.jsx';
import { SearchPill } from './SearchPill.jsx';
import { ListingCard } from './ListingCard.jsx';
import { Filters } from './Filters.jsx';
const ListingMap = lazy(() =>
  import('./ListingMap.jsx').then((m) => ({
    default: m.ListingMap,
  })),
);
export function ListingBrowser({ results = false }) {
  const [params, setParams] = useSearchParams();
  const values = readSearch(params);
  const [filters, setFilters] = useState(false);
  const [mobileMap, setMobileMap] = useState(false);
  const [move, setMove] = useState(false);
  const [active, setActive] = useState(null);
  const sentinel = useRef(null);
  const query = useInfiniteQuery({
    queryKey: ['listings-infinite', values],
    initialPageParam: 1,
    queryFn: ({ pageParam, signal }) =>
      listListings(
        {
          ...values,
          page: pageParam,
          limit: 12,
        },
        signal,
      ),
    getNextPageParam: (last) => (last.page * last.limit < last.total ? last.page + 1 : undefined),
    retry: 1,
  });
  const { fetchNextPage, hasNextPage, isFetchingNextPage } = query;
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting && hasNextPage && !isFetchingNextPage) fetchNextPage();
      },
      {
        rootMargin: '120px',
      },
    );
    if (sentinel.current) observer.observe(sentinel.current);
    return () => observer.disconnect();
  }, [fetchNextPage, hasNextPage, isFetchingNextPage]);
  const listings = query.data?.pages.flatMap((p) => p.data) ?? [];
  const total = query.data?.pages[0].total ?? 0;
  function apply(next) {
    setParams(
      searchParams({
        ...next,
        page: undefined,
        limit: undefined,
      }),
    );
    setFilters(false);
  }
  return (
    <>
      <SearchPill />
      <div className="category-chips" aria-label="Stay categories">
        <button
          aria-pressed={!values.category}
          onClick={() =>
            apply({
              ...values,
              category: '',
            })
          }
        >
          All stays
        </button>
        {CATEGORIES.map((c) => (
          <button
            key={c}
            aria-pressed={values.category === c}
            onClick={() =>
              apply({
                ...values,
                category: c,
              })
            }
          >
            {c}
          </button>
        ))}
      </div>
      <Toolbar className="results-toolbar">
        <Button variant="secondary" onClick={() => setFilters(true)}>
          Filters
        </Button>
        <label>
          Sort by{' '}
          <Select
            value={values.sort ?? 'recommended'}
            onChange={(e) =>
              apply({
                ...values,
                sort: e.target.value,
              })
            }
          >
            {[
              ['recommended', 'Recommended'],
              ['price_asc', 'Price: low to high'],
              ['price_desc', 'Price: high to low'],
              ['rating', 'Rating'],
              ['newest', 'Newest'],
            ].map(([value, title]) => (
              <option key={value} value={value}>
                {title}
              </option>
            ))}
          </Select>
        </label>
        {results && (
          <>
            <Button
              variant="secondary"
              className="mobile-map-toggle"
              onClick={() => setMobileMap(!mobileMap)}
            >
              {mobileMap ? 'List' : 'Map'}
            </Button>
            <label>
              <input type="checkbox" checked={move} onChange={(e) => setMove(e.target.checked)} />{' '}
              Search as I move the map
            </label>
            {values.bbox && (
              <Button
                variant="secondary"
                onClick={() =>
                  apply({
                    ...values,
                    bbox: '',
                  })
                }
              >
                Clear map area
              </Button>
            )}
          </>
        )}
      </Toolbar>
      {filters && <Filters values={values} onClose={() => setFilters(false)} onApply={apply} />}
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
      ) : !total ? (
        <EmptyState title="No stays to show">
          There are no published stays matching your search. Try other dates, a city or category.
        </EmptyState>
      ) : (
        <>
          <p role="status" className="muted">
            {formatCount(total, 'place')} to explore
          </p>
          <div className={results ? `search-split ${mobileMap ? 'show-map' : ''}` : ''}>
            <div className="results-list">
              <div className="listing-grid">
                {listings.map((listing) => (
                  <ListingCard
                    heading={results ? 'h2' : 'h3'}
                    key={listing._id}
                    listing={listing}
                    values={values}
                    onHover={setActive}
                  />
                ))}
              </div>
              <div ref={sentinel} className="load-more">
                {hasNextPage && (
                  <Button
                    variant="secondary"
                    disabled={isFetchingNextPage}
                    onClick={() => fetchNextPage()}
                  >
                    {isFetchingNextPage ? 'Loading more…' : 'Load more stays'}
                  </Button>
                )}
                <p>
                  Showing {formatCount(listings.length)} of {formatCount(total, 'stay')}
                </p>
              </div>
            </div>
            {results && (
              <aside className="results-map">
                <Suspense fallback={<Skeleton className="listing-skeleton" />}>
                  <ListingMap
                    key={values.q ?? ''}
                    listings={listings}
                    values={values}
                    active={active}
                    onBounds={
                      move
                        ? (bbox) =>
                            apply({
                              ...values,
                              bbox,
                            })
                        : undefined
                    }
                  />
                </Suspense>
              </aside>
            )}
          </div>
        </>
      )}
    </>
  );
}
