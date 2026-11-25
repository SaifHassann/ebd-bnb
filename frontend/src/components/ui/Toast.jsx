import { Toaster } from 'sonner';
export function Toast() {
  return (
    <Toaster
      position="bottom-right"
      closeButton
      richColors
      style={{
        '--normal-bg': 'var(--color-surface)',
        '--normal-text': 'var(--color-ink)',
        '--normal-border': 'var(--color-line)',
        '--success-bg': 'var(--color-accent-surface)',
        '--success-text': 'var(--color-success)',
        '--success-border': 'var(--color-control-border)',
        '--info-bg': 'var(--color-admin-surface)',
        '--info-text': 'var(--color-blue-ink)',
        '--info-border': 'var(--color-control-border)',
        '--warning-bg': 'var(--color-warning-surface)',
        '--warning-text': 'var(--color-warning)',
        '--warning-border': 'var(--color-control-border)',
        '--error-bg': 'var(--color-surface)',
        '--error-text': 'var(--color-danger)',
        '--error-border': 'var(--color-danger)',
      }}
    />
  );
}
