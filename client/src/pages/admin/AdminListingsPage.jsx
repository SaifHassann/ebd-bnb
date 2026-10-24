import { LISTING_STATUSES } from '@ebd/shared';
import { useAdminRead } from '../../hooks/useAdmin.js';
import { QueryView, Pager, useFilters, SelectFilter } from '../../components/admin/AdminTools.jsx';
import { ListingTable } from '../../components/admin/AdminListings.jsx';
import { Input } from '../../components/ui/Input.jsx';
import { Button } from '../../components/ui/Button.jsx';
export function AdminListingsPage() {
  const filters = useFilters();
  const query = useAdminRead('/listings', filters.query);
  return (
    <section className="admin-page">
      <p className="eyebrow">PLACES & STANDARDS</p>
      <h1>Listings</h1>
      <p>Review listings and manage their public visibility.</p>
      <form className="admin-filters" onSubmit={filters.submit}>
        <Input
          label="Search listings"
          name="q"
          defaultValue={filters.query.q}
          placeholder="Listing title"
        />
        <SelectFilter
          name="status"
          label="Status"
          values={LISTING_STATUSES}
          value={filters.query.status}
        />
        <Button type="submit">Apply filters</Button>
      </form>
      <QueryView query={query} empty="No listings match these filters.">
        {(result) => (
          <>
            <ListingTable rows={result.data} />
            <Pager result={result} onPage={filters.page} />
          </>
        )}
      </QueryView>
    </section>
  );
}
