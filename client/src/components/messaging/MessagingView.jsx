import { Skeleton } from '../ui/Skeleton.jsx';
import { ErrorState } from '../ui/ErrorState.jsx';
import { EmptyState } from '../ui/EmptyState.jsx';
export function MessagingView({
  query,
  children,
  empty = 'Your conversations will appear here. Contact a host or open a reservation to get started.',
}) {
  if (query.isPending)
    return (
      <div aria-busy="true">
        <p role="status">Loading…</p>
        <Skeleton className="boot-skeleton" />
      </div>
    );
  if (query.isError) return <ErrorState message={query.error.message} onRetry={query.refetch} />;
  if (query.data.data?.length === 0) return <EmptyState title="Nothing here yet" message={empty} />;
  return children(query.data);
}
