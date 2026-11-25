import { Navigate } from 'react-router';
import { Skeleton } from './Skeleton.jsx';
import { ErrorState } from './ErrorState.jsx';
import { EmptyState } from './EmptyState.jsx';
export function QueryState({ query, children, empty, redirectForbidden = false }) {
  if (query.isPending)
    return (
      <div aria-busy="true">
        <p role="status">Loading…</p>
        <Skeleton className="boot-skeleton" />
      </div>
    );
  if (redirectForbidden && query.error?.status === 403)
    return <Navigate to="/access-denied" replace />;
  if (query.isError) return <ErrorState message={query.error.message} onRetry={query.refetch} />;
  if (empty && !query.data.data?.length)
    return (
      <EmptyState title={empty.title}>
        {empty.message}
        {empty.action}
      </EmptyState>
    );
  return children(query.data);
}
