import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { UserRound, ShieldCheck } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';
import { useConfig } from '../../context/ConfigContext.jsx';
import { Dialog } from '../ui/Dialog.jsx';
import { Button } from '../ui/Button.jsx';
export function AvatarMenu() {
  const { user, loading, error, retry, signOut, signingOut } = useAuth();
  const { features } = useConfig();
  const [open, setOpen] = useState(false);
  const [failure, setFailure] = useState('');
  const navigate = useNavigate();
  const leave = async () => {
    navigate('/');
    try {
      await signOut();
      setOpen(false);
      navigate('/');
    } catch (error) {
      setFailure(error.message);
    }
  };
  return (
    <>
      <button
        className="avatar-trigger"
        aria-label={user ? `Account menu for ${user.firstName}` : 'Account menu'}
        onClick={() => setOpen(true)}
      >
        <UserRound size={20} aria-hidden="true" />
        <span>{user ? user.firstName : 'Account'}</span>
      </button>
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title={user ? `Hello, ${user.firstName}` : 'Welcome to ebd bn’b'}
      >
        <div className="account-menu">
          {loading ? (
            <p role="status">Checking your session…</p>
          ) : error ? (
            <>
              <p role="alert">{error.message}</p>
              <Button onClick={retry}>Try again</Button>
            </>
          ) : user ? (
            <>
              <p>{user.email}</p>
              {user.emailVerifiedAt && (
                <p className="verified-badge">
                  <ShieldCheck size={18} aria-hidden="true" />
                  Email verified
                </p>
              )}
              <Link to="/hosting/listings" onClick={() => setOpen(false)}>
                My listings
              </Link>
              <Button onClick={leave} disabled={signingOut}>
                {signingOut ? 'Signing out…' : 'Log out'}
              </Button>
            </>
          ) : (
            <>
              <Link to="/login" onClick={() => setOpen(false)}>
                Log in
              </Link>
              <Link to="/signup" onClick={() => setOpen(false)}>
                Sign up
              </Link>
            </>
          )}
          {!features.smtp && (
            <Link to="/dev/mail" onClick={() => setOpen(false)}>
              Development mailbox
            </Link>
          )}
          {failure && <p role="alert">{failure}</p>}
        </div>
      </Dialog>
    </>
  );
}
