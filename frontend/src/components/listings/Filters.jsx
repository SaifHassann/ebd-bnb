import { formatCount, formatMoney } from '../../lib/format.js';
import { Select } from '../ui/Select.jsx';
import { FormRow, Inline } from '../layout/Layout.jsx';
import { useState } from 'react';
import { AMENITY_GROUPS, PROPERTY_TYPES, ROOM_TYPES } from '@ebd/shared';
import { useListings } from '../../hooks/useListings.js';
import { useConfig } from '../../context/ConfigContext.jsx';
import { label } from '../../lib/search.js';
import { Dialog } from '../ui/Dialog.jsx';
import { Input } from '../ui/Input.jsx';
import { Button } from '../ui/Button.jsx';
const filterKeys = [
  'minPrice',
  'maxPrice',
  'roomType',
  'propertyType',
  'bedrooms',
  'beds',
  'bathrooms',
  'amenities',
  'instantBook',
  'superhost',
];
export function Filters({ values, onApply, onClose }) {
  const { currency } = useConfig();
  const [draft, setDraft] = useState(values);
  const count = useListings({
    ...draft,
    histogram: true,
    page: 1,
    limit: 1,
  });
  const update = (key, value) =>
    setDraft({
      ...draft,
      [key]: value,
    });
  const amenities = (draft.amenities ?? '').split(',').filter(Boolean);
  return (
    <Dialog title="Filters" open onClose={onClose}>
      <p>With dates, the range uses the average nightly price after discounts and before fees.</p>
      {count.data?.priceHistogram && (
        <figure className="price-distribution">
          <figcaption>Nightly price distribution</figcaption>
          {count.data.priceHistogram.length ? (
            <ol>
              {count.data.priceHistogram.map((bin) => {
                const range =
                  bin.min === bin.max
                    ? formatMoney(bin.min, currency)
                    : formatMoney(bin.min, currency) + ' – ' + formatMoney(bin.max, currency);
                return (
                  <li key={bin.min}>
                    <span>{range}</span>
                    <meter
                      aria-label={range}
                      min={0}
                      max={Math.max(...count.data.priceHistogram.map((b) => b.count))}
                      value={bin.count}
                    />
                    <span>{formatCount(bin.count, 'stay')}</span>
                  </li>
                );
              })}
            </ol>
          ) : (
            <p>No stays match the other filters.</p>
          )}
        </figure>
      )}
      <FormRow className="form-grid">
        <Input
          label={`Minimum nightly price (${currency})`}
          type="number"
          min="0"
          step="0.01"
          value={
            draft.minPrice === undefined || draft.minPrice === ''
              ? ''
              : Number(draft.minPrice) / 100
          }
          onChange={(e) =>
            update(
              'minPrice',
              e.target.value === '' ? '' : String(Math.round(Number(e.target.value) * 100)),
            )
          }
        />
        <Input
          label={`Maximum nightly price (${currency})`}
          type="number"
          min="0"
          step="0.01"
          value={
            draft.maxPrice === undefined || draft.maxPrice === ''
              ? ''
              : Number(draft.maxPrice) / 100
          }
          onChange={(e) =>
            update(
              'maxPrice',
              e.target.value === '' ? '' : String(Math.round(Number(e.target.value) * 100)),
            )
          }
        />
      </FormRow>
      <Input
        label={`Maximum price slider (${currency})`}
        type="range"
        min="0"
        max="1000"
        step="1"
        value={draft.maxPrice ? Number(draft.maxPrice) / 100 : 1000}
        onChange={(e) =>
          update(
            'maxPrice',
            e.target.value === '' ? '' : String(Math.round(Number(e.target.value) * 100)),
          )
        }
      />
      <FormRow className="form-grid">
        {[
          ['roomType', 'Type of place', ROOM_TYPES],
          ['propertyType', 'Property type', PROPERTY_TYPES],
        ].map(([key, title, options]) => (
          <div className="field" key={key}>
            <label htmlFor={`filter-${key}`}>{title}</label>
            <Select
              id={`filter-${key}`}
              value={draft[key] ?? ''}
              onChange={(e) => update(key, e.target.value)}
            >
              <option value="">Any</option>
              {options.map((v) => (
                <option key={v} value={v}>
                  {label(v)}
                </option>
              ))}
            </Select>
          </div>
        ))}
        {['bedrooms', 'beds', 'bathrooms'].map((key) => (
          <Input
            key={key}
            label={`Minimum ${key}`}
            type="number"
            min="0"
            max="50"
            step={key === 'bathrooms' ? '.5' : '1'}
            value={draft[key] ?? ''}
            onChange={(e) => update(key, e.target.value)}
          />
        ))}
      </FormRow>
      {Object.entries(AMENITY_GROUPS).map(([group, items]) => (
        <fieldset key={group}>
          <legend>{group}</legend>
          <div className="check-grid">
            {items.map((key) => (
              <label key={key}>
                <input
                  type="checkbox"
                  checked={amenities.includes(key)}
                  onChange={(e) =>
                    update(
                      'amenities',
                      (e.target.checked
                        ? [...amenities, key]
                        : amenities.filter((v) => v !== key)
                      ).join(','),
                    )
                  }
                />
                {label(key)}
              </label>
            ))}
          </div>
        </fieldset>
      ))}
      <div className="check-grid">
        {[
          ['instantBook', 'Instant book'],
          ['superhost', 'Superhost'],
        ].map(([key, title]) => (
          <label key={key}>
            <input
              type="checkbox"
              checked={draft[key] === 'true'}
              onChange={(e) => update(key, e.target.checked ? 'true' : '')}
            />
            {title}
          </label>
        ))}
      </div>
      {count.isError && <p role="alert">{count.error.message}</p>}
      <Inline className="actions">
        <Button
          variant="secondary"
          onClick={() =>
            setDraft(
              Object.fromEntries(
                Object.entries(draft).filter(([key]) => !filterKeys.includes(key)),
              ),
            )
          }
        >
          Clear all
        </Button>
        <Button disabled={count.isPending || count.isError} onClick={() => onApply(draft)}>
          {count.isPending
            ? 'Counting places…'
            : `Show ${formatCount(count.data?.total ?? 0, 'place')}`}
        </Button>
      </Inline>
    </Dialog>
  );
}
