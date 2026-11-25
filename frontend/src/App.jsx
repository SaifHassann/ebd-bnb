import { useState } from 'react';
import { Link } from 'react-router';
import { Globe2 } from 'lucide-react';
import { useConfig } from './context/ConfigContext.jsx';
import { Wordmark } from './components/layout/Wordmark.jsx';
import { Shell } from './components/layout/Shell.jsx';
import { Inline, Stack } from './components/layout/Layout.jsx';
import { Dialog } from './components/ui/Dialog.jsx';
import { Button } from './components/ui/Button.jsx';
export function App() {
  const [aboutOpen, setAboutOpen] = useState(false);
  const { currency } = useConfig();
  return (
    <>
      <Shell
        mode="traveling"
        footer={
          <footer className="site-footer">
            <div className="footer-inner">
              <Stack>
                <Wordmark />
                <p>A place to arrive. A place to belong.</p>
                <Link to="/photo-credits">Photos via Openverse · Credits</Link>
              </Stack>
              <Inline>
                <span className="currency" aria-label={`Currency: ${currency}`}>
                  <Globe2 size={17} aria-hidden="true" />
                  {currency}
                </span>
                <Button
                  variant="ghost"
                  className="desktop-story"
                  onClick={() => setAboutOpen(true)}
                >
                  Our story
                </Button>
                <Button variant="ghost" className="mobile-story" onClick={() => setAboutOpen(true)}>
                  About ebd bn&apos;b <span aria-hidden="true">↗</span>
                </Button>
              </Inline>
            </div>
          </footer>
        }
      />
      <Dialog open={aboutOpen} onClose={() => setAboutOpen(false)} title="A little more at home">
        <p>
          We believe the best part of going somewhere new is finding a place where you can be
          yourself.
        </p>
        <p>
          ebd bn&apos;b is a short-stay marketplace built around that feeling: thoughtful spaces,
          local connections, and room to slow down.
        </p>
        <p className="muted">Prices are shown in {currency}. One currency, clearly displayed.</p>
        <Button onClick={() => setAboutOpen(false)}>Back to exploring</Button>
      </Dialog>
    </>
  );
}
