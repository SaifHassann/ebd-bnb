import { useState } from 'react';
import { AvatarMenu } from './components/auth/AvatarMenu.jsx';
import { UnverifiedBanner } from './components/auth/UnverifiedBanner.jsx';
import { Link, NavLink, Outlet } from 'react-router';
import { Compass, UserRound, Globe2, Luggage } from 'lucide-react';
import { useAuth } from './context/AuthContext.jsx';
import { NotificationBell } from './components/booking/NotificationBell.jsx';
import { useConfig } from './context/ConfigContext.jsx';
import { Wordmark } from './components/layout/Wordmark.jsx';
import { Dialog } from './components/ui/Dialog.jsx';
import { Button } from './components/ui/Button.jsx';
import { Toast } from './components/ui/Toast.jsx';

import { ModeSwitch } from './components/layout/ModeSwitch.jsx';
import { Announcement } from './components/layout/Announcement.jsx';
export function App() {
  const { user } = useAuth();
  const [profileOpen, setProfileOpen] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);
  const { currency } = useConfig();
  return (
    <>
      <a className="skip-link" href="#main-content">
        Skip to content
      </a>
      <header className="site-header">
        <div className="header-inner">
          <Link to="/" className="brand-link" aria-label="ebd bn'b home">
            <Wordmark />
          </Link>
          <nav className="desktop-nav" aria-label="Main navigation">
            <NavLink to="/" end>
              Explore
            </NavLink>
            {user && <NavLink to="/trips">Trips</NavLink>}
            <button onClick={() => setProfileOpen(true)}>Profile</button>
          </nav>
          <button className="story-trigger" onClick={() => setAboutOpen(true)}>
            Our story
          </button>
          <ModeSwitch mode="hosting" />
          <NotificationBell />
          <AvatarMenu profileOpen={profileOpen} closeProfile={() => setProfileOpen(false)} />
          <span className="currency" aria-label={`Currency: ${currency}`}>
            <Globe2 size={17} aria-hidden="true" />
            {currency}
          </span>
        </div>
      </header>
      <Announcement />
      <main id="main-content" tabIndex={-1}>
        <UnverifiedBanner />
        <Outlet />
      </main>
      <footer className="site-footer">
        <div>
          <Wordmark />
          <p>A place to arrive. A place to belong.</p>
          <a href="/photo-credits">Photos via Openverse · Credits</a>
        </div>
        <button onClick={() => setAboutOpen(true)}>
          About ebd bn’b <span aria-hidden="true">↗</span>
        </button>
      </footer>
      <nav className="mobile-nav" aria-label="Mobile navigation">
        <NavLink to="/" end>
          <Compass size={21} aria-hidden="true" />
          Explore
        </NavLink>
        {user && (
          <NavLink to="/trips">
            <Luggage size={21} aria-hidden="true" />
            Trips
          </NavLink>
        )}
        <button onClick={() => setProfileOpen(true)}>
          <UserRound size={21} aria-hidden="true" />
          Profile
        </button>
      </nav>
      <Dialog open={aboutOpen} onClose={() => setAboutOpen(false)} title="A little more at home">
        <p>
          We believe the best part of going somewhere new is finding a place where you can be
          yourself.
        </p>
        <p>
          ebd bn’b is a short-stay marketplace built around that feeling: thoughtful spaces, local
          connections, and room to slow down.
        </p>
        <p className="muted">Prices are shown in {currency}. One currency, clearly displayed.</p>
        <Button onClick={() => setAboutOpen(false)}>Back to exploring</Button>
      </Dialog>
      <Toast />
    </>
  );
}
