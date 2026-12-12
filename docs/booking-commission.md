# Stripe TEST booking commission

Before checkpoint: `refs/checkpoints/commission-before` / `c502113feed07e86668aaaf6e735d414bf5d19ca`. Final: `refs/checkpoints/commission-final`. No push/deploy.

## Behavior

- Authorized platform share is now 10% on new field bookings, including field reservations created through challenges. Customer total is unchanged; 20 JOD is allocated as 2 JOD platform and 18 JOD venue, before any gateway costs. Free reservations remain zero. Open Game participant fees and tournament entry fees do not acquire a new commission under this booking-only request.
- Admin → Site settings → Booking commission changes the rate (0–100%, maximum two decimal places). Admin-only endpoint `/dashboard/settings/commission`, CSRF, typed validation and an optimistic previous-rate check. The existing site-presentation form still cannot change financial values by posting unrelated fields.
- Shared server policy reads the setting once when creating a reservation and stores the existing booking commission/rate/net columns. Totals round to two decimal places with the existing monetary convention; commission + venue net equals gross. Existing reservations, including pending reservations and replayed creation requests, keep their snapshots. No schema migration.
- Admin → Payment review shows the platform/venue allocation in JOD and each reservation's frozen rate. Allocation totals include only paid Stripe booking records backed by a paid Checkout attempt/payment-intent reference, an active confirmed/completed reservation and no financial-review flag. Pending, failed, expired/cancelled, review-required and CliQ simulation records do not earn the reported Stripe platform share. Re-reading the ledger does not create any new credit.
- Owner booking history shows gross price, site share and venue share. Allocation is accounting information, not a withdrawal balance. No extra charge is added to players.

## What “received by admin” means here

Stripe remains TEST-only. The existing Stripe project account receives the entire test charge in Stripe; no separate 10% destination transfer is generated. KICKS identifies the platform's 10% portion in the admin allocation report after the existing signed-webhook fulfilment succeeds. Platform totals are not assigned to the personal bank account of whichever administrator is signed in.

No live payments, bank transfers, Stripe Connect setup, payout APIs, commissions on unrelated features, refund automation or changes to provider Checkout/webhook logic were enabled. The same sandbox verification/idempotency/hold rules remain authoritative. CliQ remains local simulation and is always excluded from the Stripe ledger even if its runtime flag is disabled.

## Validation

- 30 new isolated SQL/API accounting checks passed: default/new rate, frozen existing snapshot, durable creation replay, 20→2+18 split, rounding, free transactions, all-role restrictions, CSRF, invalid/stale settings, unverified paid flags, eligible capture fixture, repeated reads, cancellations, financial review and CliQ exclusion.
- 111 booking regression assertions, 56 workspace assertions, 19 challenge service checks, 20 Open Game payment service checks and 97 data-presentation checks passed. These run on separate `Kicks_BookingTest_20261204_c39f2026`.
- 48 existing Node presentation/theme/sidebar/avatar/nearby tests passed; final build succeeded with zero warnings/errors.
- The accounting tests use explicitly controlled SQL fixtures for captured-state projections. They are not new verified Stripe API transactions. A fresh end-to-end hosted Stripe checkout was not executed in this pass. Admin settings/report browser interactions remain unverified; endpoints and rendered Razor hooks are covered by integration checks.
- Current manual DB `Kicks_BookingTest_20261205_d50f2026`: changed only settings row 1 commission rate from 0 to the authorized 10. No existing bookings/payments were recalculated, reset or reseeded. Previous value saved locally in `.local/commission/manual-setting-before.json`. Site restarted at http://localhost:5621 with Stripe TEST listener ready.

## Review

Open `/Pages/Dashboard/admin.html#settings` to change the rate; `/Pages/Dashboard/admin.html#revenue` to see verified TEST allocations. Existing captures with historical zero-rate snapshots stay zero. Test a new reservation to see the new policy.
