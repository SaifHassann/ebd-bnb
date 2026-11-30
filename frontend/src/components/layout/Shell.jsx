import { ThemeToggle } from './ThemeToggle.jsx';
import { Fragment, useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router';
import {
  MessageSquare,
  Heart,
  Star,
  Compass,
  Luggage,
  UserRound,
  House,
  CalendarDays,
  Users,
  ClipboardCheck,
  History,
  Settings,
} from 'lucide-react';
import { useUnread } from '../../context/UnreadContext.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { AvatarMenu } from '../auth/AvatarMenu.jsx';
import { UnverifiedBanner } from '../auth/UnverifiedBanner.jsx';
import { NotificationBell } from '../booking/NotificationBell.jsx';
import { Toast } from '../ui/Toast.jsx';
import { Wordmark } from './Wordmark.jsx';
import { ModeSwitch } from './ModeSwitch.jsx';
import { Announcement } from './Announcement.jsx';
import { navConfig, navigationFor, utilitiesFor, shellPositions } from './nav-config.js';
const icons = {
  MessageSquare,
  Heart,
  Star,
  Compass,
  Luggage,
  UserRound,
  House,
  CalendarDays,
  Users,
  ClipboardCheck,
  History,
  Settings,
};
export function Shell({ mode, footer }) {
  const { user } = useAuth();
  const { messages = 0 } = useUnread();
  const [profileOpen, setProfileOpen] = useState(false);
  const config = navConfig[mode];
  const items = navigationFor(mode, user);
  const utilities = {
    'mode-switch': <ModeSwitch mode={mode === 'traveling' ? 'hosting' : 'traveling'} />,
    notifications: <NotificationBell />,
    inbox: (
      <Link
        className="inbox-utility"
        to={mode === 'hosting' ? '/hosting/inbox' : '/inbox'}
        aria-label={`Inbox${messages ? `, ${messages} unread messages` : ''}`}
        data-unread={messages || undefined}
      >
        <MessageSquare size={20} aria-hidden="true" />
      </Link>
    ),
    avatar: <AvatarMenu profileOpen={profileOpen} closeProfile={() => setProfileOpen(false)} />,
  };
  function navigation(mobile = false) {
    return (
      <nav
        className={mobile ? 'shell-mobile-nav' : 'shell-primary'}
        tabIndex={mobile ? 0 : undefined}
        aria-description={mobile ? 'Scroll horizontally for all destinations' : undefined}
        aria-label={mobile ? 'Mobile navigation' : config.navigationLabel}
      >
        {items.map((item) => {
          const Icon = icons[item.icon];
          const content = (
            <>
              {mobile && <Icon size={20} aria-hidden="true" />}
              <span>{item.label}</span>
            </>
          );
          return item.action ? (
            <button key={item.key} onClick={() => setProfileOpen(true)}>
              {content}
            </button>
          ) : (
            <NavLink
              key={item.key}
              aria-label={item.label}
              to={item.to}
              end={item.end}
              data-unread={item.key === 'inbox' && messages ? messages : undefined}
            >
              {content}
            </NavLink>
          );
        })}
      </nav>
    );
  }
  const slots = {
    brand: (
      <Link
        to={mode === 'hosting' && user?.roles.includes('host') ? '/hosting' : config.home}
        className="shell-brand"
        data-shell-slot="brand"
        aria-label={mode === 'traveling' ? "ebdnb, ebd bn'b home" : `ebdnb, ebd bn'b ${config.label}`}
      >
        <Wordmark id="project-name" />
        {mode !== 'traveling' && <span className="shell-mode">{config.label}</span>}
      </Link>
    ),
    primary: <div data-shell-slot="primary">{navigation()}</div>,
    utilities: (
      <div className="shell-utilities" data-shell-slot="utilities">
        {utilitiesFor(mode, user).map((key) => (
          <div key={key} data-utility={key}>
            {utilities[key]}
          </div>
        ))}
      </div>
    ),
  };
  return (
    <div className={`shell ${mode}-shell`} data-shell={mode}>
      <a className="skip-link" href="#main-content">
        Skip to content
      </a>
      <header className={`shell-header ${mode === 'traveling' ? 'site-header' : ''}`}>
        <div className="shell-header-inner">
          {shellPositions.map((position) => (
            <Fragment key={position}>{slots[position]}</Fragment>
          ))}
        </div>
      </header>
      <Announcement />
      <main id="main-content" tabIndex={-1}>
        {mode === 'traveling' && <UnverifiedBanner />}
        <Outlet />
      </main>
      <ThemeToggle />
      {footer}
      {navigation(true)}
      <Toast />
    </div>
  );
}
