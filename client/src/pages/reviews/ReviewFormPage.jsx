import { useParams, Link, useLocation, Navigate } from 'react-router';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { REVIEW_CATEGORIES, guestReviewSchema, hostReviewSchema } from '@ebd/shared';
import { PageContainer, PageHeader, Stack, FormRow } from '../../components/layout/Layout.jsx';
import { QueryState } from '../../components/ui/QueryState.jsx';
import { Card } from '../../components/ui/Card.jsx';
import { Select } from '../../components/ui/Select.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { ReviewCard } from '../../components/reviews/ReviewCard.jsx';
import { useReviews, useReviewAction } from '../../hooks/useReviews.js';
import { formatDate } from '../../lib/format.js';
function ReviewForm({ data, id }) {
  const guest = data.direction === 'guest_to_listing',
    action = useReviewAction();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({ resolver: zodResolver(guest ? guestReviewSchema : hostReviewSchema) });
  const submit = handleSubmit(async (body) => {
    try {
      await action.mutateAsync({ path: `/bookings/${id}/reviews`, body });
    } catch {
      /* Preserve feedback for retry. */
    }
  });
  return (
    <Card>
      <form onSubmit={submit}>
        <Stack space="section">
          <Stack>
            <h2>How was your {guest ? 'stay' : 'guest'}?</h2>
            <p>
              Share an honest account of your experience. Your review cannot be edited after
              submission.
            </p>
          </Stack>
          <FormRow>
            {[['overall', 'Overall'], ...(guest ? REVIEW_CATEGORIES : [])].map(([key, title]) => (
              <div className="field" key={key}>
                <label htmlFor={`rating-${key}`}>{title}</label>
                <Select
                  id={`rating-${key}`}
                  {...register(`ratings.${key}`, { valueAsNumber: true })}
                  defaultValue=""
                  aria-invalid={Boolean(errors.ratings?.[key])}
                  aria-describedby={errors.ratings?.[key] ? `error-${key}` : undefined}
                >
                  <option value="" disabled>
                    Choose a rating
                  </option>
                  {[5, 4, 3, 2, 1].map((score) => (
                    <option key={score} value={score}>
                      {score} — {['', 'Poor', 'Fair', 'Good', 'Very good', 'Excellent'][score]}
                    </option>
                  ))}
                </Select>
                {errors.ratings?.[key] && (
                  <p className="field-error" id={`error-${key}`}>
                    {errors.ratings[key].message}
                  </p>
                )}
              </div>
            ))}
          </FormRow>
          <div className="field">
            <label htmlFor="review-comment">Your review</label>
            <textarea
              id="review-comment"
              rows={6}
              minLength={20}
              maxLength={1000}
              {...register('comment')}
              aria-describedby="review-comment-help"
              aria-invalid={Boolean(errors.comment)}
            />
            <p className={errors.comment ? 'field-error' : 'muted'} id="review-comment-help">
              {errors.comment?.message ||
                '20–1,000 characters. Keep private details such as addresses and contact information out of your review.'}
            </p>
          </div>
          {action.error && <p role="alert">{action.error.message}</p>}
          <Button type="submit" disabled={action.isPending}>
            {action.isPending ? 'Submitting…' : 'Submit review'}
          </Button>
        </Stack>
      </form>
    </Card>
  );
}
export function ReviewFormPage() {
  const { id } = useParams(),
    { pathname } = useLocation(),
    hosting = pathname.startsWith('/hosting');
  const query = useReviews(`/bookings/${id}/reviews`);
  return (
    <PageContainer width="narrow">
      <Link className="text-link" to={hosting ? '/hosting/reviews?tab=pending' : `/trips/${id}`}>
        ← {hosting ? 'Hosting reviews' : 'Trip details'}
      </Link>
      <PageHeader
        eyebrow="EVERY EXPERIENCE HELPS"
        title={hosting ? 'Review your guest' : 'Review your stay'}
        subtitle="Reviews from real stays help the community travel with confidence."
      />
      <QueryState query={query} redirectForbidden>
        {(data) =>
          !hosting && data.direction === 'host_to_guest' ? (
            <Navigate to={`/hosting/reviews/${id}`} replace />
          ) : (
            <Stack space="section">
              <Card>
                <Stack>
                  <h2>{data.booking.title}</h2>
                  <p>
                    {formatDate(data.booking.checkIn)} – {formatDate(data.booking.checkOut)}
                  </p>
                  {data.closesAt && (
                    <p>Review window closes {formatDate(data.closesAt, 'datetime')}.</p>
                  )}
                  <p>
                    Reviews are published when both sides submit, or when the 14-day window closes.
                  </p>
                </Stack>
              </Card>
              {data.ownReview ? (
                <Stack>
                  <p role="status" className="notice">
                    {data.ownReview.publishedAt
                      ? 'Your review is published. Thank you for sharing your experience.'
                      : `Your review is submitted. It will be visible after both sides submit, or on ${formatDate(data.closesAt, 'datetime')}.`}
                  </p>
                  <ReviewCard review={data.ownReview} />
                </Stack>
              ) : data.eligible ? (
                <ReviewForm data={data} id={id} />
              ) : (
                <Card>
                  <p>{data.reason}</p>
                </Card>
              )}
            </Stack>
          )
        }
      </QueryState>
    </PageContainer>
  );
}
