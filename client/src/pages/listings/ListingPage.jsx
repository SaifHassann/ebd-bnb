import { PageHeader, Inline, Section, PageContainer } from '../../components/layout/Layout.jsx';
import { lazy, Suspense, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';
import { toast } from 'sonner';
import { useListing } from '../../hooks/useListings.js';
import { useConfig } from '../../context/ConfigContext.jsx';
import { formatMoney, plural, formatCount, formatDate } from '../../lib/format.js';
import { tripParams, label } from '../../lib/search.js';
import { Amenities } from '../../components/listings/Amenities.jsx';
import { AvailabilityCalendar } from '../../components/listings/AvailabilityCalendar.jsx';
import { QuoteWidget } from '../../components/listings/QuoteWidget.jsx';
import { ReportButton } from '../../components/booking/ReportDialog.jsx';
import { ErrorState } from '../../components/ui/ErrorState.jsx';
import { Skeleton } from '../../components/ui/Skeleton.jsx';
import { EmptyState } from '../../components/ui/EmptyState.jsx';
import { ListingPhoto } from '../../components/listings/ListingPhoto.jsx';
import { Dialog } from '../../components/ui/Dialog.jsx';
import { Button } from '../../components/ui/Button.jsx';
const ListingMap = lazy(() =>
  import('../../components/listings/ListingMap.jsx').then((m) => ({
    default: m.ListingMap,
  })),
);
const policies = {
  flexible:
    'Full refund at least 24 hours before check-in. Otherwise, 50% of accommodation and the cleaning fee are refundable; the guest service fee is not.',
  moderate:
    'Full refund at least 5 days before check-in. Otherwise, 50% of accommodation and the cleaning fee are refundable; the guest service fee is not.',
  strict:
    'Full refund at least 14 days before check-in. At least 7 days before check-in, 50% of accommodation and the cleaning fee are refundable. Later, only the cleaning fee is refundable.',
};
export function ListingPage() {
  const { id } = useParams();
  const query = useListing(id);
  const { currency } = useConfig();
  const [params, setParams] = useSearchParams();
  const urlTrip = {
    adults: '1',
    children: '0',
    infants: '0',
    pets: '0',
    ...Object.fromEntries(tripParams(Object.fromEntries(params))),
  };
  const search = params.toString();
  const [tripState, setTripState] = useState({
    search,
    values: urlTrip,
  });
  const edits = useRef({
    values: null,
    searches: new Set(),
  });
  // Router navigation can acknowledge an earlier edit after the next field changes.
  // Keep local edits until acknowledged; external/back navigation restores its URL.
  let trip = tripState.values;
  if (tripState.search !== search) {
    if (edits.current.searches.has(search)) edits.current.searches.delete(search);
    else {
      trip = urlTrip;
      edits.current.values = null;
      edits.current.searches.clear();
    }
    setTripState({
      search,
      values: trip,
    });
  }
  const [gallery, setGallery] = useState(false);
  const [photo, setPhoto] = useState(0);
  const [amenities, setAmenities] = useState(false);
  const listing = query.data;
  function updateTrip(patch) {
    const next = {
      ...(edits.current.values ?? trip),
      ...patch,
    };
    const target = tripParams(next);
    edits.current.values = next;
    edits.current.searches.add(target.toString());
    setTripState({
      search,
      values: next,
    });
    setParams(target, {
      replace: true,
      flushSync: true,
    });
  }
  async function share() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      toast.success('Link copied');
    } catch {
      toast.error('Could not copy the link. Copy it from your address bar.');
    }
  }
  return (
    <PageContainer className="listing-detail">
      <Link className="hero-link" to="/">
        ← Back to explore
      </Link>
      {!listing && <PageHeader title={query.isError ? 'Stay unavailable' : 'Your stay'} />}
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
          <PageHeader
            eyebrow={
              <>
                {listing.neighbourhood} · {listing.address.city}
              </>
            }
            actions={
              <Button variant="secondary" onClick={share}>
                Share · Copy link
              </Button>
            }
          >
            {listing.title}
          </PageHeader>
          <p>
            {label(listing.roomType)} {label(listing.propertyType).toLowerCase()} ·{' '}
            {plural(listing.capacity.guests, 'guest')} ·{' '}
            {plural(listing.capacity.bedrooms, 'bedroom')} · {plural(listing.capacity.beds, 'bed')}{' '}
            · {plural(listing.capacity.bathrooms, 'bathroom')}
          </p>
          <div className="listing-gallery">
            {listing.photos.slice(0, 5).map((p, i) => (
              <button
                key={p.url}
                onClick={() => {
                  setPhoto(i);
                  setGallery(true);
                }}
                aria-label={`Open photo ${i + 1}: ${p.caption}`}
              >
                <ListingPhoto
                  src={p.url}
                  widths={p.widths}
                  alt={p.caption}
                  sizes="(min-width: 768px) 50vw, 100vw"
                />
              </button>
            ))}
          </div>
          <Button variant="secondary" onClick={() => setGallery(true)}>
            Show all {formatCount(listing.photos.length, 'photo')}
          </Button>
          <Dialog
            title={`${listing.title} · ${photo + 1} of ${listing.photos.length}`}
            open={gallery}
            onClose={() => setGallery(false)}
            className="gallery-dialog"
          >
            <ListingPhoto
              src={listing.photos[photo]?.url}
              widths={listing.photos[photo]?.widths}
              alt={listing.photos[photo]?.caption}
              sizes="100vw"
            />
            <p>{listing.photos[photo]?.caption}</p>
            <Inline className="actions">
              <Button
                variant="secondary"
                aria-label="Previous gallery photo"
                onClick={() =>
                  setPhoto((photo - 1 + listing.photos.length) % listing.photos.length)
                }
              >
                ← Previous
              </Button>
              <Button
                variant="secondary"
                aria-label="Next gallery photo"
                onClick={() => setPhoto((photo + 1) % listing.photos.length)}
              >
                Next →
              </Button>
            </Inline>
          </Dialog>
          {listing.photos.some((p) => p.url.startsWith('/uploads/seed-')) && (
            <p className="muted">Demo listing · Photographs are illustrative.</p>
          )}
          <div className="detail-columns">
            <div className="detail-main">
              <Section className="host-card" as="section">
                <h2>Hosted by {listing.host.firstName}</h2>
                <p>
                  {listing.host.superhost ? 'Superhost · ' : ''}
                  {listing.host.hostingSince
                    ? `Hosting since ${formatDate(listing.host.hostingSince, 'year')}`
                    : 'New host'}
                </p>
                <p>
                  Response rate:{' '}
                  {listing.host.responseRate === null
                    ? 'No data'
                    : `${Math.round(listing.host.responseRate * 100)}%`}
                </p>
              </Section>
              <p className="listing-description">{listing.description}</p>
              <h2>About your stay</h2>
              <p>
                <strong>{formatMoney(listing.pricePerNight, currency)}</strong> base price per
                night. Cleaning fee: {formatMoney(listing.pricing.cleaningFee, currency)}. Weekend
                rates, length discounts, service fees and taxes may apply.
              </p>
              <Amenities items={listing.amenities.slice(0, 10)} />
              {listing.amenities.length > 10 && (
                <Button variant="secondary" onClick={() => setAmenities(true)}>
                  Show all {formatCount(listing.amenities.length, 'amenity')}
                </Button>
              )}
              <Dialog title="All amenities" open={amenities} onClose={() => setAmenities(false)}>
                <Amenities items={listing.amenities} />
              </Dialog>
              <AvailabilityCalendar
                key={trip.checkIn?.slice(0, 7)}
                id={id}
                trip={trip}
                onSelect={updateTrip}
              />
              <h2>Where you’ll stay</h2>
              <p>
                {listing.neighbourhood}, {listing.address.city}, {listing.address.country}. The
                circle shows an approximate area.
              </p>
              <Suspense fallback={<Skeleton className="listing-skeleton" />}>
                <ListingMap listings={[listing]} approximate />
              </Suspense>
              <h2>Things to know</h2>
              <div className="stay-rules">
                <Section as="section">
                  <h3>House rules</h3>
                  <p>
                    Check-in: {listing.settings.checkInFrom}–{listing.settings.checkInTo}. Checkout:{' '}
                    {listing.settings.checkOut} ({listing.timezone}).
                  </p>
                  <p>Maximum {formatCount(listing.capacity.guests, 'overnight guest')}.</p>
                  {['pets', 'smoking', 'events'].map((key) => (
                    <p key={key}>
                      {label(key)}: {listing.houseRules[key] ? 'Allowed' : 'Not allowed'}
                    </p>
                  ))}
                  {listing.houseRules.quietHours && (
                    <p>Quiet hours: {listing.houseRules.quietHours}</p>
                  )}
                  <p>{listing.houseRules.additional}</p>
                </Section>
                <Section as="section">
                  <h3>Cancellation policy</h3>
                  <p>{label(listing.settings.cancellationPolicy)}</p>
                  <p>{policies[listing.settings.cancellationPolicy]}</p>
                  <p>
                    Taxes are refunded in proportion to refunded charges. No guest cancellation
                    after check-in.
                  </p>
                </Section>
                <Section as="section">
                  <h3>Safety</h3>
                  {[
                    ['smokeAlarm', 'Smoke alarm'],
                    ['carbonMonoxideAlarm', 'Carbon monoxide alarm'],
                    ['exteriorCamera', 'Exterior camera'],
                  ].map(([key, title]) => (
                    <p key={key}>
                      {title}:{' '}
                      {listing.safety?.[key] === undefined
                        ? 'Not reported'
                        : listing.safety[key]
                          ? 'Yes'
                          : 'No'}
                    </p>
                  ))}
                  {listing.safety?.exteriorCamera && <p>{listing.safety.cameraDetails}</p>}
                </Section>
              </div>
            </div>
            <QuoteWidget listing={listing} trip={trip} onChange={updateTrip} />
            <ReportButton title="Report listing" targetType="listing" targetId={listing._id} />
          </div>
        </>
      )}
    </PageContainer>
  );
}
