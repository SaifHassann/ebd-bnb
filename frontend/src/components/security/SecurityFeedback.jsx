import { RecentAuthenticationPrompt } from '../auth/RecentAuthenticationPrompt.jsx';
export function SecurityFeedback({ action, onConfirmed }) {
  return (
    <>
      {action.error && <p role="alert">{action.error.message}</p>}
      {action.error?.code === 'RECENT_AUTH_REQUIRED' && (
        <RecentAuthenticationPrompt
          onConfirmed={() => {
            action.reset();
            onConfirmed?.();
          }}
        />
      )}
    </>
  );
}
