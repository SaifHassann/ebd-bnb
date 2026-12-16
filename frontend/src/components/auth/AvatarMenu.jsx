import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { UserRound, ShieldCheck } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';
import { useConfig } from '../../context/ConfigContext.jsx';
import { Dialog } from '../ui/Dialog.jsx';
import { Button } from '../ui/Button.jsx';
export function AvatarMenu({ profileOpen, closeProfile }) {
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
      closeProfile?.();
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
        open={open || Boolean(profileOpen)}
        onClose={() => {
          setOpen(false);
          closeProfile?.();
        }}
        title={user ? `Hello, ${user.firstName}` : "Welcome to ebd bn'b"}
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
              {[
                ['/account', 'Account'],
                [`/users/${user._id}`, 'Public profile'],
                ['/account/payments', 'Payments & receipts'],
                ['/notifications', 'Notifications'],
              ].map(([path, title]) => (
                <Link
                  key={path}
                  to={path}
                  onClick={() => {
                    setOpen(false);
                    closeProfile?.();
                  }}
                >
                  {title}
                </Link>
              ))}
              {user.emailVerifiedAt && (
                <p className="verified-badge">
                  <ShieldCheck size={18} aria-hidden="true" />
                  Email verified
                </p>
              )}
              {user.emailVerifiedAt && (
                <Link
                  to="/hosting/listings"
                  onClick={() => {
                    setOpen(false);
                    closeProfile?.();
                  }}
                >
                  My listings
                </Link>
              )}
              {user.emailVerifiedAt && user.roles.includes('admin') && (
                <Link
                  to="/admin"
                  onClick={() => {
                    setOpen(false);
                    closeProfile?.();
                  }}
                >
                  Admin console
                </Link>
              )}
              <Button onClick={leave} disabled={signingOut}>
                {signingOut ? 'Signing out…' : 'Log out'}
              </Button>
            </>
          ) : (
            <>
              <Link
                to="/login"
                onClick={() => {
                  setOpen(false);
                  closeProfile?.();
                }}
              >
                Log in
              </Link>
              <Link
                to="/signup"
                onClick={() => {
                  setOpen(false);
                  closeProfile?.();
                }}
              >
                Sign up
              </Link>
            </>
          )}
          {!features.smtp && !features.brevo && !features.resend && (
            <Link
              to="/dev/mail"
              onClick={() => {
                setOpen(false);
                closeProfile?.();
              }}
            >
              Development mailbox
            </Link>
          )}
          {failure && <p role="alert">{failure}</p>}
        </div>
      </Dialog>
    </>
  );
}
