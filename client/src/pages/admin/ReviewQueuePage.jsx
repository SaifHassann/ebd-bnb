import { useState } from 'react';
import { Link } from 'react-router';
import { useAdminRead, useAdminWrite } from '../../hooks/useAdmin.js';
import { QueryView } from '../../components/admin/AdminTools.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { Input } from '../../components/ui/Input.jsx';
import { Dialog } from '../../components/ui/Dialog.jsx';
import { ListingPhoto } from '../../components/listings/ListingPhoto.jsx';
export function ReviewQueuePage() {
  const [page, setPage] = useState(1),
    [selected, setSelected] = useState(null),
    [reason, setReason] = useState(''),
    [message, setMessage] = useState('');
  const query = useAdminRead('/listing-reviews', { page }),
    mutation = useAdminWrite();
  const decide = async (event) => {
    event.preventDefault();
    try {
      await mutation.mutateAsync({
        path: `/listing-reviews/${selected.listing._id}/decision`,
        method: 'POST',
        body: { decision: selected.decision, reason },
      });
      setMessage(
        selected.decision === 'approve'
          ? 'Listing approved and host access granted'
          : 'Listing returned to draft with your feedback',
      );
      setSelected(null);
      setPage(1);
    } catch {
      /* Retain reason for retry. */
    }
  };
  return (
    <section className="admin-page">
      <p className="eyebrow">LISTING STANDARDS</p>
      <h1>Review queue</h1>
      <p>
        Review submitted spaces, then approve publication or return a draft with actionable
        feedback.
      </p>
      {message && <p role="status">{message}</p>}
      <QueryView query={query} empty="All caught up — no listings are awaiting review.">
        {({ data, total }) => (
          <>
            {!data.length ? (
              <div className="admin-panel">
                <h2>All caught up</h2>
                <p>No listings are awaiting review.</p>
              </div>
            ) : (
              <div className="review-queue">
                {data.map((listing) => (
                  <article key={listing._id} className="admin-panel">
                    <ListingPhoto
                      src={listing.photos[0]?.url}
                      widths={listing.photos[0]?.widths}
                      alt={listing.photos[0]?.caption || listing.title}
                    />
                    <span className="status-badge">pending_review</span>
                    <h2>{listing.title}</h2>
                    <p>
                      {listing.address?.city}, {listing.address?.country} · {listing.photos.length}{' '}
                      photos
                    </p>
                    <p>Quality score: {listing.quality.score}/100</p>
                    <p>{listing.description}</p>
                    <div className="form-actions">
                      <Link
                        className="text-link"
                        to={`/hosting/listings/${listing._id}/edit/review`}
                      >
                        Inspect all details
                      </Link>
                      {['approve', 'reject'].map((decision) => (
                        <Button
                          key={decision}
                          variant={decision === 'reject' ? 'secondary' : 'primary'}
                          onClick={() => {
                            mutation.reset();
                            setReason('');
                            setSelected({ listing, decision });
                          }}
                        >
                          {decision === 'approve' ? 'Approve' : 'Reject'}
                        </Button>
                      ))}
                    </div>
                  </article>
                ))}
              </div>
            )}
            <div className="form-actions">
              <Button variant="secondary" disabled={page === 1} onClick={() => setPage(page - 1)}>
                Previous
              </Button>
              <span>
                Page {page} of {Math.max(1, Math.ceil(total / 20))}
              </span>
              <Button
                variant="secondary"
                disabled={page * 20 >= total}
                onClick={() => setPage(page + 1)}
              >
                Next
              </Button>
            </div>
          </>
        )}
      </QueryView>
      <Dialog
        open={Boolean(selected)}
        title={selected?.decision === 'approve' ? 'Approve listing' : 'Reject listing'}
        onClose={() => {
          if (!mutation.isPending) setSelected(null);
        }}
      >
        <form onSubmit={decide}>
          <p>{selected?.listing.title}</p>
          <Input
            label="Reason / host feedback"
            required
            minLength={3}
            maxLength={500}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
          {mutation.error && <p role="alert">{mutation.error.message}</p>}
          <Button type="submit" disabled={mutation.isPending}>
            {mutation.isPending ? 'Saving…' : 'Confirm decision'}
          </Button>
        </form>
      </Dialog>
    </section>
  );
}
