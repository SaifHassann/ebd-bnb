import { formatCount } from '../../lib/format.js';
import { useState } from 'react';
import { Bell } from 'lucide-react';
import { Link } from 'react-router';
import { useAuth } from '../../context/AuthContext.jsx';
import { useBookingRead } from '../../hooks/useBookings.js';
import { Dialog } from '../ui/Dialog.jsx';
import { BookingView } from './BookingUi.jsx';
import { NotificationList } from './NotificationList.jsx';
export function NotificationBell() {
  const { user } = useAuth(),
    [open, setOpen] = useState(false),
    count = useBookingRead(
      '/notifications/unread-count',
      {},
      {
        refetchInterval: 30000,
      },
    );
  const latest = useBookingRead(
    '/notifications',
    {
      limit: 10,
    },
    {
      enabled: Boolean(user) && open,
    },
  );
  if (!user) return null;
  return (
    <>
      <button
        className="notification-bell"
        aria-label={`Notifications${count.data?.count ? `, ${formatCount(count.data.count)} unread` : ''}`}
        onClick={() => setOpen(true)}
      >
        <Bell size={20} aria-hidden="true" />
        {count.data?.count > 0 && <span>{formatCount(count.data.count)}</span>}
      </button>
      <Dialog open={open} onClose={() => setOpen(false)} title="Latest notifications">
        <BookingView query={latest} empty="No notifications yet.">
          {(result) => <NotificationList result={result} onNavigate={() => setOpen(false)} />}
        </BookingView>
        <Link className="text-link" to="/notifications" onClick={() => setOpen(false)}>
          View all notifications →
        </Link>
      </Dialog>
    </>
  );
}
