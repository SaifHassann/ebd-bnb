import { StrictMode, useState } from 'react';
import { createMemoryRouter, RouterProvider, useNavigate, useParams } from 'react-router';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import { it, expect } from 'vitest';
import { useTripSelection } from './useTripSelection.js';
function Form() {
  const { id } = useParams(),
    [trip, update] = useTripSelection(id),
    navigate = useNavigate();
  const [revision, setRevision] = useState(0);
  return (
    <>
      <label>
        Arrival
        <input
          type="date"
          value={trip.checkIn ?? ''}
          onChange={(event) => update({ checkIn: event.target.value })}
        />
      </label>
      <label>
        Departure
        <input
          type="date"
          value={trip.checkOut ?? ''}
          onChange={(event) => update({ checkOut: event.target.value })}
        />
      </label>
      <button
        onClick={() => {
          update({ checkIn: '2028-06-10' });
          update({ checkOut: '2028-06-13' });
        }}
      >
        Choose range
      </button>
      <button onClick={() => setRevision(revision + 1)}>Other query completed {revision}</button>
      <button onClick={() => navigate('/rooms/second?checkIn=2028-07-01&checkOut=2028-07-03')}>
        Another stay
      </button>
    </>
  );
}
function setup() {
  const router = createMemoryRouter([{ path: '/rooms/:id', Component: Form }], {
    initialEntries: ['/rooms/first'],
  });
  render(
    <StrictMode>
      <RouterProvider router={router} />
    </StrictMode>,
  );
  return router;
}
it('retains both date edits through Strict Mode render replay and unrelated query renders', async () => {
  const router = setup();
  fireEvent.change(screen.getByLabelText('Arrival'), { target: { value: '2028-06-10' } });
  fireEvent.click(screen.getByRole('button', { name: 'Other query completed 0' }));
  fireEvent.change(screen.getByLabelText('Departure'), { target: { value: '2028-06-13' } });
  fireEvent.click(screen.getByRole('button', { name: 'Other query completed 1' }));
  await waitFor(() => expect(router.state.location.search).toContain('checkOut=2028-06-13'));
  expect(screen.getByLabelText('Arrival')).toHaveValue('2028-06-10');
  expect(screen.getByLabelText('Departure')).toHaveValue('2028-06-13');
  expect(router.state.location.search).toContain('checkIn=2028-06-10');
});
it('merges same-event edits and restores external and back navigation', async () => {
  const router = setup();
  fireEvent.click(screen.getByRole('button', { name: 'Choose range' }));
  await waitFor(() => expect(router.state.location.search).toContain('checkOut=2028-06-13'));
  expect(screen.getByLabelText('Arrival')).toHaveValue('2028-06-10');
  fireEvent.click(screen.getByRole('button', { name: 'Another stay' }));
  await waitFor(() => expect(screen.getByLabelText('Arrival')).toHaveValue('2028-07-01'));
  expect(screen.getByLabelText('Departure')).toHaveValue('2028-07-03');
  await act(() => router.navigate(-1));
  await waitFor(() => expect(screen.getByLabelText('Arrival')).toHaveValue('2028-06-10'));
  expect(screen.getByLabelText('Departure')).toHaveValue('2028-06-13');
});
