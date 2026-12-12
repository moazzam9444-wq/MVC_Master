# Owner booking earnings — Stripe TEST

Before: `refs/checkpoints/owner-earnings-before` / `1d83dbf1ba103ef7b79a47b14bd805218884bb5e`. Final: `refs/checkpoints/owner-earnings-final`. No push/deploy.

## Minimal extension

- Existing owner Bookings page now shows total paid booking revenue, deducted platform commission and net owner earnings in JOD, reusing the admin commission summary styles and existing theme tokens. Three responsive summary cells, no new page or controls.
- Existing per-booking total cell retains the stored gross, percentage, commission and net, and now states whether the booking contributes to the Stripe TEST summary. Pending/Cliq/legacy/review rows remain accessible with their existing actions, but never masquerade as confirmed earnings.
- `BookingCommission.EligibleStripePayments` is shared by admin allocation totals/row inclusion and owner projections. Rules are unchanged: paid gateway record; a paid Checkout attempt with session/payment-intent references; confirmed/completed booking; no financial-review flag; no CliQ simulation record. No new commission calculation or re-pricing.
- Owner scope comes from the authenticated account and the existing booking access rule: both the reservation owner and the field's current owner must match. A query-supplied OwnerId cannot grant access. Player summaries remain null and the player layout is unchanged.
- Totals are all-time, across the full eligible owner dataset before search, period selection and pagination. This matches the admin's all-time allocation summary semantics and is stated alongside the summary. Individual records retain historical rates, including zero-rate bookings. Gross = stored commission + stored net.
- CliQ is explicitly labeled in owner rows even if local simulation is currently disabled, and is always excluded from Stripe TEST totals. No Connect, bank settlement, payouts, provider changes or financial setting updates.

## Verification

- 22 focused SQL/API/Razor checks passed on separate `Kicks_BookingTest_20261204_c39f2026`: zero totals; multiple owners; reconciliation to admin commission/net aggregates; historical 0/10/15% snapshots; pagination/search/period independence; pending/expired/cancelled/unverified/review/CliQ exclusions; owner detail isolation; injected OwnerId ignored; owner markup; unchanged player layout; repeated-read stability. Paid-state fixtures are controlled SQL accounting records, not new verified Stripe transactions. Fixtures are cleaned up.
- Existing commission regression: 30 passed. Existing booking regression: 111 passed. Final build succeeded with zero warnings/errors.
- No manual database records or schema changed. Dedicated preview restarted using existing `Kicks_BookingTest_20261205_d50f2026`. Single Stripe TEST project account retained.
- Browser screenshots, responsive/theme/RTL rendering and a fresh Stripe-hosted payment were not exercised in this focused pass. Server-rendered owner markup and both API scopes are covered by the integration test; this is not a claim of browser visual verification.

Preview: http://localhost:5621/Pages/Dashboard/owner.html#bookings
