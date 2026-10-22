import { Link, useParams } from 'react-router';
import { useListing } from '../../hooks/useListings.js';
import { useConfig } from '../../context/ConfigContext.jsx';
import { formatMoney } from '../../lib/format.js';
import { ErrorState } from '../../components/ui/ErrorState.jsx';
import { Skeleton } from '../../components/ui/Skeleton.jsx';
import { EmptyState } from '../../components/ui/EmptyState.jsx';
import { ListingPhoto } from '../../components/listings/ListingPhoto.jsx';
export function ListingPage() {
  const { id } = useParams();
  const query = useListing(id);
  const { currency } = useConfig();
  return (
    <section className="listing-detail">
      <Link className="hero-link" to="/">
        ← Back to explore
      </Link>
      {query.isPending ? (
        <div role="status">
          <p>Loading stay…</p>
          <Skeleton className="listing-skeleton" />
        </div>
      ) : query.isError ? (
        query.error.status === 404 ? (
          <EmptyState title="This stay is unavailable">Explore another place to stay.</EmptyState>
        ) : (
          <ErrorState
            title="We couldn’t load this stay"
            message={query.error.message}
            onRetry={() => query.refetch()}
          />
        )
      ) : (
        <>
          <p className="eyebrow">
            {query.data.neighbourhood} · {query.data.address.city}
          </p>
          <h1>{query.data.title}</h1>
          <p>
            {query.data.capacity.guests} guests · {query.data.capacity.bedrooms} bedrooms ·{' '}
            {query.data.capacity.beds} beds · {query.data.capacity.bathrooms} bathrooms
          </p>
          <div className="listing-gallery">
            {query.data.photos.map((photo) => (
              <ListingPhoto key={photo.url} src={photo.url} alt={photo.caption} />
            ))}
          </div>
          <p className="muted">
            Illustrative demo photographs; these are not photographs of the property.
          </p>
          <p className="listing-description">{query.data.description}</p>
          <h2>About your stay</h2>
          <p>
            <strong>{formatMoney(query.data.pricePerNight, currency)}</strong> base price per night.
            Cleaning fee: {formatMoney(query.data.pricing.cleaningFee, currency)}. Weekend rates,
            length discounts, service fees and taxes may apply.
          </p>
          <p>{query.data.amenities.map((amenity) => amenity.replaceAll('_', ' ')).join(' · ')}</p>
          <p>
            Check-in: {query.data.settings.checkInFrom}–{query.data.settings.checkInTo}. Checkout:{' '}
            {query.data.settings.checkOut} ({query.data.timezone}).
          </p>
          <p>
            Cancellation policy: {query.data.settings.cancellationPolicy}.{' '}
            {query.data.houseRules.additional}
          </p>
        </>
      )}
    </section>
  );
}
