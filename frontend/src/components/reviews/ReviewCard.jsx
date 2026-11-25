import { useState } from 'react';
import { Link } from 'react-router';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { reviewResponseSchema } from '@ebd/shared';
import { useAuth } from '../../context/AuthContext.jsx';
import { useReviewAction } from '../../hooks/useReviews.js';
import { Card } from '../ui/Card.jsx';
import { Avatar } from '../ui/Avatar.jsx';
import { Button } from '../ui/Button.jsx';
import { Dialog } from '../ui/Dialog.jsx';
import { Inline, Stack } from '../layout/Layout.jsx';
import { ReportButton } from '../booking/ReportDialog.jsx';
import { formatDate } from '../../lib/format.js';
export function ReviewCard({ review, heading: Heading = 'h3' }) {
  const ResponseHeading = Heading === 'h2' ? 'h3' : 'h4';
  const { user } = useAuth(),
    [respond, setRespond] = useState(false),
    action = useReviewAction();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({ resolver: zodResolver(reviewResponseSchema) });
  const name = [review.author.firstName, review.author.lastName].filter(Boolean).join(' ');
  const submit = handleSubmit(async (body) => {
    try {
      await action.mutateAsync({ path: `/reviews/${review._id}/response`, body });
      setRespond(false);
    } catch {
      /* Keep the response for retry. */
    }
  });
  return (
    <Card as="article" className="review-card">
      <Stack>
        <Inline>
          <Avatar user={review.author} />
          <div>
            <Heading className="review-author">
              {review.author._id ? (
                <Link className="text-link" to={`/users/${review.author._id}`}>
                  {name}
                </Link>
              ) : (
                name
              )}
            </Heading>
            <p className="muted">
              {formatDate(review.publishedAt || review.createdAt)} ·{' '}
              {review.direction === 'host_to_guest' ? 'From a host' : 'From a guest'}
            </p>
          </div>
        </Inline>
        <p className="review-score">
          <span aria-hidden="true">★</span> {review.ratings.overall} / 5
        </p>
        <p className="review-comment">{review.comment}</p>
        {!review.publishedAt && (
          <p className="notice">
            Your review is private until both sides submit or the review window closes.
          </p>
        )}
        {review.hostResponse && (
          <Stack className="host-response">
            <ResponseHeading>Host response</ResponseHeading>
            <p className="review-comment">{review.hostResponse.text}</p>
            <p className="muted">{formatDate(review.hostResponse.at)}</p>
          </Stack>
        )}
        {review.publishedAt && (
          <Inline>
            {review.direction === 'guest_to_listing' &&
              review.subjectUserId === user?._id &&
              user?.emailVerifiedAt &&
              user.roles.includes('host') &&
              !review.hostResponse && (
                <Button variant="secondary" onClick={() => setRespond(true)}>
                  Respond to review
                </Button>
              )}
            <ReportButton title="Report review" targetType="review" targetId={review._id} />
          </Inline>
        )}
        {action.isSuccess && <p role="status">Your public response was posted.</p>}
        {respond && (
          <Dialog
            open
            onClose={() => !action.isPending && setRespond(false)}
            title="Respond to review"
          >
            <form onSubmit={submit}>
              <Stack>
                <div className="field">
                  <label htmlFor={`response-${review._id}`}>Public response</label>
                  <textarea
                    id={`response-${review._id}`}
                    rows={5}
                    maxLength={1000}
                    {...register('text')}
                    aria-invalid={Boolean(errors.text)}
                  />
                  {errors.text && <p role="alert">{errors.text.message}</p>}
                </div>
                <p className="muted">
                  You can post one response. It will be visible alongside this review.
                </p>
                {action.error && <p role="alert">{action.error.message}</p>}
                <Button type="submit" disabled={action.isPending}>
                  {action.isPending ? 'Posting…' : 'Post response'}
                </Button>
              </Stack>
            </form>
          </Dialog>
        )}
      </Stack>
    </Card>
  );
}
