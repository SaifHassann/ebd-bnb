import { it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { searchParams, readSearch, tripParams } from '../../lib/search.js';
import { PriceBreakdown } from './QuoteWidget.jsx';
vi.mock('../../context/ConfigContext.jsx', () => ({ useConfig: () => ({ currency: 'USD' }) }));
it('round trips URL search state, lists and false/zero values without losing shareable filters', () => {
  const values = {
    q: 'Cairo & Nile',
    checkIn: '2026-12-01',
    checkOut: '2026-12-08',
    adults: 2,
    children: 0,
    infants: 1,
    pets: 0,
    amenities: ['wifi', 'pool'],
    instantBook: false,
    bbox: '30,20,31,21',
    sort: 'price_asc',
    category: '',
  };
  const parsed = readSearch(searchParams(values));
  expect(parsed).toEqual({
    ...values,
    adults: '2',
    children: '0',
    infants: '1',
    pets: '0',
    amenities: 'wifi,pool',
    instantBook: 'false',
    category: undefined,
  });
  expect(tripParams(parsed).toString()).toBe(
    'checkIn=2026-12-01&checkOut=2026-12-08&adults=2&children=0&infants=1&pets=0',
  );
});
it('renders the server quote including per-night prices, discount, fees, taxes and exact total without recomputation', () => {
  render(
    <PriceBreakdown
      quote={{
        nights: 2,
        perNight: [
          { date: '2026-12-01', price: 4321 },
          { date: '2026-12-02', price: 9876 },
        ],
        accommodation: 14197,
        lengthDiscount: 1000,
        cleaningFee: 2100,
        guestServiceFee: 1836,
        taxes: 500,
        total: 17633,
      }}
    />,
  );
  for (const text of ['$43.21', '$98.76', '−$10.00', '$21.00', '$18.36', '$5.00', '$176.33'])
    expect(screen.getByText(text)).toBeInTheDocument();
  expect(screen.getByText('2 nights · $141.97')).toBeInTheDocument();
});
