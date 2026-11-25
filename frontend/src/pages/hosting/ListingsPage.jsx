import { Card } from '../../components/ui/Card.jsx';
import { Badge } from '../../components/ui/Badge.jsx';
import { PageHeader, Inline, PageContainer } from '../../components/layout/Layout.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { QualityChecklist } from '../../components/hosting/QualityChecklist.jsx';
import { ListingPhoto } from '../../components/listings/ListingPhoto.jsx';
import { useHostingAction } from '../../hooks/useHosting.js';
import { useState } from 'react';
import { Link } from 'react-router';
import { useDrafts, useDraftMutation } from '../../hooks/useDrafts.js';
import { useConfig } from '../../context/ConfigContext.jsx';
import { formatMoney, formatCount } from '../../lib/format.js';
import { Button } from '../../components/ui/Button.jsx';
import { Dialog } from '../../components/ui/Dialog.jsx';
import { Skeleton } from '../../components/ui/Skeleton.jsx';
import { ErrorState } from '../../components/ui/ErrorState.jsx';
import { EmptyState } from '../../components/ui/EmptyState.jsx';
export function ListingsPage() {
  const { user } = useAuth();
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState(null);
  const query = useDrafts(page);
  const remove = useDraftMutation('deleteDraft');
  const unlist = useHostingAction('unlistListing');
  const { currency } = useConfig();
  const confirm = async () => {
    try {
      await remove.mutateAsync(selected._id);
      setSelected(null);
      setPage(1);
    } catch {
      /* The dialog keeps the failure visible for retry. */
    }
  };
  return (
    <PageContainer className="content-page">
      <PageHeader
        eyebrow={<>YOUR SPACES</>}
        actions={
          <Link className="button button-primary" to="/hosting/listings/new">
            Create a listing
          </Link>
        }
        subtitle={
          <>Keep your ideas in one place. Save and return to your listing whenever you’re ready.</>
        }
      >
        My listings
      </PageHeader>

      {unlist.error && <p role="alert">{unlist.error.message}</p>}
      {query.isPending ? (
        <Skeleton className="boot-skeleton" />
      ) : query.isError ? (
        <ErrorState message={query.error.message} onRetry={() => query.refetch()} />
      ) : query.data.data.length === 0 ? (
        <EmptyState
          title="Your first space starts here"
          message="Create a listing to save a draft of your place."
        />
      ) : (
        <>
          <div className="draft-grid">
            {query.data.data.map((listing, index) => (
              <Card className="draft-card" key={listing._id} as="article">
                <ListingPhoto
                  src={listing.photos[0]?.url}
                  widths={listing.photos[0]?.widths}
                  alt={listing.photos[0]?.caption || listing.title || 'Your listing'}
                />
                <Badge className="status-badge">{listing.status}</Badge>
                <h2>{listing.title || 'Untitled listing'}</h2>
                <p>{listing.description || 'Add a description to tell guests about your space.'}</p>
                <p>
                  {listing.pricePerNight === undefined
                    ? 'Nightly price not set'
                    : `${formatMoney(listing.pricePerNight, currency)} / night`}
                </p>
                <p>
                  {listing.missingSteps.length
                    ? `${formatCount(listing.missingSteps.length, 'required step')} to complete`
                    : listing.status === 'listed'
                      ? 'Published and complete'
                      : 'Ready to publish'}{' '}
                  ·{' '}
                  {listing.ratingSummary.count
                    ? `${listing.ratingSummary.avg.toFixed(1)} (${formatCount(listing.ratingSummary.count, 'review')})`
                    : 'New · no reviews'}
                </p>
                {listing.reviewFeedback && (
                  <p className="review-feedback">
                    <strong>Review feedback:</strong> {listing.reviewFeedback}
                  </p>
                )}
                <QualityChecklist
                  listing={listing}
                  label={
                    'Listing quality for ' +
                    (listing.title || 'untitled listing') +
                    ', item ' +
                    (index + 1)
                  }
                />
                <Inline className="form-actions">
                  <Link className="text-link" to={`/hosting/listings/${listing._id}/guidebook`}>
                    Guest guidebook
                  </Link>
                  <Link
                    className="button button-secondary"
                    to={`/hosting/listings/${listing._id}/edit/${listing.missingSteps[0]?.step || 'basics'}`}
                  >
                    Edit listing
                  </Link>
                  <Link className="text-link" to={`/hosting/listings/${listing._id}/edit/review`}>
                    {listing.status === 'unlisted' ? 'Review and relist' : 'Preview listing'}
                  </Link>
                  {user.roles.some((r) => ['host', 'admin'].includes(r)) && (
                    <Link className="text-link" to={`/hosting/listings/${listing._id}/calendar`}>
                      Calendar & iCal
                    </Link>
                  )}
                  {['listed', 'pending_review'].includes(listing.status) && (
                    <Button
                      variant="secondary"
                      disabled={unlist.isPending}
                      onClick={() =>
                        unlist.mutate({
                          id: listing._id,
                        })
                      }
                    >
                      {listing.status === 'pending_review' ? 'Withdraw submission' : 'Unlist'}
                    </Button>
                  )}
                  {listing.status === 'listed' && (
                    <Link className="text-link" to={`/rooms/${listing._id}`}>
                      View listing
                    </Link>
                  )}
                  <Button
                    variant="secondary"
                    onClick={() => {
                      remove.reset();
                      setSelected(listing);
                    }}
                  >
                    Delete
                  </Button>
                </Inline>
              </Card>
            ))}
          </div>
          <div className="listing-pagination">
            <Button variant="secondary" disabled={page === 1} onClick={() => setPage(page - 1)}>
              Previous
            </Button>
            <span>
              Page {page} of {Math.max(1, Math.ceil(query.data.total / 20))}
            </span>
            <Button
              variant="secondary"
              disabled={page * 20 >= query.data.total}
              onClick={() => setPage(page + 1)}
            >
              Next
            </Button>
          </div>
        </>
      )}
      <Dialog
        open={Boolean(selected)}
        onClose={() => {
          if (!remove.isPending) setSelected(null);
        }}
        title="Delete this listing?"
      >
        <p>
          {selected?.title || 'Untitled listing'} will be removed from your listings. Listings with
          active requests, payment holds or stays cannot be deleted.
        </p>
        {remove.error && (
          <p role="alert" className="field-error">
            {remove.error.message}
          </p>
        )}
        <Inline className="form-actions">
          <Button variant="danger" onClick={confirm} disabled={remove.isPending}>
            {remove.isPending ? 'Deleting…' : 'Delete listing'}
          </Button>
          <Button variant="secondary" onClick={() => setSelected(null)} disabled={remove.isPending}>
            Keep listing
          </Button>
        </Inline>
      </Dialog>
    </PageContainer>
  );
}
