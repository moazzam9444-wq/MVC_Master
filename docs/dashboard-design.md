# KICKS dashboard redesign

Running preview: http://localhost:5621/Pages/Dashboard/admin.html (sign-in required). Player and owner retain their existing role routes.
Before checkpoint: refs/checkpoints/dashboard-design-before (07b286f4d5e40f1bc718b74384a9f19cc4d573d3). Final checkpoint: refs/checkpoints/dashboard-design-final. No remote push/deploy.

## Coverage
Three role shells and 26 sidebar destinations use the same tokens, layout, final component layer and presentation adapter:
- **player**: `#overview`, `#bookings`, `#memberships`, `#registrations`, `#teams`, `#challenges`, `#messages`, `#profile`.
- **owner**: `#overview`, `#fields`, `#bookings`, `#games`, `#tournaments`, `#messages`, `#profile`.
- **admin**: `#overview`, `#fields`, `#bookings`, `#games`, `#tournaments`, `#users`, `#revenue`, `#feedback`, `#messages`, `#profile`, `#settings`.

Existing nested experiences covered by these dashboard styles: owner field create/edit/archive/restore and facilities/location/photo controls; booking details and confirmation/cancellation dialogs; expandable games/player rosters, team membership and tournament rows; admin account approvals/ownership attachments; Stripe sandbox review ledger; direct messages; player/admin profile; owner profile editor; site presentation/settings; loading/empty/error states. Existing full-page field/game/team/tournament workflow links still open their original public pages, whose designs are outside this dashboard-only pass. No unsupported reports/calendars or fake charts were introduced.

## Shared system
- Floating sidebar panel and separate account tool surface, navy active pill in light mode/lime in dark; existing role links, compact preference and accessible mobile drawer retained. Compact sidebar previews expand on hover/focus. Existing top/bottom collapse buttons share one state handler.
- Local Manrope + IBM Plex Sans Arabic; dashboard component aliases reference existing global semantic colors. Calm header surfaces, connected real metric strip with SVG icons, real-role quick-access links derived from sidebar. Existing SQL statistics and booking-status chart preserved; no fabricated trends.
- Consistent rounded action variants; structural disclosure rows remain outside button skin. Soft tables, labeled mobile rows, filter bars, pagination, status pills, attachments, forms/file inputs/fieldsets, dialog action rows, profiles, messages and system states. Owner module styles load before the shared final layer.
- Shared dashboard navigation labels and language control support English/Arabic and logical RTL layout. Existing content localization is preserved; legacy content that had no Arabic translation remains in its current language. Theme persistence/circular reveal remain in the existing controller. No global palette or public-page style changes.

## Reference
Rattiva archive safely extracted as text only under local working evidence; 99 source/config/text files inventoried and read for structure. Used sidebar/layout, admin-kit hero/toolbar/table/pager, quick access, statistics, chart/empty-state, owner listing/form/calendar and management-page visual patterns as reference. No Angular runtime, reference business logic, dependencies, branding or fake data imported. Supplied screenshots were the visual baseline; video analysis was not available.

## Validation
- Application build: zero warnings/errors.
- Existing isolated SQL regression baseline: 868 checks passed across homepage, auth, fields, bookings, teams, games/challenges, tournaments, workspace/permissions and payments. New dashboard-shell regression: 86 passed, including exact single-instance skeleton/template hooks, role restrictions, all three shared asset stacks and existing management endpoints. Node theme/avatar/circular-transition baseline: 19 passed. Test database: Kicks_BookingTest_20261204_c39f2026.
- Browser review completed for populated admin overview and recent-booking ledger in light mode. Found/restored the existing workspaceSkeleton dependency before final tests; corrected active sidebar contrast, inherited profile formatting and action radii.
- Full browser API became unavailable when resuming. Native Chrome was briefly usable, then stopped on user-input interference. Remaining role/page/theme/responsive/dialog visual matrix could not be completed. No claim of comprehensive visual verification: owner/player, dark mode, mobile/RTL, expanded nested records and create/edit dialogs require final visual acceptance. Existing behavior/authorization and templates are covered by application regressions, not a substitute for those visual checks.
- No manual-data reset/reseed or business transactions. Running site retains Kicks_BookingTest_20261205_d50f2026, Stripe test mode and CliQ local simulation. Controllers/services/models/schema/routes/payment/auth logic unchanged.

Changed files: dashboard-design-files.txt. Inventory and test logs are in .local/dashboard-design (local evidence, excluded from version control).
