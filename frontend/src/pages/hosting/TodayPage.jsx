import { Link } from 'react-router';
import { useReport } from '../../hooks/useReporting.js';
import { PageContainer, PageHeader, Stack, Inline } from '../../components/layout/Layout.jsx';
import { Card } from '../../components/ui/Card.jsx';
import { ReportState, SuperhostCard } from '../../components/reporting/ReportingUi.jsx';
import { Deadline } from '../../components/booking/BookingUi.jsx';
import { formatDate, formatCount } from '../../lib/format.js';
function StayActions({ title, result, request = false, onExpire }) {
  return (
    <Card as="section">
      <Stack>
        <h2>{title}</h2>
        {result.total ? (
          <>
            <ul className="today-actions">
              {result.data.map((b) => (
                <li key={b._id}>
                  <Stack>
                    <div>
                      <h3>{b.guestName}</h3>
                      <p>{b.title}</p>
                      <p className="muted">
                        {formatDate(b.checkIn)} – {formatDate(b.checkOut)} · {b.timezone}
                      </p>
                    </div>
                    {request && <Deadline at={b.requestExpiresAt} onExpire={onExpire} />}
                    <Link
                      className="button button-secondary"
                      to={`/hosting/reservations?booking=${b._id}`}
                    >
                      {request ? 'Review request' : 'Open reservation'}
                    </Link>
                  </Stack>
                </li>
              ))}
            </ul>
            {result.total > result.limit && (
              <Link className="text-link" to="/hosting/reservations">
                View all {formatCount(result.total, 'reservation')}
              </Link>
            )}
          </>
        ) : (
          <p className="muted">Nothing needs your attention here.</p>
        )}
      </Stack>
    </Card>
  );
}
export function TodayPage() {
  const query = useReport('/hosting/today');
  return (
    <PageContainer>
      <PageHeader
        eyebrow="YOUR HOSTING DAY"
        title="Today"
        subtitle="Take care of arrivals, requests and conversations. Dates follow each stay’s local timezone."
        actions={
          <Link className="button button-secondary" to="/hosting/calendar">
            Open calendar
          </Link>
        }
      />
      <ReportState query={query}>
        {(data) => (
          <Stack space="page">
            <StayActions
              title="Pending requests"
              result={data.requests}
              request
              onExpire={query.refetch}
            />
            <div className="report-grid">
              {[
                ['checkInsToday', 'Check-ins today'],
                ['checkoutsToday', 'Checkouts today'],
                ['checkInsTomorrow', 'Check-ins tomorrow'],
                ['checkoutsTomorrow', 'Checkouts tomorrow'],
              ].map(([key, title]) => (
                <StayActions key={key} title={title} result={data[key]} />
              ))}
            </div>
            <div className="report-grid">
              <Card as="section">
                <Stack>
                  <h2>Unanswered messages</h2>
                  {data.unanswered.total ? (
                    <ul className="today-actions">
                      {data.unanswered.data.map((c) => (
                        <li key={c._id}>
                          <Stack>
                            <h3>{c.guestName}</h3>
                            <p>{formatDate(c.at, 'datetime')}</p>
                            <Link className="button button-primary" to={`/hosting/inbox/${c._id}`}>
                              Reply to guest
                            </Link>
                          </Stack>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p>You’re caught up. New guest messages will appear here.</p>
                  )}
                  <Link className="text-link" to="/hosting/inbox">
                    Open inbox
                  </Link>
                </Stack>
              </Card>
              <Card as="section">
                <Stack>
                  <h2>Reviews to write</h2>
                  {data.pendingReviews.total ? (
                    <ul className="today-actions">
                      {data.pendingReviews.data.map((b) => (
                        <li key={b._id}>
                          <Stack>
                            <h3>
                              {b.guest?.firstName} · {b.title}
                            </h3>
                            <p>Write by {formatDate(b.closesAt, 'datetime')}</p>
                            <Link
                              className="button button-primary"
                              to={`/hosting/reviews/${b._id}`}
                            >
                              Review guest
                            </Link>
                          </Stack>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p>No reviews to write. Eligible completed stays appear here.</p>
                  )}
                  <Link className="text-link" to="/hosting/reviews?tab=pending">
                    View review tasks
                  </Link>
                </Stack>
              </Card>
            </div>
            <div className="report-grid">
              <StayActions title="Currently hosting" result={data.current} />
              <StayActions title="Upcoming stays" result={data.upcoming} />
            </div>
            <Card as="section">
              <Stack>
                <h2>Recent guest feedback</h2>
                {data.recentReviews.total ? (
                  data.recentReviews.data.map((r) => (
                    <blockquote key={r._id}>
                      <p>{r.comment}</p>
                      <Inline>
                        <span>
                          {r.ratings.overall} / 5 · {r.author.firstName}
                        </span>
                        <Link className="text-link" to="/hosting/reviews">
                          Respond to review
                        </Link>
                      </Inline>
                    </blockquote>
                  ))
                ) : (
                  <p>Your first published review will appear here.</p>
                )}
              </Stack>
            </Card>
            <SuperhostCard stats={data.superhost} />
          </Stack>
        )}
      </ReportState>
    </PageContainer>
  );
}
