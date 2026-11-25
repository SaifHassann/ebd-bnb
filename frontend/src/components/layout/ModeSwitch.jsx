import { ArrowLeftRight } from 'lucide-react';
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
      navigate(
        mode === 'hosting' ? (user.roles.includes('host') ? '/hosting' : '/hosting/listings') : '/',
      );
    },
  });
  if (!user?.emailVerifiedAt && mode === 'hosting') return null;
  return (
    <div className="mode-switch">
      <button
        aria-label={mutation.isPending ? 'Switching…' : `Switch to ${mode}`}
        disabled={mutation.isPending}
        onClick={() => mutation.mutate(mode)}
      >
        <ArrowLeftRight size={20} aria-hidden="true" />
        <span>{mutation.isPending ? 'Switching…' : `Switch to ${mode}`}</span>
      </button>
      {mutation.error && <p role="alert">{mutation.error.message}</p>}
    </div>
  );
}
