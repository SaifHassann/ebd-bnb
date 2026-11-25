import { it, expect, vi, afterEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { GoogleButton } from './GoogleButton.jsx';
import { loadGoogleIdentity } from '../../services/googleIdentity.js';
import { useConfig } from '../../context/ConfigContext.jsx';
vi.mock('../../context/ConfigContext.jsx', () => ({ useConfig: vi.fn() }));
vi.mock('../../services/googleIdentity.js', () => ({ loadGoogleIdentity: vi.fn() }));
afterEach(() => vi.clearAllMocks());
it('hides Google sign-in and never loads Google when no client id is configured', () => {
  useConfig.mockReturnValue({ googleClientId: null, features: { google: false } });
  const { container } = render(<GoogleButton onCredential={vi.fn()} />);
  expect(container).toBeEmptyDOMElement();
  expect(loadGoogleIdentity).not.toHaveBeenCalled();
});
it('renders the Google SDK button and passes its credential to the caller without network access', async () => {
  useConfig.mockReturnValue({ googleClientId: '123-client.apps.googleusercontent.com' });
  const identity = { initialize: vi.fn(), renderButton: vi.fn() },
    callback = vi.fn();
  loadGoogleIdentity.mockResolvedValue(identity);
  const view = render(<GoogleButton onCredential={callback} />);
  await waitFor(() => expect(identity.renderButton).toHaveBeenCalledOnce());
  const options = identity.initialize.mock.calls[0][0];
  expect(options.client_id).toBe('123-client.apps.googleusercontent.com');
  options.callback({ credential: 'mock-token' });
  expect(callback).toHaveBeenCalledWith('mock-token');
  view.rerender(<GoogleButton onCredential={callback} disabled />);
  options.callback({ credential: 'blocked' });
  expect(callback).toHaveBeenCalledTimes(1);
});
it('offers a working retry after Google fails to load', async () => {
  useConfig.mockReturnValue({ googleClientId: '123-client.apps.googleusercontent.com' });
  loadGoogleIdentity
    .mockRejectedValueOnce(new Error('Google unavailable'))
    .mockResolvedValueOnce({ initialize: vi.fn(), renderButton: vi.fn() });
  render(<GoogleButton onCredential={vi.fn()} />);
  expect(await screen.findByRole('alert')).toHaveTextContent('Google unavailable');
  await userEvent.click(screen.getByRole('button', { name: 'Retry Google sign-in' }));
  await waitFor(() => expect(loadGoogleIdentity).toHaveBeenCalledTimes(2));
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
});
