import { Toaster } from 'sonner';
export function Toast() {
  return (
    <Toaster
      position="bottom-right"
      closeButton
      richColors
      style={{
        '--success-text': '#166534',
        '--info-text': '#1e40af',
        '--warning-text': '#92400e',
        '--error-text': '#991b1b',
      }}
    />
  );
}
