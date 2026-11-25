import { formatCount } from '../../lib/format.js';
import { Card } from '../../components/ui/Card.jsx';
import { PageHeader, FormRow, Inline, PageContainer } from '../../components/layout/Layout.jsx';
import { Select } from '../../components/ui/Select.jsx';
import { CalendarExport } from '../../components/hosting/CalendarExport.jsx';
import { ListingPhoto } from '../../components/listings/ListingPhoto.jsx';
import { lazy, Suspense, useRef, useState, useEffect } from 'react';
import { useParams, Link, useNavigate, Navigate } from 'react-router';
import { useForm } from 'react-hook-form';
import {
  draftListingSchema,
  WIZARD_STEPS,
  PROPERTY_TYPES,
  ROOM_TYPES,
  AMENITY_GROUPS,
  CATEGORIES,
  CANCELLATION_POLICIES,
} from '@ebd/shared';
import { useDraft, useDraftMutation } from '../../hooks/useDrafts.js';
import { useHostingAction } from '../../hooks/useHosting.js';
import { useConfig } from '../../context/ConfigContext.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { Input } from '../../components/ui/Input.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { Skeleton } from '../../components/ui/Skeleton.jsx';
import { ErrorState } from '../../components/ui/ErrorState.jsx';
import { PricingPreview } from '../../components/hosting/PricingPreview.jsx';
import { QualityChecklist } from '../../components/hosting/QualityChecklist.jsx';
import { PhotoManager } from '../../components/hosting/PhotoManager.jsx';
const LocationPin = lazy(() =>
  import('../../components/hosting/LocationPin.jsx').then((m) => ({
    default: m.LocationPin,
  })),
);
const groups = {
  property: ['propertyType', 'roomType'],
  location: ['address', 'timezone', 'neighbourhood'],
  capacity: ['capacity'],
  amenities: ['amenities', 'categories'],
  basics: ['title', 'description'],
  pricing: ['pricing'],
  settings: ['settings', 'houseRules', 'safety', 'checkInInstructions'],
};
function defaults(listing) {
  return {
    propertyType: '',
    roomType: '',
    title: '',
    description: '',
    timezone: '',
    neighbourhood: '',
    amenities: [],
    categories: [],
    pricing: {
      pricePerNight: '',
      weekendPrice: '',
      cleaningFee: 0,
      earlyBirdDays: 30,
      earlyBirdDiscountBps: 0,
      lastMinuteDays: 3,
      lastMinuteDiscountBps: 0,
      weeklyDiscountBps: 0,
      monthlyDiscountBps: 0,
    },
    settings: {
      instantBook: true,
      minNights: 1,
      maxNights: 90,
      advanceNoticeDays: 0,
      bookingWindowMonths: 12,
      checkInFrom: '15:00',
      checkInTo: '22:00',
      checkOut: '11:00',
      cancellationPolicy: 'flexible',
    },
    checkInInstructions: '',
    ...listing,
    address: {
      line1: '',
      city: '',
      region: '',
      country: '',
      postalCode: '',
      ...listing?.address,
    },
    capacity: {
      guests: 1,
      bedrooms: 0,
      beds: 1,
      bathrooms: 1,
      ...listing?.capacity,
    },
    latitude: listing?.location?.coordinates[1] ?? '',
    longitude: listing?.location?.coordinates[0] ?? '',
    ...(listing?.pricing
      ? {
          pricing: {
            ...listing.pricing,
            pricePerNight:
              listing.pricing.pricePerNight === undefined
                ? ''
                : listing.pricing.pricePerNight / 100,
            weekendPrice:
              listing.pricing.weekendPrice == null ? '' : listing.pricing.weekendPrice / 100,
            cleaningFee: (listing.pricing.cleaningFee ?? 0) / 100,
            earlyBirdDays: listing.pricing.earlyBirdDays ?? 30,
            earlyBirdDiscountBps: (listing.pricing.earlyBirdDiscountBps ?? 0) / 100,
            lastMinuteDays: listing.pricing.lastMinuteDays ?? 3,
            lastMinuteDiscountBps: (listing.pricing.lastMinuteDiscountBps ?? 0) / 100,
            weeklyDiscountBps: (listing.pricing.weeklyDiscountBps ?? 0) / 100,
            monthlyDiscountBps: (listing.pricing.monthlyDiscountBps ?? 0) / 100,
          },
        }
      : {}),
    houseRules: {
      pets: false,
      smoking: false,
      events: false,
      quietHours: '',
      additional: '',
      ...listing?.houseRules,
    },
    safety: {
      smokeAlarm: false,
      carbonMonoxideAlarm: false,
      exteriorCamera: false,
      cameraDetails: '',
      ...listing?.safety,
    },
  };
}
function stepBody(values, step) {
  const body = Object.fromEntries(
    (groups[step] ?? [])
      .map((key) => [key, values[key]])
      .filter(
        ([key, v]) =>
          v !== undefined && !(v === '' && ['propertyType', 'roomType', 'timezone'].includes(key)),
      ),
  );
  if (step === 'location' && values.latitude !== '' && values.longitude !== '')
    body.location = {
      type: 'Point',
      coordinates: [Number(values.longitude), Number(values.latitude)],
    };
  if (step === 'pricing')
    body.pricing = Object.fromEntries(
      Object.entries(values.pricing)
        .filter(([key, v]) => key === 'weekendPrice' || (v !== '' && Number.isFinite(Number(v))))
        .map(([key, v]) => [
          key,
          key === 'weekendPrice' && v === ''
            ? null
            : key.endsWith('Days')
              ? Number(v)
              : Math.round(Number(v) * 100),
        ]),
    );
  return draftListingSchema.parse(body);
}
function Wizard({ listing, step }) {
  const navigate = useNavigate();
  const { currency, features, approvalRequired } = useConfig();
  const { acceptUser } = useAuth();
  const create = useDraftMutation('createDraft'),
    update = useDraftMutation('updateDraft');
  const publish = useHostingAction('publishListing'),
    geocoder = useHostingAction('geocode');
  const { register, watch, getValues, setValue } = useForm({
    defaultValues: defaults(listing),
  });
  const values = watch();
  const [error, setError] = useState(''),
    [saving, setSaving] = useState(false),
    [changingStep, setChangingStep] = useState(false),
    [saved, setSaved] = useState(''),
    [missing, setMissing] = useState([]);
  const listingId = listing?._id;
  const sequence = useRef(Promise.resolve()),
    timer = useRef(),
    saveRef = useRef();
  const current = Math.max(
    0,
    WIZARD_STEPS.findIndex(([key]) => key === step),
  );
  const actualStep = WIZARD_STEPS[current][0];
  const stepNavigation = useRef(null);
  useEffect(() => {
    const nav = stepNavigation.current;
    const active = nav?.querySelector('[aria-current="step"]');
    if (active && nav.scrollWidth > nav.clientWidth) {
      nav.scrollLeft += active.getBoundingClientRect().left - nav.getBoundingClientRect().left;
    }
  }, [actualStep]);
  async function save() {
    clearTimeout(timer.current);
    timer.current = undefined;
    if (!groups[actualStep]) return listing;
    let body;
    try {
      body = stepBody(getValues(), actualStep);
    } catch (e) {
      const message =
        e.issues?.map((issue) => `${issue.path.join('.')}: ${issue.message}`).join(' · ') ||
        e.message;
      setError(message);
      throw e;
    }
    setSaving(true);
    setError('');
    const task = sequence.current
      .catch(() => {})
      .then(() =>
        listing
          ? update.mutateAsync({
              id: listing._id,
              body,
            })
          : create.mutateAsync(body),
      );
    sequence.current = task;
    try {
      const result = await task;
      setSaved('All changes saved');
      return result;
    } catch (e) {
      setError(e.message);
      throw e;
    } finally {
      if (sequence.current === task) setSaving(false);
    }
  }
  useEffect(() => {
    saveRef.current = save;
  });
  useEffect(() => {
    const subscription = watch((_values, info) => {
      if (!listingId || !info.name) return;
      setSaved('Unsaved changes');
      clearTimeout(timer.current);
      timer.current = setTimeout(() => {
        saveRef.current().catch(() => {});
      }, 800);
    });
    return () => {
      subscription.unsubscribe();
      if (timer.current) saveRef.current().catch(() => {});
    };
  }, [watch, listingId]);
  async function go(target, exit = false) {
    if (changingStep) return;
    setChangingStep(true);
    try {
      const result = await save();
      await navigate(exit ? '/hosting/listings' : `/hosting/listings/${result._id}/edit/${target}`);
    } catch {
      /* Keep invalid input visible for correction. */
    } finally {
      setChangingStep(false);
    }
  }
  const field = (name, label, props = {}) => (
    <Input
      key={name}
      label={label}
      {...props}
      {...register(
        name,
        props.type === 'number' &&
          !name.startsWith('pricing.') &&
          !['latitude', 'longitude'].includes(name)
          ? {
              valueAsNumber: true,
            }
          : {},
      )}
    />
  );
  const select = (name, label, options, numeric = false) => (
    <div className="field" key={name}>
      <label htmlFor={name}>{label}</label>
      <Select
        id={name}
        {...register(
          name,
          numeric
            ? {
                valueAsNumber: true,
              }
            : {},
        )}
      >
        {!numeric && !name.startsWith('settings.') && <option value="">Choose a type</option>}
        {options.map((o) => (
          <option key={o} value={o}>
            {String(o).replaceAll('_', ' ')}
          </option>
        ))}
      </Select>
    </div>
  );
  const checkbox = (name, label) => (
    <label key={name} className="checkbox-label">
      <input type="checkbox" {...register(name)} />
      {label}
    </label>
  );
  const textArea = (name, label, maxLength) => (
    <div className="field">
      <label htmlFor={name}>{label}</label>
      <textarea id={name} rows={5} maxLength={maxLength} {...register(name)} />
      <span className="muted">
        {String(name === 'description' ? (values.description ?? '') : '').length || ''}
        {name === 'description' ? ` / ${maxLength} characters` : `Up to ${maxLength} characters`}
      </span>
    </div>
  );
  const previewPricing = {
    ...values.pricing,
    ...Object.fromEntries(
      Object.entries(values.pricing ?? {}).map(([key, value]) => [
        key,
        value === '' && key === 'weekendPrice'
          ? undefined
          : key.endsWith('Days')
            ? Number(value)
            : Math.round(Number(value || 0) * 100),
      ]),
    ),
  };
  return (
    <div className="wizard-layout">
      <aside className="wizard-sidebar">
        <PageHeader
          eyebrow={<>YOUR SPACE, YOUR STORY</>}
          subtitle={
            <>
              Step {current + 1} of 9 · {WIZARD_STEPS[current][1]}
            </>
          }
        >
          {listing ? 'Edit your listing' : 'Start your listing'}
        </PageHeader>

        <progress max={9} value={current + 1} aria-label="Wizard progress" />
        <nav ref={stepNavigation} aria-label="Listing steps">
          {WIZARD_STEPS.map(([key, title], index) => (
            <Button
              key={key}
              variant="secondary"
              aria-current={key === actualStep ? 'step' : undefined}
              disabled={changingStep || (!listing && index > 0)}
              onClick={() => go(key)}
            >
              {index + 1}. {title}
            </Button>
          ))}
        </nav>
        <p role="status">
          {saving ? 'Saving…' : saved || 'Your draft is private until published.'}
        </p>
      </aside>
      <div className="wizard-main">
        <Card
          className="form-card"
          onSubmit={(e) => {
            e.preventDefault();
            go(WIZARD_STEPS[Math.min(current + 1, 8)][0]);
          }}
          as="form"
        >
          <h2>{WIZARD_STEPS[current][1]}</h2>
          {listing?.reviewFeedback && (
            <p className="review-feedback">
              <strong>Review feedback:</strong> {listing.reviewFeedback}
            </p>
          )}
          {actualStep === 'property' && (
            <>
              <p>Help guests understand the kind of place you offer.</p>
              {select('propertyType', 'Property type', PROPERTY_TYPES)}
              {select('roomType', 'Type of place', ROOM_TYPES)}
            </>
          )}
          {actualStep === 'location' && (
            <>
              <p>Your exact address and pin stay private. Public maps show an approximate area.</p>
              {['line1', 'city', 'region', 'country', 'postalCode'].map((key, index) =>
                field(
                  `address.${key}`,
                  ['Street address', 'City', 'Region', 'Country', 'Postal code'][index],
                ),
              )}
              {field('neighbourhood', 'Neighbourhood')}
              {field('timezone', 'IANA timezone', {
                placeholder: 'Africa/Cairo',
                list: 'timezones',
              })}
              <datalist id="timezones">
                {['Africa/Cairo', 'Europe/Berlin', 'Europe/London', 'UTC'].map((zone) => (
                  <option key={zone} value={zone} />
                ))}
              </datalist>
              {features.geocoding ? (
                <>
                  <p>
                    Find on map sends the entered address to the map provider. You can place the pin
                    manually.
                  </p>
                  <Button
                    type="button"
                    variant="secondary"
                    disabled={geocoder.isPending}
                    onClick={() =>
                      geocoder.mutate({
                        q: Object.values(getValues('address')).filter(Boolean).join(', '),
                      })
                    }
                  >
                    {geocoder.isPending ? 'Finding…' : 'Find on map'}
                  </Button>
                  {geocoder.error && <p role="alert">{geocoder.error.message}</p>}
                  {geocoder.data?.length === 0 && <p>No matches. Place the pin manually.</p>}
                  {geocoder.data?.map((result) => (
                    <Button
                      key={result.label}
                      type="button"
                      variant="secondary"
                      onClick={() => {
                        setValue('latitude', result.latitude, {
                          shouldDirty: true,
                        });
                        setValue('longitude', result.longitude, {
                          shouldDirty: true,
                        });
                      }}
                    >
                      {result.label}
                    </Button>
                  ))}
                </>
              ) : (
                <p>Map lookup is not configured. Place the pin or enter coordinates manually.</p>
              )}
              <Suspense fallback={<Skeleton className="boot-skeleton" />}>
                <LocationPin
                  latitude={values.latitude}
                  longitude={values.longitude}
                  onChange={({ lat, lng }) => {
                    setValue('latitude', Number(lat.toFixed(6)), {
                      shouldDirty: true,
                    });
                    setValue('longitude', Number(lng.toFixed(6)), {
                      shouldDirty: true,
                    });
                  }}
                />
              </Suspense>
              <FormRow className="form-row">
                {field('latitude', 'Latitude', {
                  type: 'number',
                  step: 'any',
                  min: -90,
                  max: 90,
                })}
                {field('longitude', 'Longitude', {
                  type: 'number',
                  step: 'any',
                  min: -180,
                  max: 180,
                })}
              </FormRow>
            </>
          )}
          {actualStep === 'capacity' && (
            <>
              {[
                ['guests', 'Maximum guests', 1, 16],
                ['bedrooms', 'Bedrooms', 0, 50],
                ['beds', 'Beds', 1, 50],
                ['bathrooms', 'Bathrooms', 0, 50],
              ].map(([key, label, min, max]) =>
                field(`capacity.${key}`, label, {
                  type: 'number',
                  min,
                  max,
                  step: key === 'bathrooms' ? 0.5 : 1,
                }),
              )}
            </>
          )}
          {actualStep === 'amenities' && (
            <>
              {Object.entries(AMENITY_GROUPS).map(([group, items]) => (
                <fieldset key={group}>
                  <legend>{group}</legend>
                  <div className="amenity-checks">
                    {items.map((item) => (
                      <label key={item} className="checkbox-label">
                        <input type="checkbox" value={item} {...register('amenities')} />
                        {item.replaceAll('_', ' ')}
                      </label>
                    ))}
                  </div>
                </fieldset>
              ))}
              <fieldset>
                <legend>Categories · choose up to 3</legend>
                {CATEGORIES.map((category) => (
                  <label key={category} className="checkbox-label">
                    <input
                      type="checkbox"
                      value={category}
                      {...register('categories')}
                      disabled={
                        (values.categories?.length ?? 0) >= 3 &&
                        !values.categories.includes(category)
                      }
                    />
                    {category}
                  </label>
                ))}
              </fieldset>
            </>
          )}
          {actualStep === 'photos' && listing && <PhotoManager listing={listing} />}
          {actualStep === 'basics' && (
            <>
              {field('title', 'Title', {
                maxLength: 50,
              })}
              {textArea('description', 'Description', 500)}
            </>
          )}
          {actualStep === 'pricing' && (
            <>
              {field('pricing.pricePerNight', `Nightly price (${currency})`, {
                type: 'number',
                min: 0,
                step: 0.01,
              })}
              {field('pricing.weekendPrice', `Weekend price (${currency}, optional)`, {
                type: 'number',
                min: 0,
                step: 0.01,
              })}
              {field('pricing.cleaningFee', `Cleaning fee (${currency})`, {
                type: 'number',
                min: 0,
                step: 0.01,
              })}
              {field('pricing.weeklyDiscountBps', 'Weekly discount (%)', {
                type: 'number',
                min: 0,
                max: 100,
                step: 0.01,
              })}
              {field('pricing.monthlyDiscountBps', 'Monthly discount (%)', {
                type: 'number',
                min: 0,
                max: 100,
                step: 0.01,
              })}
              <h2>Promotions</h2>
              <p>The largest eligible discount applies. Enter 0% to turn a promotion off.</p>
              {field('pricing.earlyBirdDays', 'Early-bird minimum days ahead', {
                type: 'number',
                min: 0,
                max: 366,
              })}
              {field('pricing.earlyBirdDiscountBps', 'Early-bird discount (%)', {
                type: 'number',
                min: 0,
                max: 100,
                step: 0.01,
              })}
              {field('pricing.lastMinuteDays', 'Last-minute maximum days ahead', {
                type: 'number',
                min: 0,
                max: 366,
              })}
              {field('pricing.lastMinuteDiscountBps', 'Last-minute discount (%)', {
                type: 'number',
                min: 0,
                max: 100,
                step: 0.01,
              })}
              <PricingPreview
                timezone={values.timezone || 'UTC'}
                price={values.pricing?.pricePerNight}
                pricing={previewPricing}
              />
            </>
          )}
          {actualStep === 'settings' && (
            <>
              {checkbox('settings.instantBook', 'Instant book (uncheck for requests)')}
              <FormRow className="form-row">
                {field('settings.minNights', 'Minimum nights', {
                  type: 'number',
                  min: 1,
                  max: 366,
                })}
                {field('settings.maxNights', 'Maximum nights', {
                  type: 'number',
                  min: 1,
                  max: 366,
                })}
              </FormRow>
              {field('settings.advanceNoticeDays', 'Advance notice (days)', {
                type: 'number',
                min: 0,
                max: 7,
              })}
              {select('settings.bookingWindowMonths', 'Booking window (months)', [3, 6, 12], true)}
              <FormRow className="form-row">
                {field('settings.checkInFrom', 'Check-in from', {
                  type: 'time',
                })}
                {field('settings.checkInTo', 'Check-in until', {
                  type: 'time',
                })}
                {field('settings.checkOut', 'Checkout time', {
                  type: 'time',
                })}
              </FormRow>
              {select('settings.cancellationPolicy', 'Cancellation policy', CANCELLATION_POLICIES)}
              <h3>House rules</h3>
              <p>Maximum guests: {values.capacity?.guests}. Change this in Capacity.</p>
              {checkbox('houseRules.pets', 'Pets allowed')}
              {checkbox('houseRules.smoking', 'Smoking allowed')}
              {checkbox('houseRules.events', 'Events allowed')}
              {field('houseRules.quietHours', 'Quiet hours')}
              {textArea('houseRules.additional', 'Additional house rules', 500)}
              <h3>Safety</h3>
              {checkbox('safety.smokeAlarm', 'Smoke alarm')}
              {checkbox('safety.carbonMonoxideAlarm', 'Carbon monoxide alarm')}
              {checkbox('safety.exteriorCamera', 'Exterior security camera')}
              {values.safety?.exteriorCamera &&
                field('safety.cameraDetails', 'Exterior camera details', {
                  maxLength: 500,
                })}
              {textArea('checkInInstructions', 'Private check-in instructions', 2000)}
            </>
          )}
          {actualStep === 'review' && listing && (
            <>
              <div className="review-summary">
                <h3>{listing.title || 'Untitled listing'}</h3>
                <p>{listing.description || 'Add a description.'}</p>
                <p>
                  {[
                    listing.propertyType || 'Choose a property type',
                    listing.roomType || 'Choose a room type',
                    listing.capacity?.guests
                      ? formatCount(listing.capacity.guests, 'guest')
                      : 'Set guest capacity',
                    listing.address?.city || 'Add a city',
                  ].join(' · ')}
                </p>
                <p>
                  {formatCount(listing.photos?.length ?? 0, 'photo')} ·{' '}
                  {formatCount(listing.amenities?.length ?? 0, 'amenity')}
                </p>
                <p>Status: {listing.status}</p>
              </div>
              <div className="photo-manager">
                {listing.photos.map((photo) => (
                  <ListingPhoto
                    key={photo._id}
                    src={photo.url}
                    widths={photo.widths}
                    alt={photo.caption || listing.title}
                  />
                ))}
              </div>
              <p>
                <strong>Private address:</strong>{' '}
                {[listing.address?.line1, listing.address?.city, listing.address?.country]
                  .filter(Boolean)
                  .join(', ') || 'Add your property address.'}
              </p>
              <p>
                {listing.timezone} · {listing.settings.cancellationPolicy} cancellation ·{' '}
                {listing.settings.minNights}–{listing.settings.maxNights} nights
              </p>
              <h3>Publication checklist</h3>
              {(missing.length ? missing : listing.missingSteps).length ? (
                <ul>
                  {(missing.length ? missing : listing.missingSteps).map((item) => (
                    <li key={item.step}>
                      <Link to={`/hosting/listings/${listing._id}/edit/${item.step}`}>
                        {item.message}
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <p>All required steps are complete.</p>
              )}
              <p>
                {approvalRequired
                  ? 'Your listing will enter the admin review queue. Feedback will appear here and on My listings.'
                  : 'Publishing makes your listing visible to guests and opens your hosting workspace.'}
              </p>
              <Button
                type="button"
                disabled={
                  publish.isPending ||
                  ['listed', 'pending_review', 'suspended'].includes(listing.status)
                }
                onClick={async () => {
                  setError('');
                  try {
                    const result = await publish.mutateAsync({
                      id: listing._id,
                    });
                    acceptUser(result.user);
                    navigate('/hosting/listings');
                  } catch (e) {
                    setMissing(e.details || []);
                    setError(e.message);
                  }
                }}
              >
                {publish.isPending
                  ? 'Submitting…'
                  : approvalRequired
                    ? 'Submit for review'
                    : 'Publish listing'}
              </Button>
            </>
          )}
          {error && (
            <p role="alert" className="field-error">
              {error}
            </p>
          )}
          <Inline className="wizard-actions">
            {current > 0 && (
              <Button
                type="button"
                variant="secondary"
                disabled={changingStep}
                onClick={() => go(WIZARD_STEPS[current - 1][0])}
              >
                Back
              </Button>
            )}
            {current < 8 && (
              <Button type="submit" disabled={changingStep}>
                Save and continue
              </Button>
            )}
            <Button
              type="button"
              variant="secondary"
              disabled={changingStep}
              onClick={() => go(null, true)}
            >
              Save and exit
            </Button>
          </Inline>
        </Card>
        {listing && <QualityChecklist listing={listing} onNavigate={go} />}
        {listing && actualStep === 'review' && <CalendarExport id={listing._id} />}
      </div>
    </div>
  );
}
function NewDraft() {
  const navigate = useNavigate();
  const { mutateAsync, error, reset } = useDraftMutation('createDraft');
  const pending = useRef();
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    // Strict Mode replays effects; one promise prevents duplicate blank drafts.
    pending.current ??= mutateAsync({});
    pending.current
      .then((draft) => {
        if (active)
          navigate(`/hosting/listings/${draft._id}/edit/property`, {
            replace: true,
          });
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [mutateAsync, navigate, attempt]);
  return (
    <PageContainer className="content-page">
      <PageHeader>Start your listing</PageHeader>
      {error ? (
        <ErrorState
          message={error.message}
          onRetry={() => {
            pending.current = undefined;
            reset();
            setAttempt((value) => value + 1);
          }}
        />
      ) : (
        <>
          <p role="status">Preparing your private draft…</p>
          <Skeleton className="boot-skeleton" />
        </>
      )}
    </PageContainer>
  );
}
export function DraftEditorPage() {
  const { id, step = 'property' } = useParams();
  const query = useDraft(id);
  if (!id) return <NewDraft />;
  if (query.error?.status === 403) return <Navigate to="/access-denied" replace />;
  return (
    <PageContainer className="content-page wizard-page">
      <Link className="text-link" to="/hosting/listings">
        ← My listings
      </Link>
      {!query.data && <PageHeader title="Edit your listing" />}
      {id && query.isPending ? (
        <Skeleton className="boot-skeleton" />
      ) : id && query.isError ? (
        <ErrorState message={query.error.message} onRetry={() => query.refetch()} />
      ) : (
        <Wizard key={`${id || 'new'}-${step}`} listing={query.data} step={step} />
      )}
    </PageContainer>
  );
}
