import { useSearchParams, Link } from 'react-router';
import { useReviews } from '../../hooks/useReviews.js';
import { PageContainer, PageHeader, Stack, Inline } from '../../components/layout/Layout.jsx';
import { QueryState } from '../../components/ui/QueryState.jsx';
import { Card } from '../../components/ui/Card.jsx';
import { Avatar } from '../../components/ui/Avatar.jsx';
import { Pager } from '../../components/admin/AdminTools.jsx';
import { ReviewCard } from '../../components/reviews/ReviewCard.jsx';
import { formatDate } from '../../lib/format.js';
export function HostingReviewsPage() {
  const [params, setParams] = useSearchParams(),
    tab = params.get('tab') || 'received',
    page = Number(params.get('page') || 1);
  const query = useReviews('/hosting/reviews', { tab, page });
  return (
    <PageContainer>
      <PageHeader
        eyebrow="LEARN FROM EVERY STAY"
        title="Hosting reviews"
        subtitle="Read guest feedback, respond publicly and review guests after checkout."
      />
      <nav className="booking-tabs" aria-label="Review filters">
        {[
          ['received', 'Received'],
          ['pending', 'To write'],
          ['written', 'Your reviews'],
        ].map(([key, title]) => (
          <button
            key={key}
            aria-current={tab === key ? 'page' : undefined}
            onClick={() => setParams({ tab: key })}
          >
            {title}
          </button>
        ))}
      </nav>
      <QueryState
        query={query}
        empty={{
          title: tab === 'pending' ? 'You’re all caught up' : 'No reviews here yet',
          message:
            tab === 'pending'
              ? 'Completed stays with an open review window will appear here.'
              : 'Published guest feedback and your submitted reviews appear in their respective tabs.',
          action: (
            <Link className="text-link" to="/hosting/reservations">
              View reservations
            </Link>
          ),
        }}
      >
        {(result) => (
          <Stack space="section">
            <div className="reviews-grid">
              {result.data.map((row) =>
                tab === 'pending' ? (
                  <Card key={row._id}>
                    <Stack>
                      <Inline>
                        <Avatar user={row.guest} />
                        <h2>
                          {row.guest?.firstName} {row.guest?.lastName}
                        </h2>
                      </Inline>
                      <p>{row.title}</p>
                      <p>
                        {formatDate(row.checkIn)} – {formatDate(row.checkOut)}
                      </p>
                      <p className="muted">Write by {formatDate(row.closesAt, 'datetime')}</p>
                      <Link className="button button-primary" to={`/hosting/reviews/${row._id}`}>
                        Review guest
                      </Link>
                    </Stack>
                  </Card>
                ) : (
                  <ReviewCard heading="h2" key={row._id} review={row} />
                ),
              )}
            </div>
            <Pager result={result} onPage={(page) => setParams({ tab, page })} />
          </Stack>
        )}
      </QueryState>
    </PageContainer>
  );
}
