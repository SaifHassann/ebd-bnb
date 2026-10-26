import { Link, useParams } from 'react-router';
import { useAdminRead } from '../../hooks/useAdmin.js';
import { PageContainer, PageHeader, Stack, Inline } from '../../components/layout/Layout.jsx';
import { ReportState } from '../../components/reporting/ReportingUi.jsx';
import { AdminAction } from '../../components/admin/AdminTools.jsx';
import { Card } from '../../components/ui/Card.jsx';
import { formatDate } from '../../lib/format.js';
export function ReportPage() {
  const { id } = useParams(),
    query = useAdminRead(`/reports/${id}`);
  return (
    <PageContainer>
      <PageHeader
        title="Report details"
        eyebrow="MODERATION"
        actions={
          <Link className="text-link" to="/admin/reports">
            Reports queue
          </Link>
        }
      />
      <ReportState query={query}>
        {(r) => (
          <Stack space="page">
            <Card>
              <Stack>
                <h2>
                  {r.targetType[0].toUpperCase() + r.targetType.slice(1)} report · {r.status}
                </h2>
                <p>Reason: {r.reason.replaceAll('_', ' ')}</p>
                <p>{r.details}</p>
                <p>Filed {formatDate(r.createdAt, 'datetime')}</p>
                <Inline>
                  <Link className="text-link" to={`/admin/users/${r.reporterId}`}>
                    Reporter: {r.reporter?.firstName} {r.reporter?.lastName}
                  </Link>
                  {r.bookingId && (
                    <Link className="text-link" to={`/admin/bookings/${r.bookingId}`}>
                      View related booking
                    </Link>
                  )}
                </Inline>
                {r.resolutionNote && <p>Outcome: {r.resolutionNote}</p>}
              </Stack>
            </Card>
            <Card>
              <Stack>
                <h2>Reported context</h2>
                {!r.target ? (
                  <p>The original target is no longer available.</p>
                ) : (
                  <>
                    <p>
                      {r.target.title ??
                        [r.target.firstName, r.target.lastName].filter(Boolean).join(' ')}
                    </p>
                    {r.target.comment && <blockquote>{r.target.comment}</blockquote>}
                    {r.target.body && <blockquote>{r.target.body}</blockquote>}
                    {r.target.ratings && <p>Overall rating: {r.target.ratings.overall} / 5</p>}
                    {r.target.status && <p>Current status: {r.target.status}</p>}
                    {r.target.hiddenAt && (
                      <p>Content is hidden from public or participant views.</p>
                    )}
                    <Inline>
                      {r.targetType === 'listing' && (
                        <>
                          <Link className="text-link" to={`/rooms/${r.targetId}`}>
                            Public listing
                          </Link>
                          <Link className="text-link" to={`/admin/users/${r.target.hostId}`}>
                            Listing host
                          </Link>
                        </>
                      )}
                      {r.targetType === 'user' && (
                        <Link className="text-link" to={`/admin/users/${r.targetId}`}>
                          Open User 360
                        </Link>
                      )}
                      {r.targetType === 'review' && (
                        <Link className="text-link" to={`/admin/users/${r.target.authorId}`}>
                          Review author
                        </Link>
                      )}
                      {r.targetType === 'message' && r.target.senderId && (
                        <Link className="text-link" to={`/admin/users/${r.target.senderId}`}>
                          Message sender
                        </Link>
                      )}
                    </Inline>
                    <AdminAction
                      label={
                        r.moderation?.active
                          ? 'Restore reported content'
                          : {
                              listing: 'Suspend reported listing',
                              user: 'Suspend reported user',
                              review: 'Hide reported review',
                              message: 'Hide reported message',
                            }[r.targetType]
                      }
                      path={`/reports/${id}/moderation`}
                      method="POST"
                      body={{ action: r.moderation?.active ? 'restore' : 'apply' }}
                      explanation={
                        r.moderation?.active
                          ? 'Restore only the state changed by this report. A later independent moderation action cannot be overwritten.'
                          : 'A reason is required. Existing reservations are preserved. Hidden messages retain their original contact masking.'
                      }
                      variant={r.moderation?.active ? 'secondary' : 'danger'}
                    />
                  </>
                )}
              </Stack>
            </Card>
            {r.status === 'open' && (
              <Card>
                <Stack>
                  <h2>Close this report</h2>
                  <p>
                    The note you enter is sent to the reporter. Closing the report leaves any active
                    moderation action in place.
                  </p>
                  <Inline>
                    <AdminAction
                      label="Resolve report"
                      path={`/reports/${id}`}
                      body={{ status: 'resolved' }}
                      explanation="Explain what was reviewed and the outcome. The reporter will receive this note."
                    />
                    <AdminAction
                      label="Dismiss report"
                      path={`/reports/${id}`}
                      body={{ status: 'dismissed' }}
                      explanation="Explain why no further action is needed. The reporter will receive this note."
                    />
                  </Inline>
                </Stack>
              </Card>
            )}
            <Link className="text-link" to={`/admin/audit?targetType=report&targetId=${id}`}>
              View this report’s audit history
            </Link>
          </Stack>
        )}
      </ReportState>
    </PageContainer>
  );
}
