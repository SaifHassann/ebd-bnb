import { useState } from 'react';
import { Link } from 'react-router';
import { useAdminRead } from '../../hooks/useAdmin.js';
import { QueryView, Pager, AdminAction } from './AdminTools.jsx';
export function ListingTable({ rows }) {
  return (
    <div className="table-scroll">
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
                <span className={`status-chip ${listing.status}`}>{listing.status}</span>
                {listing.suspendedReason && <p>{listing.suspendedReason}</p>}
              </td>
              <td>
                <AdminAction
                  label={listing.status === 'suspended' ? 'Restore listing' : 'Suspend listing'}
                  path={`/listings/${listing._id}`}
                  body={{ suspended: listing.status !== 'suspended' }}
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
  );
}
export function UserListings({ userId }) {
  const [page, setPage] = useState(1);
  const query = useAdminRead('/listings', { hostId: userId, page });
  return (
    <section className="admin-panel">
      <h2>Listings</h2>
      <QueryView query={query} empty="This user has no listings.">
        {(result) => (
          <>
            <ListingTable rows={result.data} />
            <Pager result={result} onPage={setPage} />
          </>
        )}
      </QueryView>
    </section>
  );
}
