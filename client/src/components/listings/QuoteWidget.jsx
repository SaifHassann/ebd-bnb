import { useQuote } from '../../hooks/useListings.js';
import { useConfig } from '../../context/ConfigContext.jsx';
import { formatMoney } from '../../lib/format.js';
import { GuestFields } from './SearchPill.jsx';
import { Input } from '../ui/Input.jsx';
import { ErrorState } from '../ui/ErrorState.jsx';
export function PriceBreakdown({ quote }) {
  const { currency } = useConfig();
  return (
    <div className="price-breakdown">
      <details>
        <summary>
          {quote.nights} nights · {formatMoney(quote.accommodation, currency)}
        </summary>
        <ul>
          {quote.perNight.map((n) => (
            <li key={n.date}>
              {n.date}
              <span>{formatMoney(n.price, currency)}</span>
            </li>
          ))}
        </ul>
      </details>
      <dl>
        {[
          ['lengthDiscount', 'Length-of-stay discount'],
          ['cleaningFee', 'Cleaning fee'],
          ['guestServiceFee', 'Guest service fee'],
          ['taxes', 'Taxes'],
          ['total', 'Total'],
        ].map(([key, title]) => (
          <div key={key}>
            <dt>{title}</dt>
            <dd>
              {key === 'lengthDiscount' ? '−' : ''}
              {formatMoney(quote[key], currency)}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
export function QuoteWidget({ listing, trip, onChange }) {
  const quote = useQuote(listing._id, trip);
  return (
    <aside className="quote-widget" aria-label="Price your stay">
      <h2>Price your stay</h2>
      <p>
        {listing.settings.minNights}–{listing.settings.maxNights} nights ·{' '}
        {listing.settings.instantBook ? 'Instant book' : 'Request to book'}
      </p>
      <div className="form-grid">
        <Input
          label="Check-in"
          type="date"
          value={trip.checkIn ?? ''}
          onChange={(e) => onChange({ ...trip, checkIn: e.target.value })}
        />
        <Input
          label="Checkout"
          type="date"
          value={trip.checkOut ?? ''}
          onChange={(e) => onChange({ ...trip, checkOut: e.target.value })}
        />
      </div>
      <GuestFields values={trip} onChange={onChange} />
      {!trip.checkIn || !trip.checkOut ? (
        <p>Select dates to see your total.</p>
      ) : quote.isPending ? (
        <p role="status">Calculating your stay…</p>
      ) : quote.isError ? (
        <ErrorState
          title="Check your trip details"
          message={quote.error.message}
          onRetry={() => quote.refetch()}
        />
      ) : (
        <div aria-live="polite">
          <PriceBreakdown quote={quote.data} />
        </div>
      )}
    </aside>
  );
}
