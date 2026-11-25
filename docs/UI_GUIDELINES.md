# UI guidelines — ebd bn'b

This contract applies to every built route and every loading, empty, error and success state. It changes presentation only; SPEC.md still owns behavior and permissions.

## Layout and spacing

Use `components/layout/Layout.jsx`. A route renders exactly one `PageContainer` and one `PageHeader` (one h1), including while data loads or fails. Shells never add a second page container. `PageHeader` sets the browser title from the rendered heading and prefixes the combined unread count when nonzero. Use h2 for sections and h3 for cards; a card may use h2 when it is the page's next semantic level, with the card visual scale.

| Rule                         | Tailwind token           | Pixels       |
| ---------------------------- | ------------------------ | ------------ |
| Page maximum width           | max-w-7xl                | 1280         |
| Narrow reading/form page     | max-w-3xl                | 768          |
| Page and shell gutters       | px-4 / md:px-6 / lg:px-8 | 16 / 24 / 32 |
| Page vertical padding        | py-6 / md:py-8           | 24 / 32      |
| Page sections                | gap-8                    | 32           |
| Heading to content           | gap-6                    | 24           |
| Card padding, every viewport | p-6                      | 24           |
| Form fields                  | gap-4                    | 16           |
| Label to control/help        | gap-2                    | 8            |
| Grouped buttons              | gap-2                    | 8            |
| Title to subtitle/eyebrow    | gap-2                    | 8            |

Use the default Tailwind 4 px spacing scale, with integer steps only. No arbitrary spacing utilities (`p-[13px]`, even `p-[16px]`), half-step spacing, off-scale CSS margins/padding/gaps, or inline spacing overrides. Zero and automatic centering are allowed. Borders, icon strokes, typography, image geometry and map coordinates are not spacing. Safe-area insets are added to the fixed tab bar's normal token padding.

`PageContainer` owns width/gutters. `PageHeader` accepts title/children, eyebrow, subtitle and actions; actions align right on desktop and wrap below the title on mobile. `Section` groups a heading with content at 24 px. `Stack` groups vertical content at 16 px (or named `section`/`page` spacing). `Inline` wraps horizontal controls at 8 px. `Toolbar` wraps filters at 16 px and stacks them on mobile. `FormRow` stacks fields on mobile and uses two equal, shrinkable columns from tablet width. Don't recreate these with page-specific margins.

## One shell

`nav-config.js` is the only navigation definition. All modes use `Shell.jsx`: brand far left, primary navigation in the middle, utilities far right. Utility order is **mode switch → notifications → inbox → avatar**. Visibility depends on permissions; absent slots do not reorder the others. Inbox is available to signed-in users in traveling mode and verified users in hosting mode, with actual conversation roles controlling the side panel. Mode switching, authorization and saved user preferences retain their existing behavior.

Traveling, Hosting and Admin retain their labels and background identities. Navigation, hover, active and focus styles are identical. Below 1024 px, primary navigation becomes a fixed bottom tab bar in every mode; the top bar keeps brand and compact, labelled utilities. All tab destinations remain available and content has bottom clearance. Desktop nav and mobile tabs are never simultaneously exposed. `nav-config.test.js` locks the slots, ordering and role visibility; browser checks verify geometry.

## Components and type

- `Button`: `sm` (44 px), `md` (48 px, default), `lg` (56 px); `primary`, `secondary`, `ghost`, `danger`. Anchors performing navigation may use the same button classes. Every interactive mobile target, including icon buttons, checkboxes, map controls and links, is at least 44 × 44 px. Labels are visible or supplied through aria-label.
- `Card`: one theme-aware surface, border, 16 px radius and 24 px padding. Image cards can opt out of outer padding and pad their content. `Badge`: one compact pill, consistent weight and status colors. Destructive confirmation uses danger; normal secondary actions use secondary/ghost.
- `Input`, `Select` and textareas share one control style: 48 px minimum height, 12 px inset, 12 px radius, visible border, labelled validation and focus ring. Form fields use 16 px text on mobile. Never shrink date inputs into overlapping columns.
- `Dialog`: native modal focus/escape behavior, 24 px content inset, 16 px content gap, 24 px header gap, bounded viewport height and internal scrolling. It has an h2, not a second page h1.
- Page heading: 30/36 px, weight 700, line-height 1.2. Section: 24 px, weight 700. Card: 18 px, weight 700. Body: 16 px, line-height 1.6; supporting text at least 12 px. Reuse the heading classes rather than route-specific h1 rules.
- Loading keeps the page title and a labelled skeleton/status; empty states show an icon, explanation and relevant next step; errors retain context, an alert and retry where available. Save/copy/confirmation actions retain visible success feedback. Icons are decorative unless they supply the accessible name.

## Data, overflow and verification

Use `lib/format.js`: `formatMoney` takes integer minor units and the runtime currency; `formatDate` formats date-only stays in UTC and timestamps with an explicit UTC label; `formatCount` provides grouping and correct singular/plural (including child/children). Raw date strings belong in form values and machine-readable attributes. Never compute prices in presentation helpers.

Do not hide document overflow to conceal layout bugs. Grid/flex children can shrink. Tables and detailed calendars may scroll inside labelled, keyboard-focusable regions with a visible hint. Ordinary headings, prices, descriptions and input values must remain readable; preserve the existing optional card excerpt only where the full description is one click away.

`npm run lint:ui` (also in `npm run lint`) rejects arbitrary/off-scale spacing. Unit tests cover the navigation contract, primitives, formatters and lint examples. `e2e/ui-contract.spec.js` crawls the built route matrix as visitor, unverified guest, guest, host and admin at 375 px: exactly one container/h1, meaningful tab title, no page overflow and no undersized targets. Existing role and end-to-end tests still enforce permissions and working journeys.

Run `node scripts/ui-audit.js after --fresh` to recapture every release view. Omit `--fresh` to resume the current manifest. The manifest records requested and resolved routes, viewport measurements and runtime errors. `node scripts/ui-audit-sheets.js after` builds a contact sheet for each view. The baseline revision, viewport sizes and comparison commands are in the [UI audit evidence](screenshots/ui-audit/README.md).

Phase 10 adds `route-audit-empty.spec.js` and `route-audit-seeded.spec.js`: all 76 route/view cases × five identities × two datasets × 375/1280 px. Navigation uses the application's data router after the initial load, preserving normal session behavior and the real refresh rate limit. The audit retains the existing container/title/target/overflow assertions and records application console errors, unexpected network failures, internal links, anchor targets and button handlers. Expected anonymous access denials and deliberately absent business records are recorded separately by exact response URL/status. Keep application source frozen during browser gates: Vite hot reload invalidates audit evidence.

`npm run audit:routes` verifies all 1,520 unique cells before producing `docs/qa/route-audit.md`. The identity-only launcher contains users but no business records; the new-listing route's automatic draft is removed immediately after inspection. The existing UI state tests and full business journeys exercise skeletons, empty results, failed requests/retries, forms and state-changing controls. `security-xss.spec.js` additionally proves user-provided HTML renders as text and the development mailbox has neither script nor same-origin sandbox privileges.

Production screenshot exports wait for fonts and all photos. Full-page mobile PNGs temporarily place navigation after the content using a screenshot-only style; ordinary viewport/dialog captures and route measurements keep its actual fixed position. Keep the viewport size unchanged during export so the catalogue's infinite loader does not append a new page during capture.

## Appearance

The shell offers a keyboard-operable light/dark toggle and a device-setting reset. A saved choice applies to all modes. Without a saved choice the browser follows prefers-color-scheme. Use the shared surface, ink, action, status and border tokens for each new element. The nightly price distribution includes text ranges and counts alongside its bars. Typing feedback announces state without transferring draft text.

## Appearance and private data

The footer offers a keyboard-accessible appearance control on every role shell. The first visit follows the operating system. A saved light or dark choice persists until the user selects Use device setting. Use semantic surface, ink, action, focus and status tokens for new UI. Pair chart bars with visible ranges and counts. Preserve status text and icons in both themes. Test dialogs, focus outlines, error messages and charts using both color schemes. The [appearance report](qa/appearance.md) records all 304 route, viewport and theme results.

Privacy exposes a labelled download and a separate permanent-deletion dialog. A failed identity check or an active stay displays the reason in that dialog. Wishlist owners can replace a shared link or stop sharing. The visitor view offers navigation to published homes. Typing announcements are brief polite status updates and expire on inactivity.
