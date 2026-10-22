import { Navigate, Outlet, useLocation } from 'react-router';
import { useAuth } from '../../context/AuthContext.jsx';
import { RouteLoading } from '../layout/RouteLoading.jsx';
import { ErrorState } from '../ui/ErrorState.jsx';
export function safeRedirect(value) {
  return typeof value === 'string' &&
    value.startsWith('/') &&
    !value.startsWith('//') &&
    !value.includes('\\') &&
    !/^\/(login|signup|verify-email|reset-password|forgot-password)(\?|$)/.test(value)
    ? value
    : '/';
}
export function RequireAuth({ children }) {
  const { user, loading, error, retry } = useAuth();
  const location = useLocation();
  if (loading) return <RouteLoading />;
  if (error) return <ErrorState message={error.message} onRetry={retry} />;
  if (!user)
    return (
      <Navigate
        to={`/login?redirect=${encodeURIComponent(location.pathname + location.search)}`}
        replace
      />
    );
  return children ?? <Outlet />;
}
export function RequireVerified({ children }) {
  const { user } = useAuth();
  return (
    <RequireAuth>
      {user && !user.emailVerifiedAt ? (
        <Navigate to="/verify-required" replace />
      ) : (
        (children ?? <Outlet />)
      )}
    </RequireAuth>
  );
}
export function RequireRole({ role, children }) {
  const { user } = useAuth();
  return (
    <RequireAuth>
      {user && !user.roles.includes(role) ? (
        <Navigate to="/access-denied" replace />
      ) : (
        (children ?? <Outlet />)
      )}
    </RequireAuth>
  );
}
