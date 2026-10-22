import { useMutation } from '@tanstack/react-query';
import { useNavigate } from 'react-router';
import { useAuth } from '../../context/AuthContext.jsx';
import { saveMode } from '../../services/adminService.js';
export function ModeSwitch({ mode }) {
  const { user, acceptUser } = useAuth();
  const navigate = useNavigate();
  const mutation = useMutation({
    mutationFn: saveMode,
    onSuccess: ({ user }) => {
      acceptUser(user);
      navigate(mode === 'hosting' ? '/hosting/listings' : '/');
    },
  });
  if (!user?.emailVerifiedAt && mode === 'hosting') return null;
  return (
    <div className="mode-switch">
      <button disabled={mutation.isPending} onClick={() => mutation.mutate(mode)}>
        {mutation.isPending ? 'Switching…' : `Switch to ${mode}`}
      </button>
      {mutation.error && <p role="alert">{mutation.error.message}</p>}
    </div>
  );
}
