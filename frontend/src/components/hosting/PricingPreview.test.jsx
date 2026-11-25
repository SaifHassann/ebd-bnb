import { it, expect, vi, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { PricingPreview } from './PricingPreview.jsx';
import { useConfig } from '../../context/ConfigContext.jsx';
vi.mock('../../context/ConfigContext.jsx', () => ({ useConfig: vi.fn() }));
afterEach(cleanup);
it('recomputes the visible quote when effective fees change without changing the entered price', async () => {
  useConfig.mockReturnValue({ currency: 'USD', fees: { guestBps: 1200, hostBps: 300, taxBps: 0 } });
  const view = render(<PricingPreview price="100" />);
  expect(screen.getByText('$224.00')).toBeInTheDocument();
  expect(screen.getByText('$194.00')).toBeInTheDocument();
  useConfig.mockReturnValue({
    currency: 'USD',
    fees: { guestBps: 1500, hostBps: 500, taxBps: 1000 },
  });
  view.rerender(<PricingPreview price="100" />);
  expect(screen.getByText('$253.00')).toBeInTheDocument();
  expect(screen.getByText('$190.00')).toBeInTheDocument();
  await userEvent.clear(screen.getByLabelText('Preview check-out'));
  expect(screen.getByRole('status')).toHaveTextContent('Expected YYYY-MM-DD');
  expect(screen.queryByText('$253.00')).not.toBeInTheDocument();
});
it('explains an empty price and refuses negative money instead of rendering a misleading quote', () => {
  useConfig.mockReturnValue({ currency: 'USD', fees: { guestBps: 1200, hostBps: 300, taxBps: 0 } });
  const view = render(<PricingPreview price="" />);
  expect(screen.getByRole('status')).toHaveTextContent('Enter a nightly price');
  view.rerender(<PricingPreview price="-1" />);
  expect(screen.getByRole('status')).toHaveTextContent('nonnegative integer');
});
