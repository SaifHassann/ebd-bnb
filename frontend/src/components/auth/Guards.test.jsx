import { it, expect, vi, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router';
import { RequireAuth, RequireRole, RequireVerified, safeRedirect } from './Guards.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
vi.mock('../../context/AuthContext.jsx', () => ({ useAuth: vi.fn() }));
afterEach(() => cleanup());
function show(guard) {
  return render(
    <MemoryRouter initialEntries={['/private?tab=one']}>
      <Routes>
        <Route path="/private" element={guard} />
        <Route path="/login" element={<p>Login destination</p>} />
        <Route path="/verify-required" element={<p>Verify your email to continue</p>} />
        <Route path="/access-denied" element={<p>Access restricted</p>} />
      </Routes>
    </MemoryRouter>,
  );
}
it('redirects unauthenticated users, waits for session and offers retry on failure', () => {
  useAuth.mockReturnValue({ loading: true });
  const view = show(
    <RequireAuth>
      <p>Secret</p>
    </RequireAuth>,
  );
  expect(screen.queryByText('Secret')).not.toBeInTheDocument();
  view.unmount();
  useAuth.mockReturnValue({ user: null });
  show(
    <RequireAuth>
      <p>Secret</p>
    </RequireAuth>,
  );
  expect(screen.getByText('Login destination')).toBeInTheDocument();
  cleanup();
  useAuth.mockReturnValue({ error: new Error('Offline'), retry: vi.fn() });
  show(<RequireAuth />);
  expect(screen.getByRole('alert')).toHaveTextContent('Offline');
});
it('enforces verification and exact role while keeping allowed children reachable', () => {
  useAuth.mockReturnValue({ user: { roles: ['guest'] } });
  show(
    <RequireVerified>
      <p>Draft tools</p>
    </RequireVerified>,
  );
  expect(screen.getByText('Verify your email to continue')).toBeInTheDocument();
  cleanup();
  show(
    <RequireRole role="admin">
      <p>Admin tools</p>
    </RequireRole>,
  );
  expect(screen.getByText('Access restricted')).toBeInTheDocument();
  cleanup();
  useAuth.mockReturnValue({ user: { roles: ['guest', 'admin'], emailVerifiedAt: '2028-01-01' } });
  show(
    <RequireRole role="admin">
      <RequireVerified>
        <p>Admin tools</p>
      </RequireVerified>
    </RequireRole>,
  );
  expect(screen.getByText('Admin tools')).toBeInTheDocument();
});
it('redirect-back accepts local routes and prevents external/protocol-relative targets', () => {
  expect(safeRedirect('/hosting/listings?x=1')).toBe('/hosting/listings?x=1');
  for (const value of ['https://evil.test', '//evil.test', '/\\evil.test', '/login', null])
    expect(safeRedirect(value)).toBe('/');
});
