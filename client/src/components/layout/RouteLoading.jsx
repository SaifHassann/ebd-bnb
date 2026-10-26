import { PageContainer, PageHeader } from './Layout.jsx';
import { Skeleton } from '../ui/Skeleton.jsx';
import { Wordmark } from './Wordmark.jsx';

export function RouteLoading() {
  return (
    <PageContainer width="narrow" className="boot-state" aria-busy="true">
      <Wordmark />
      <PageHeader title="Loading your page" />
      <p role="status">Loading your next stay…</p>
      <Skeleton className="boot-skeleton" />
    </PageContainer>
  );
}
