import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { useAuth } from '../../context/AuthContext.jsx';
import { useProfile, useProfileListings } from '../../hooks/useProfiles.js';
import {
  PageContainer,
  PageHeader,
  Section,
  Stack,
  Inline,
} from '../../components/layout/Layout.jsx';
import { Avatar } from '../../components/ui/Avatar.jsx';
import { Card } from '../../components/ui/Card.jsx';
import { Badge } from '../../components/ui/Badge.jsx';
import { QueryState } from '../../components/ui/QueryState.jsx';
import { ReviewSection } from '../../components/reviews/ReviewSection.jsx';
import { ListingCard } from '../../components/listings/ListingCard.jsx';
import { ReportButton } from '../../components/booking/ReportDialog.jsx';
import { Pager } from '../../components/admin/AdminTools.jsx';
import { formatDate } from '../../lib/format.js';
export function ProfilePage() {
  const { id } = useParams(),
    { user } = useAuth(),
    query = useProfile(id),
    [page, setPage] = useState(1);
  const listings = useProfileListings(id, page, Boolean(query.data?.isHost));
  return (
    <PageContainer>
      <PageHeader
        eyebrow="MEET THE COMMUNITY"
        title={query.data ? `${query.data.firstName} ${query.data.lastName}` : 'Public profile'}
        actions={
          id === user?._id && (
            <Link className="button button-secondary" to="/account/personal-info">
              Edit profile
            </Link>
          )
        }
      />
      <QueryState query={query}>
        {(profile) => (
          <>
            <Card>
              <Inline className="profile-intro">
                <Avatar user={profile} large />
                <Stack>
                  <h2>About {profile.firstName}</h2>
                  <p className="muted">
                    Joined {formatDate(profile.createdAt, 'year')}
                    {profile.homeCity ? ` · Lives in ${profile.homeCity}` : ''}
                  </p>
                  <Inline>
                    {profile.emailVerified && <Badge>Email verified</Badge>}
                    {profile.superhost && <Badge>Superhost</Badge>}
                    {profile.isHost && <Badge>Host</Badge>}
                  </Inline>
                </Stack>
              </Inline>
              <Stack className="mt-6">
                <p className="review-comment">{profile.bio || 'No bio added yet.'}</p>
                <p>
                  {profile.languages?.length
                    ? `Speaks ${profile.languages.join(', ')}`
                    : 'No languages listed yet.'}
                </p>
                {user?._id !== id && (
                  <ReportButton title="Report profile" targetType="user" targetId={id} />
                )}
              </Stack>
            </Card>
            <ReviewSection path={`/users/${id}/reviews`} />
            {profile.isHost && (
              <Section>
                <h2>Stays hosted by {profile.firstName}</h2>
                <QueryState
                  query={listings}
                  empty={{
                    title: 'No active stays',
                    message: 'This host has no published listings available right now.',
                  }}
                >
                  {(result) => (
                    <>
                      <div className="community-grid">
                        {result.data.map((listing) => (
                          <ListingCard key={listing._id} listing={listing} />
                        ))}
                      </div>
                      <Pager result={result} onPage={setPage} />
                    </>
                  )}
                </QueryState>
              </Section>
            )}
          </>
        )}
      </QueryState>
    </PageContainer>
  );
}
