import { useParams, Link, useNavigate, Navigate } from 'react-router';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { draftListingSchema, PROPERTY_TYPES, ROOM_TYPES } from '@ebd/shared';
import { useDraft, useDraftMutation } from '../../hooks/useDrafts.js';
import { useConfig } from '../../context/ConfigContext.jsx';
import { Input } from '../../components/ui/Input.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { Skeleton } from '../../components/ui/Skeleton.jsx';
import { ErrorState } from '../../components/ui/ErrorState.jsx';
import { PricingPreview } from '../../components/hosting/PricingPreview.jsx';
const editorSchema = z.preprocess(
  (values) =>
    Object.fromEntries(
      Object.entries({
        ...values,
        pricePerNight:
          values.pricePerNight === '' ? undefined : Math.round(Number(values.pricePerNight) * 100),
      }).filter(
        ([key, value]) =>
          value !== undefined && !(['propertyType', 'roomType'].includes(key) && value === ''),
      ),
    ),
  draftListingSchema,
);
function DraftForm({ listing }) {
  const navigate = useNavigate();
  const { currency } = useConfig();
  const mutation = useDraftMutation(listing ? 'updateDraft' : 'createDraft');
  const {
    register,
    watch,
    handleSubmit,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(editorSchema),
    defaultValues: {
      title: listing?.title ?? '',
      description: listing?.description ?? '',
      propertyType: listing?.propertyType ?? '',
      roomType: listing?.roomType ?? '',
      pricePerNight: listing?.pricePerNight === undefined ? '' : listing.pricePerNight / 100,
    },
  });
  const save = handleSubmit(async (body) => {
    try {
      await mutation.mutateAsync(listing ? { id: listing._id, body } : body);
      navigate('/hosting/listings');
    } catch {
      /* Show the mutation error without discarding the draft form. */
    }
  });
  return (
    <form className="form-card draft-form" onSubmit={save} noValidate>
      <Input
        label="Title"
        {...register('title')}
        error={errors.title?.message}
        hint="Up to 50 characters"
      />
      <div className="field">
        <label htmlFor="description">Description</label>
        <textarea
          id="description"
          rows="5"
          {...register('description')}
          aria-invalid={Boolean(errors.description)}
          aria-describedby="description-help"
        />
        <p id="description-help" className={errors.description ? 'field-error' : 'muted'}>
          {errors.description?.message ??
            'Tell guests what makes your place special. Up to 500 characters.'}
        </p>
      </div>
      <div className="form-row">
        {[
          ['propertyType', 'Property type', PROPERTY_TYPES],
          ['roomType', 'Type of place', ROOM_TYPES],
        ].map(([field, label, options]) => (
          <div className="field" key={field}>
            <label htmlFor={field}>{label}</label>
            <select id={field} {...register(field)}>
              <option value="">Choose later</option>
              {options.map((option) => (
                <option value={option} key={option}>
                  {option.replaceAll('_', ' ')}
                </option>
              ))}
            </select>
            {errors[field] && <p role="alert">{errors[field].message}</p>}
          </div>
        ))}
      </div>
      <Input
        label={`Nightly price (${currency})`}
        type="number"
        min="0"
        step="0.01"
        {...register('pricePerNight')}
        error={errors.pricePerNight?.message}
        hint={
          listing
            ? 'Leave blank to keep your saved price.'
            : 'You can leave this blank and decide later.'
        }
      />
      <PricingPreview price={watch('pricePerNight')} pricing={listing?.pricing} />
      {mutation.error && (
        <p role="alert" className="field-error">
          {mutation.error.message}
          {mutation.error.details?.map((detail) => (
            <span key={detail.path}> {detail.message}</span>
          ))}
        </p>
      )}
      <div className="form-actions">
        <Button type="submit" disabled={mutation.isPending}>
          {mutation.isPending ? 'Saving…' : listing ? 'Save changes' : 'Save draft'}
        </Button>
        <Link className="text-link" to="/hosting/listings">
          Cancel
        </Link>
      </div>
    </form>
  );
}
export function DraftEditorPage() {
  const { id } = useParams();
  const query = useDraft(id);
  if (query.error?.status === 403) return <Navigate to="/access-denied" replace />;
  return (
    <section className="content-page narrow">
      <Link className="text-link" to="/hosting/listings">
        ← My listings
      </Link>
      <p className="eyebrow">YOUR SPACE, YOUR STORY</p>
      <h1>{id ? 'Edit your listing' : 'Start your listing'}</h1>
      <p>
        {id
          ? 'Update the basics of your space.'
          : 'Start with the basics. Your draft is private and you can return to it at any time.'}
      </p>
      {id && query.isPending ? (
        <Skeleton className="boot-skeleton" />
      ) : id && query.isError ? (
        <ErrorState message={query.error.message} onRetry={() => query.refetch()} />
      ) : (
        <DraftForm key={id ?? 'new'} listing={query.data} />
      )}
    </section>
  );
}
