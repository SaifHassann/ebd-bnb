import { useState } from 'react';
import { Link } from 'react-router';
import { useDrafts, useDraftMutation } from '../../hooks/useDrafts.js';
import { useConfig } from '../../context/ConfigContext.jsx';
import { formatMoney } from '../../lib/format.js';
import { Button } from '../../components/ui/Button.jsx';
import { Dialog } from '../../components/ui/Dialog.jsx';
import { Skeleton } from '../../components/ui/Skeleton.jsx';
import { ErrorState } from '../../components/ui/ErrorState.jsx';
import { EmptyState } from '../../components/ui/EmptyState.jsx';
export function ListingsPage() {
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState(null);
  const query = useDrafts(page);
  const remove = useDraftMutation('deleteDraft');
  const { currency } = useConfig();
  const confirm = async () => {
    try {
      await remove.mutateAsync(selected._id);
      setSelected(null);
    } catch {
      /* The dialog keeps the failure visible for retry. */
    }
  };
  return (
    <section className="content-page">
      <div className="section-heading">
        <div>
          <p className="eyebrow">YOUR SPACES</p>
          <h1>My listings</h1>
        </div>
        <Link className="button button-primary" to="/hosting/listings/new">
          Create a listing
        </Link>
      </div>
      <p>Keep your ideas in one place. Save and return to your listing whenever you’re ready.</p>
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
            {query.data.data.map((listing) => (
              <article className="draft-card" key={listing._id}>
                <span className="status-badge">{listing.status}</span>
                <h2>{listing.title || 'Untitled listing'}</h2>
                <p>{listing.description || 'Add a description to tell guests about your space.'}</p>
                <p>
                  {listing.pricePerNight === undefined
                    ? 'Nightly price not set'
                    : `${formatMoney(listing.pricePerNight, currency)} / night`}
                </p>
                <div className="form-actions">
                  <Link
                    className="button button-secondary"
                    to={`/hosting/listings/${listing._id}/edit/basics`}
                  >
                    Edit listing
                  </Link>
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
                </div>
              </article>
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
        <div className="form-actions">
          <Button onClick={confirm} disabled={remove.isPending}>
            {remove.isPending ? 'Deleting…' : 'Delete listing'}
          </Button>
          <Button variant="secondary" onClick={() => setSelected(null)} disabled={remove.isPending}>
            Keep listing
          </Button>
        </div>
      </Dialog>
    </section>
  );
}
