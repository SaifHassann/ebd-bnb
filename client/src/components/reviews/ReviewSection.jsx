import { useState } from 'react';
import { REVIEW_CATEGORIES } from '@ebd/shared';
import { useReviews } from '../../hooks/useReviews.js';
import { Section, Stack } from '../layout/Layout.jsx';
import { Button } from '../ui/Button.jsx';
import { Dialog } from '../ui/Dialog.jsx';
import { QueryState } from '../ui/QueryState.jsx';
import { Pager } from '../admin/AdminTools.jsx';
import { ReviewCard } from './ReviewCard.jsx';
import { formatCount } from '../../lib/format.js';
export function ReviewSection({ path, summary }) {
  const [open, setOpen] = useState(false),
    [page, setPage] = useState(1);
  const preview = useReviews(path, { limit: 3 });
  const all = useReviews(path, { page, limit: 10 }, { enabled: open });
  return (
    <Section id="reviews" aria-label="Reviews">
      <h2>Reviews</h2>
      {summary?.count > 0 && (
        <div className="rating-summary">
          <Stack>
            <p className="rating-number">{summary.count < 3 ? 'New' : summary.avg.toFixed(2)}</p>
            <p>
              {formatCount(summary.count, 'review')} · {summary.avg.toFixed(2)} out of 5
            </p>
            <p className="muted">From guests who completed a stay.</p>
          </Stack>
          <div className="category-scores">
            {REVIEW_CATEGORIES.map(([key, title]) => (
              <div key={key}>
                <span>{title}</span>
                <meter
                  min="0"
                  max="5"
                  value={summary.categories?.[key] ?? 0}
                  aria-label={`${title} score`}
                />
                <strong>{(summary.categories?.[key] ?? 0).toFixed(1)}</strong>
              </div>
            ))}
          </div>
        </div>
      )}
      <QueryState
        query={preview}
        empty={{
          title: 'No published reviews yet',
          message:
            'Reviews appear after both sides have shared their experience, or after the 14-day window closes.',
        }}
      >
        {(result) => (
          <>
            <div className="reviews-grid">
              {result.data.map((review) => (
                <ReviewCard key={review._id} review={review} />
              ))}
            </div>
            <Button variant="secondary" onClick={() => setOpen(true)}>
              Show all {formatCount(result.total, 'review')}
            </Button>
          </>
        )}
      </QueryState>
      {open && (
        <Dialog title="All reviews" open onClose={() => setOpen(false)}>
          <QueryState query={all}>
            {() => (
              <Stack>
                {all.data?.data.map((review) => (
                  <ReviewCard key={review._id} review={review} />
                ))}
                {all.data && <Pager result={all.data} onPage={setPage} />}
              </Stack>
            )}
          </QueryState>
        </Dialog>
      )}
    </Section>
  );
}
