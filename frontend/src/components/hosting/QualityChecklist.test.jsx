import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { expect, it } from 'vitest';
import { QualityChecklist } from './QualityChecklist.jsx';
it('shows the same actionable score on each owner surface and links to actual wizard steps', () => {
  const listing = {
    _id: '000000000000000000000001',
    photos: [{ url: '/cover.webp' }],
    description: 'A short description',
    amenities: [],
    houseRules: { pets: false, smoking: false, events: false },
    pricing: { pricePerNight: 9000 },
  };
  render(
    <MemoryRouter>
      <QualityChecklist listing={listing} />
    </MemoryRouter>,
  );
  expect(screen.getByText('40/100')).toBeVisible();
  expect(screen.getByRole('progressbar', { name: 'Quality score' })).toHaveAttribute('value', '40');
  expect(screen.getByRole('link', { name: 'Add at least 8 photos' })).toHaveAttribute(
    'href',
    `/hosting/listings/${listing._id}/edit/photos`,
  );
  expect(
    screen.getByRole('link', { name: 'Write at least 300 description characters' }),
  ).toHaveAttribute('href', `/hosting/listings/${listing._id}/edit/basics`);
  expect(screen.getByText(/You need 5 photos to publish/)).toBeVisible();
});
