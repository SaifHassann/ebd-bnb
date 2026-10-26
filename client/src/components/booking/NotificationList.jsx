import { formatDate } from '../../lib/format.js';
import { Link } from 'react-router';
import { useBookingAction } from '../../hooks/useBookings.js';
import { Button } from '../ui/Button.jsx';
export function NotificationList({ result, onNavigate }) {
  const action = useBookingAction();
  return (
    <>
      <ul className="notification-list">
        {result.data.map((n) => (
          <li key={n._id} className={n.readAt ? '' : 'unread'}>
            <Link
              to={n.link}
              onClick={() => {
                if (!n.readAt)
                  action.mutate({
                    path: '/notifications/read',
                    body: {
                      ids: [n._id],
                    },
                  });
                onNavigate?.();
              }}
            >
              <strong>{n.title}</strong>
              <p>{n.body}</p>
              <small>{formatDate(n.createdAt, 'datetime')}</small>
            </Link>
            {!n.readAt && (
              <Button
                variant="secondary"
                disabled={action.isPending}
                onClick={() =>
                  action.mutate({
                    path: '/notifications/read',
                    body: {
                      ids: [n._id],
                    },
                  })
                }
              >
                Mark read
              </Button>
            )}
          </li>
        ))}
      </ul>
      {action.error && <p role="alert">{action.error.message}</p>}
    </>
  );
}
