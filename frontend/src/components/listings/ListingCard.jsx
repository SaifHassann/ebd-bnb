import { SaveButton } from '../wishlists/SaveButton.jsx';
import { Card } from '../ui/Card.jsx';
import { useState } from 'react';
import { Link } from 'react-router';
import { ListingPhoto } from './ListingPhoto.jsx';
import { useConfig } from '../../context/ConfigContext.jsx';
import { formatMoney, formatCount } from '../../lib/format.js';
import { label, tripParams } from '../../lib/search.js';
export function ListingCard({ listing, values = {}, onHover = () => {}, heading: Heading = 'h3' }) {
  const [photo, setPhoto] = useState(0);
  const { currency } = useConfig();
  return (
    <Card
      className="listing-card"
      onMouseEnter={() => onHover(listing._id)}
      onMouseLeave={() => onHover(null)}
      onFocus={() => onHover(listing._id)}
      onBlur={() => onHover(null)}
      as="article"
      padding={false}
    >
      <div className="card-image">
        <SaveButton listing={listing} compact />
        <Link aria-hidden="true" tabIndex={-1} to={`/rooms/${listing._id}?${tripParams(values)}`}>
          <ListingPhoto
            src={listing.photos[photo]?.url}
            widths={listing.photos[photo]?.widths}
            alt={`${listing.title} — ${listing.photos[photo]?.caption ?? 'View stay'}`}
          />
        </Link>
        {listing.photos.length > 1 && (
          <div className="photo-controls">
            <button
              aria-label={`Previous photo of ${listing.title}`}
              onClick={() => setPhoto((photo - 1 + listing.photos.length) % listing.photos.length)}
            >
              ‹
            </button>
            <span>
              {photo + 1}/{listing.photos.length}
            </span>
            <button
              aria-label={`Next photo of ${listing.title}`}
              onClick={() => setPhoto((photo + 1) % listing.photos.length)}
            >
              ›
            </button>
          </div>
        )}
      </div>
      <div className="card-content">
        {listing.superhost && <span className="badge">★ Superhost</span>}
        <Link to={`/rooms/${listing._id}?${tripParams(values)}`}>
          <Heading>{listing.title}</Heading>
        </Link>
        <p>
          {label(listing.propertyType)} in {listing.neighbourhood || listing.address.city}
        </p>
        <p className="muted">
          {listing.address.city} ·{' '}
          {listing.ratingSummary.count < 3
            ? 'New'
            : `★ ${listing.ratingSummary.avg.toFixed(2)} (${formatCount(listing.ratingSummary.count)})`}
        </p>
        <p>
          <strong>
            {formatMoney(
              listing.quote
                ? Math.round(listing.quote.discounted / listing.quote.nights)
                : listing.pricePerNight,
              currency,
            )}
          </strong>{' '}
          / night
        </p>
        {listing.quote && (
          <p>
            {formatMoney(listing.quote.total, currency)} total ·{' '}
            {formatCount(listing.quote.nights, 'night')}, including fees
          </p>
        )}
      </div>
    </Card>
  );
}
