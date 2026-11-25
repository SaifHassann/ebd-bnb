import { useEffect, useState } from 'react';
import { Sun, Moon } from 'lucide-react';
import { Button } from '../ui/Button.jsx';
import { Inline } from './Layout.jsx';
import { applyTheme, savedTheme, saveTheme } from '../../lib/theme.js';
export function ThemeToggle() {
  const [choice, setChoice] = useState(savedTheme);
  const [systemDark, setSystemDark] = useState(
    () => window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false,
  );
  useEffect(() => {
    const media = window.matchMedia?.('(prefers-color-scheme: dark)');
    const update = () => setSystemDark(media.matches);
    const sync = () => {
      const value = savedTheme();
      applyTheme(value);
      setChoice(value);
    };
    media?.addEventListener('change', update);
    window.addEventListener('storage', sync);
    return () => {
      media?.removeEventListener('change', update);
      window.removeEventListener('storage', sync);
    };
  }, []);
  const dark = choice === 'dark' || (choice === 'system' && systemDark);
  function choose(value) {
    saveTheme(value);
    setChoice(value);
  }
  const Icon = dark ? Sun : Moon;
  return (
    <div className="appearance-controls">
      <Inline>
        <Button variant="secondary" onClick={() => choose(dark ? 'light' : 'dark')}>
          <Icon size={18} aria-hidden="true" />
          Switch to {dark ? 'light' : 'dark'} mode
        </Button>
        {choice !== 'system' && (
          <Button variant="ghost" onClick={() => choose('system')}>
            Use device setting
          </Button>
        )}
      </Inline>
    </div>
  );
}
