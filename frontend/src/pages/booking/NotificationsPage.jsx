import { PageHeader, PageContainer } from '../../components/layout/Layout.jsx';
import { Link } from 'react-router';
import { useState } from 'react';
import { NotificationList } from '../../components/booking/NotificationList.jsx';
import { useBookingRead, useBookingAction } from '../../hooks/useBookings.js';
import { BookingView } from '../../components/booking/BookingUi.jsx';
import { Pager } from '../../components/admin/AdminTools.jsx';
import { Button } from '../../components/ui/Button.jsx';
export function NotificationsPage() {
  const [page, setPage] = useState(1),
    query = useBookingRead('/notifications', {
      page,
    }),
    action = useBookingAction();
  return (
    <PageContainer className="content-page narrow" width="narrow">
      <PageHeader eyebrow={<>THE LATEST ON YOUR STAYS</>}>Notifications</PageHeader>
      <Link className="text-link" to="/account/notifications">
        Notification preferences
      </Link>
      <Button
        variant="secondary"
        disabled={action.isPending}
        onClick={() =>
          action.mutate({
            path: '/notifications/read',
            body: {
              all: true,
            },
          })
        }
      >
        Mark all as read
      </Button>
      {action.error && <p role="alert">{action.error.message}</p>}
      <BookingView
        query={query}
        empty="You’re all caught up. Reservation updates will appear here."
      >
        {(result) => (
          <>
            <NotificationList result={result} />
            <Pager result={result} onPage={setPage} />
          </>
        )}
      </BookingView>
    </PageContainer>
  );
}
