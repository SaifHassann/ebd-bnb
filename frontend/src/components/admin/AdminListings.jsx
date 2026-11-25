import { Card } from '../ui/Card.jsx';
import { Badge } from '../ui/Badge.jsx';
import { useState } from 'react';
import { Link } from 'react-router';
import { useAdminRead } from '../../hooks/useAdmin.js';
import { QueryView, Pager, AdminAction } from './AdminTools.jsx';
export function ListingTable({ rows }) {
  return (
    <>
      <p className="scroll-hint">Scroll horizontally to see all columns.</p>
      <div
        className="table-scroll"
        role="region"
        aria-label="Scrollable results table"
        tabIndex={0}
      >
        <table>
          <caption>Listings and moderation</caption>
          <thead>
            <tr>
              <th>Listing</th>
              <th>Owner</th>
              <th>City</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((listing) => (
              <tr key={listing._id}>
                <td>
                  <Link to={`/hosting/listings/${listing._id}/edit/basics`}>
                    {listing.title || 'Untitled draft'}
                  </Link>
                </td>
                <td>
                  <Link to={`/admin/users/${listing.hostId}`}>View owner</Link>
                </td>
                <td>{listing.address?.city || 'Not set'}</td>
                <td>
                  <Badge className={`status-chip ${listing.status}`}>{listing.status}</Badge>
                  {listing.suspendedReason && <p>{listing.suspendedReason}</p>}
                </td>
                <td>
                  <AdminAction
                    label={listing.status === 'suspended' ? 'Restore listing' : 'Suspend listing'}
                    path={`/listings/${listing._id}`}
                    body={{
                      suspended: listing.status !== 'suspended',
                    }}
                    explanation={
                      listing.status === 'suspended'
                        ? 'Restore the previous publication status. An inactive owner’s listing remains hidden.'
                        : 'Remove this listing from public reads immediately. Existing reservations remain unchanged.'
                    }
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
export function UserListings({ userId }) {
  const [page, setPage] = useState(1);
  const query = useAdminRead('/listings', {
    hostId: userId,
    page,
  });
  return (
    <Card className="admin-panel" as="section">
      <h2>Listings</h2>
      <QueryView query={query} empty="This user has no listings.">
        {(result) => (
          <>
            <ListingTable rows={result.data} />
            <Pager label="User listings pagination" result={result} onPage={setPage} />
          </>
        )}
      </QueryView>
    </Card>
  );
}
