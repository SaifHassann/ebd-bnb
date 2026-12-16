import { it, expect, vi, afterEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ConfigProvider, useConfig } from './ConfigContext.jsx';
const config = {
  currency: 'EUR',
  fees: { guestBps: 1200, hostBps: 300, taxBps: 0 },
  features: {
    stripe: false,
    cloudinary: false,
    smtp: false,
    brevo: false,
    resend: false,
    google: false,
    uploads: true,
    geocoding: false,
  },
  stripePublishableKey: null,
  googleClientId: null,
};
function Consumer() {
  return <p>Currency {useConfig().currency}</p>;
}
function renderConfig() {
  return render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <ConfigProvider>
        <Consumer />
      </ConfigProvider>
    </QueryClientProvider>,
  );
}
afterEach(() => vi.unstubAllGlobals());
it('shows loading then provides runtime config', async () => {
  let finish;
  vi.stubGlobal(
    'fetch',
    vi.fn().mockReturnValue(
      new Promise((resolve) => {
        finish = resolve;
      }),
    ),
  );
  renderConfig();
  expect(screen.getByRole('status')).toHaveTextContent('Getting things ready');
  finish(new Response(JSON.stringify(config)));
  expect(await screen.findByText('Currency EUR')).toBeVisible();
});
it('supports error recovery without reloading the page', async () => {
  vi.stubGlobal(
    'fetch',
    vi
      .fn()
      .mockRejectedValueOnce(new TypeError('offline'))
      .mockResolvedValueOnce(new Response(JSON.stringify(config))),
  );
  renderConfig();
  expect(await screen.findByRole('alert')).toBeVisible();
  await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
  expect(await screen.findByText('Currency EUR')).toBeVisible();
});
