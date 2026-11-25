import { afterEach, beforeEach, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import { CancellationDialog } from './CancellationDialog.jsx';
import { PaymentForm } from './PaymentForm.jsx';
import { Deadline } from './BookingUi.jsx';
import { PriceBreakdown } from '../listings/QuoteWidget.jsx';
import { useBookingAction, useBookingRead, usePayment } from '../../hooks/useBookings.js';
vi.mock('../../hooks/useBookings.js', () => ({
  useBookingAction: vi.fn(),
  useBookingRead: vi.fn(),
  usePayment: vi.fn(),
}));
vi.mock('../../context/ConfigContext.jsx', () => ({
  useConfig: () => ({ currency: 'USD', stripePublishableKey: null }),
}));
const booking = {
  _id: '000000000000000000000001',
  checkIn: '2028-06-10',
  checkOut: '2028-06-13',
  bookedTerms: { title: 'A quiet stay' },
};
beforeEach(() => vi.clearAllMocks());
afterEach(() => vi.useRealTimers());
it('stale cancellation requires a second explicit confirmation using the new server version and amount', async () => {
  const preview = {
    version: 'a'.repeat(64),
    amount: 10000,
    accommodation: 9000,
    cleaningFee: 1000,
    guestServiceFee: 0,
    taxes: 0,
    currency: 'USD',
    paid: true,
    actor: 'guest',
  };
  const fresh = { ...preview, version: 'b'.repeat(64), amount: 5500, accommodation: 4500 };
  const mutateAsync = vi.fn().mockRejectedValueOnce({ preview: fresh }).mockResolvedValueOnce({});
  useBookingRead.mockReturnValue({ data: preview });
  useBookingAction.mockReturnValue({ mutateAsync });
  const close = vi.fn();
  render(<CancellationDialog booking={booking} onClose={close} />);
  fireEvent.change(screen.getByLabelText('Cancellation reason'), {
    target: { value: 'Plans changed' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Confirm cancellation' }));
  await screen.findByRole('button', { name: 'Confirm updated refund and cancel' });
  expect(screen.getByText('$55.00')).toBeInTheDocument();
  expect(close).not.toHaveBeenCalled();
  expect(mutateAsync).toHaveBeenCalledTimes(1);
  fireEvent.click(screen.getByRole('button', { name: 'Confirm updated refund and cancel' }));
  await waitFor(() => expect(close).toHaveBeenCalledTimes(1));
  expect(mutateAsync.mock.calls[1][0].body).toEqual({
    version: fresh.version,
    reason: 'Plans changed',
  });
});
it('TEST MODE rejects real/undocumented numbers locally and clears card input after a valid test attempt', async () => {
  usePayment.mockReturnValue({
    data: { provider: 'simulated', paymentId: 'sim_test', amount: 12345, currency: 'USD' },
  });
  const mutateAsync = vi.fn().mockResolvedValue({}),
    onPaid = vi.fn();
  useBookingAction.mockReturnValue({ mutateAsync });
  render(<PaymentForm booking={booking} onPaid={onPaid} />);
  expect(screen.getByText('TEST MODE', { exact: true })).toBeInTheDocument();
  const input = screen.getByLabelText('Test card number');
  fireEvent.change(input, { target: { value: '5555555555554444' } });
  fireEvent.click(screen.getByRole('button', { name: 'Confirm and pay $123.45' }));
  expect(screen.getByText('Use a documented test card below.')).toBeInTheDocument();
  expect(mutateAsync).not.toHaveBeenCalled();
  fireEvent.change(input, { target: { value: '4242 4242 4242 4242' } });
  fireEvent.click(screen.getByRole('button', { name: 'Confirm and pay $123.45' }));
  await waitFor(() => expect(onPaid).toHaveBeenCalledOnce());
  expect(input).toHaveValue('');
  expect(mutateAsync.mock.calls[0][0]).toEqual({
    path: '/payments/simulated/sim_test/confirmation',
    body: { cardNumber: '4242424242424242' },
  });
});
it('hold countdown refreshes once on expiry', async () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2028-06-01T12:00:00Z'));
  const expire = vi.fn();
  render(<Deadline at="2028-06-01T12:00:02Z" onExpire={expire} />);
  expect(screen.getByText('0h 0m 2s remaining')).toBeInTheDocument();
  await act(() => vi.advanceTimersByTime(3000));
  expect(expire).toHaveBeenCalledOnce();
  await act(() => vi.advanceTimersByTime(2000));
  expect(expire).toHaveBeenCalledOnce();
});
it('receipts format using snapshot currency even after runtime currency changes', () => {
  render(
    <PriceBreakdown
      quote={{
        currency: 'EUR',
        nights: 1,
        perNight: [{ date: '2028-06-10', price: 10000 }],
        accommodation: 10000,
        lengthDiscount: 0,
        cleaningFee: 0,
        guestServiceFee: 1200,
        taxes: 0,
        total: 11200,
      }}
    />,
  );
  expect(screen.getByText('€112.00')).toBeInTheDocument();
});
