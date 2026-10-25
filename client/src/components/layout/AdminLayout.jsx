import { Link, NavLink, Outlet } from 'react-router';
import { AvatarMenu } from '../auth/AvatarMenu.jsx';
import { ModeSwitch } from './ModeSwitch.jsx';
import { Announcement } from './Announcement.jsx';
import { Toast } from '../ui/Toast.jsx';
import { NotificationBell } from '../booking/NotificationBell.jsx';
export function AdminLayout() {
  return (
    <div className="admin-shell">
      <a className="skip-link" href="#main-content">
        Skip to content
      </a>
      <aside className="admin-sidebar">
        <Link className="workspace-brand" to="/admin/users">
          ebd bn’b <span className="admin-badge">Admin</span>
        </Link>
        <p className="console-label">PLATFORM OPERATIONS</p>
        <nav aria-label="Admin navigation">
          {[
            ['users', 'Users'],
            ['listings', 'Listings'],
            ['listing-reviews', 'Review queue'],
            ['audit', 'Audit log'],
            ['settings', 'Settings'],
          ].map(([path, label]) => (
            <NavLink key={path} to={`/admin/${path}`}>
              {label}
            </NavLink>
          ))}
        </nav>
        <ModeSwitch mode="traveling" />
      </aside>
      <div className="admin-workspace">
        <header className="admin-topbar">
          <span>Administration console</span>
          <NotificationBell />
          <AvatarMenu />
        </header>
        <Announcement />
        <main id="main-content" tabIndex={-1}>
          <Outlet />
        </main>
      </div>
      <Toast />
    </div>
  );
}
