import { FormRow, Section } from '../layout/Layout.jsx';
import { useState } from 'react';
import { calculatePrice, addDays } from '@ebd/shared';
import { useConfig } from '../../context/ConfigContext.jsx';
import { formatMoney } from '../../lib/format.js';
import { Input } from '../ui/Input.jsx';
export function PricingPreview({ price, pricing = {} }) {
  const { currency, fees } = useConfig();
  const [checkIn, setCheckIn] = useState(() => addDays(new Date().toISOString().slice(0, 10), 2));
  const [checkOut, setCheckOut] = useState(() => addDays(new Date().toISOString().slice(0, 10), 4));
  let quote, error;
  try {
    if (price === '' || price === undefined)
      throw new Error('Enter a nightly price to preview a stay.');
    quote = calculatePrice({
      checkIn,
      checkOut,
      pricing: {
        ...pricing,
        pricePerNight: Math.round(Number(price) * 100),
      },
      fees,
    });
  } catch (failure) {
    error = failure.message;
  }
  return (
    <Section className="pricing-preview" aria-label="Pricing preview" as="section">
      <h2>Pricing preview</h2>
      <p className="muted">An estimate using your rates and current platform fees.</p>
      <FormRow className="form-row">
        <Input
          label="Preview check-in"
          type="date"
          value={checkIn}
          onChange={(e) => setCheckIn(e.target.value)}
        />
        <Input
          label="Preview check-out"
          type="date"
          value={checkOut}
          onChange={(e) => setCheckOut(e.target.value)}
        />
      </FormRow>
      {error ? (
        <p role="status">{error}</p>
      ) : (
        <dl aria-live="polite">
          {[
            ['Nights', quote.nights],
            ['Accommodation', formatMoney(quote.accommodation, currency)],
            ['Length discount', formatMoney(quote.lengthDiscount, currency)],
            ['Cleaning', formatMoney(quote.cleaningFee, currency)],
            ['Guest service fee', formatMoney(quote.guestServiceFee, currency)],
            ['Tax', formatMoney(quote.taxes, currency)],
            ['Guest pays', formatMoney(quote.total, currency)],
            ['Host service fee', formatMoney(quote.hostServiceFee, currency)],
            ['You earn', formatMoney(quote.hostPayout, currency)],
          ].map(([label, value]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      )}
    </Section>
  );
}
