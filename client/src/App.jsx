import { useState } from 'react';
import { AvatarMenu } from './components/auth/AvatarMenu.jsx';
import { UnverifiedBanner } from './components/auth/UnverifiedBanner.jsx';
import { Link, NavLink, Outlet } from 'react-router';
import { Compass, Info, Globe2 } from 'lucide-react';
import { useConfig } from './context/ConfigContext.jsx';
import { Wordmark } from './components/layout/Wordmark.jsx';
import { Dialog } from './components/ui/Dialog.jsx';
import { Button } from './components/ui/Button.jsx';
import { Toast } from './components/ui/Toast.jsx';

export function App() {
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
            <button onClick={() => setAboutOpen(true)}>Our story</button>
          </nav>
          <AvatarMenu />
          <span className="currency" aria-label={`Currency: ${currency}`}>
            <Globe2 size={17} aria-hidden="true" />
            {currency}
          </span>
        </div>
      </header>
      <main id="main-content" tabIndex={-1}>
        <UnverifiedBanner />
        <Outlet />
      </main>
      <footer className="site-footer">
        <div>
          <Wordmark />
          <p>A place to arrive. A place to belong.</p>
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
        <button onClick={() => setAboutOpen(true)}>
          <Info size={21} aria-hidden="true" />
          Our story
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
