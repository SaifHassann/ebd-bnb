import { useAuth } from '../../context/AuthContext.jsx';
import { Link, NavLink, Outlet } from 'react-router';
import { AvatarMenu } from '../auth/AvatarMenu.jsx';
import { ModeSwitch } from './ModeSwitch.jsx';
import { Announcement } from './Announcement.jsx';
import { Toast } from '../ui/Toast.jsx';
import { NotificationBell } from '../booking/NotificationBell.jsx';
export function HostLayout() {
  const { user } = useAuth();
  return (
    <div className="host-shell">
      <a className="skip-link" href="#main-content">
        Skip to content
      </a>
      <header className="host-header">
        <Link className="workspace-brand" to="/hosting/listings">
          ebd bn’b <span>Hosting</span>
        </Link>
        <nav aria-label="Hosting navigation">
          <NavLink to="/hosting/listings">Listings</NavLink>
          {user?.roles.includes('host') && (
            <NavLink to="/hosting/reservations">Reservations</NavLink>
          )}
          {user?.roles.some((r) => ['host', 'admin'].includes(r)) && (
            <NavLink to="/hosting/calendar">Calendar</NavLink>
          )}
        </nav>
        <ModeSwitch mode="traveling" />
        <NotificationBell />
        <AvatarMenu />
      </header>
      <Announcement />
      <main id="main-content" tabIndex={-1}>
        <Outlet />
      </main>
      <Toast />
    </div>
  );
}
