# Production build audit

Initial JavaScript (entry + home and all static imports, each file counted once): **211,942 bytes gzip** / 250,000. CSS, fonts and images are reported by Vite separately. Route cold loads include the entry and shared dependencies; warm navigation generally needs only uncached chunks.

Scanned 111 output files against configured private values, server-only environment names, Stripe secret prefixes and private-key markers: **0 findings**. Values are never included in this report.

| Route module | Own chunk gzip bytes | Cold JavaScript gzip bytes |
|---|---:|---:|
| src/pages/account/AccountPage.jsx | 1086 | 190247 |
| src/pages/account/PersonalInfoPage.jsx | 1661 | 202940 |
| src/pages/account/PrivacyPage.jsx | 1071 | 189779 |
| src/pages/account/SecurityPage.jsx | 4038 | 196806 |
| src/pages/admin/AdminListingsPage.jsx | 615 | 194305 |
| src/pages/admin/AnalyticsPage.jsx | 1609 | 302556 |
| src/pages/admin/AuditPage.jsx | 996 | 193764 |
| src/pages/admin/BookingPage.jsx | 1902 | 306446 |
| src/pages/admin/BookingsPage.jsx | 848 | 305182 |
| src/pages/admin/ReportPage.jsx | 1475 | 305809 |
| src/pages/admin/ReportsPage.jsx | 770 | 305104 |
| src/pages/admin/ReviewQueuePage.jsx | 1491 | 194671 |
| src/pages/admin/SettingsPage.jsx | 1155 | 206542 |
| src/pages/admin/UserPage.jsx | 2874 | 308130 |
| src/pages/admin/UsersPage.jsx | 920 | 193688 |
| src/pages/auth/AuthPage.jsx | 2287 | 205015 |
| src/pages/auth/TwoFactorPage.jsx | 1090 | 190275 |
| src/pages/auth/VerifyEmailPage.jsx | 1134 | 189842 |
| src/pages/booking/CheckoutPage.jsx | 7856 | 211935 |
| src/pages/booking/NotificationsPage.jsx | 638 | 193406 |
| src/pages/booking/PaymentsPage.jsx | 747 | 193515 |
| src/pages/booking/ReceiptPage.jsx | 966 | 192426 |
| src/pages/booking/TripPage.jsx | 2464 | 203028 |
| src/pages/booking/TripsPage.jsx | 683 | 193451 |
| src/pages/credits/CreditsPage.jsx | 5238 | 193946 |
| src/pages/dev/MailPage.jsx | 1243 | 189951 |
| src/pages/error/AccessPage.jsx | 501 | 189209 |
| src/pages/error/NotFoundPage.jsx | 675 | 189383 |
| src/pages/home/HomePage.jsx | 911 | 211942 |
| src/pages/hosting/CalendarPage.jsx | 2436 | 193008 |
| src/pages/hosting/DraftEditorPage.jsx | 7402 | 210638 |
| src/pages/hosting/EarningsPage.jsx | 1503 | 306111 |
| src/pages/hosting/GuidebookPage.jsx | 1076 | 202723 |
| src/pages/hosting/InsightsPage.jsx | 1417 | 306025 |
| src/pages/hosting/ListingsPage.jsx | 1835 | 192495 |
| src/pages/hosting/PayoutsPage.jsx | 927 | 301659 |
| src/pages/hosting/ReservationsPage.jsx | 2332 | 202896 |
| src/pages/hosting/TodayPage.jsx | 1362 | 301910 |
| src/pages/listings/ListingPage.jsx | 6593 | 222366 |
| src/pages/messaging/InboxPage.jsx | 2993 | 201240 |
| src/pages/messaging/NotificationPreferencesPage.jsx | 1165 | 190624 |
| src/pages/messaging/QuickRepliesPage.jsx | 1575 | 195094 |
| src/pages/messaging/ScheduledMessagesPage.jsx | 1364 | 194883 |
| src/pages/profiles/ProfilePage.jsx | 1094 | 215502 |
| src/pages/reviews/HostingReviewsPage.jsx | 1018 | 209942 |
| src/pages/reviews/ReviewFormPage.jsx | 1724 | 206772 |
| src/pages/search/SearchPage.jsx | 291 | 211322 |
| src/pages/wishlists/WishlistPage.jsx | 1887 | 211812 |
| src/pages/wishlists/WishlistsPage.jsx | 833 | 204529 |
