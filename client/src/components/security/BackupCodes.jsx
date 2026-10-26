import { useState } from 'react';
import { Stack, Inline } from '../layout/Layout.jsx';
import { Button } from '../ui/Button.jsx';
export function BackupCodes({ codes, onClose }) {
  const [message, setMessage] = useState(''),
    [error, setError] = useState('');
  const text = `ebd bn'b — one-time backup codes\nKeep these private. Each code works once.\n\n${codes.join('\n')}\n`;
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setMessage('Backup codes copied. Store them somewhere private.');
      setError('');
    } catch {
      setError('Copy was unavailable. Download the text file or select and copy the codes.');
    }
  }
  function download() {
    const url = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'ebd-bnb-backup-codes.txt';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setMessage('Backup-code download started. Store the file somewhere private.');
  }
  return (
    <Stack>
      <h3>Save your backup codes</h3>
      <p>
        These ten codes are shown once. Keep them somewhere private, away from your authenticator.
        Each code can sign you in once if you lose your device.
      </p>
      <ul className="backup-codes" aria-label="One-time backup codes">
        {codes.map((code) => (
          <li key={code}>
            <code>{code}</code>
          </li>
        ))}
      </ul>
      <Inline>
        <Button variant="secondary" onClick={copy}>
          Copy backup codes
        </Button>
        <Button variant="secondary" onClick={download}>
          Download codes (.txt)
        </Button>
      </Inline>
      {message && <p role="status">{message}</p>}
      {error && <p role="alert">{error}</p>}
      <Button onClick={onClose}>I’ve saved my codes</Button>
    </Stack>
  );
}
