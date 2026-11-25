import { useEffect, useRef, useState } from 'react';
import { useConfig } from '../../context/ConfigContext.jsx';
import { loadGoogleIdentity } from '../../services/googleIdentity.js';
import { Button } from '../ui/Button.jsx';
export function GoogleButton({ onCredential, disabled = false }) {
  const config = useConfig();
  const clientId = config.googleClientId;
  const target = useRef(null);
  const callback = useRef(onCredential);
  const blocked = useRef(disabled);
  const [error, setError] = useState('');
  const [ready, setReady] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    callback.current = onCredential;
    blocked.current = disabled;
  });
  useEffect(() => {
    if (!clientId) return;
    let active = true;
    loadGoogleIdentity()
      .then((identity) => {
        if (!active) return;
        identity.initialize({
          client_id: clientId,
          auto_select: false,
          callback: ({ credential }) => {
            if (active && !blocked.current) callback.current(credential);
          },
        });
        identity.renderButton(target.current, {
          type: 'standard',
          theme: 'outline',
          size: 'large',
          text: 'continue_with',
          width: Math.min(360, target.current.clientWidth),
        });
        setReady(true);
      })
      .catch((failure) => {
        if (active) setError(failure.message);
      });
    return () => {
      active = false;
    };
  }, [clientId, attempt]);
  if (!clientId) return null;
  return (
    <div className="google-sign-in" aria-busy={disabled || (!ready && !error)}>
      <div ref={target} />
      {!ready && !error && <p role="status">Loading Google sign-in…</p>}
      {error && (
        <>
          <p role="alert">{error}</p>
          <Button
            type="button"
            variant="secondary"
            onClick={() => {
              setError('');
              setAttempt(attempt + 1);
            }}
          >
            Retry Google sign-in
          </Button>
        </>
      )}
    </div>
  );
}
