# Unified demo payments

Checkpoint: `refs/checkpoints/unified-payment-before` (`12018e3`). No schema changes or manual-database reset/reseed.

## Entry points covered

| Existing payment obligation | Entry and recovery surfaces | Behaviour |
| --- | --- | --- |
| Field booking | Field details; player bookings and payment-review links | Choose the inline method, validate the server quote, create/reuse hold and open provider. |
| Paid Open Game seat | Open Games directory/details; pending-seat payment links | Choose before joining; existing seat hold and payment rules apply. Free games stay free. |
| Tournament team entry | Tournament details; registered-team/payment links | Choose before paid registration; free registration remains immediate. |
| Challenge pitch reservation | Host captain choosing an applicant; host's pending payment link; bookings | Host chooses payment for the existing pitch total. Legacy addressed invitations still require the host to pay. Posting/applying and challenges without a paid pitch stay free. |

Administrative payment histories and completed receipts remain read-only. Team creation/membership and the other currently free features acquire no fee.

## Shared implementation

- `Views/Shared/_PaymentAssets.cshtml`: request-deduplicated assets/configuration, reused by public and dashboard shells.
- `wwwroot/js/payment-selection.js`: one accessible radio-card renderer placed directly in booking, paid-game, tournament and host-challenge actions, plus the payment retry page, dynamic action label, cached pending result, direct provider launch and payment-link recovery.
- `wwwroot/css/payment-selection.css`: scoped navy/lime theme, light/dark, responsive layout, logical direction and reduced-motion support.
- `Services/Payments/PaymentSelectionService.cs`: payer-scoped reference resolution, SQL summary and dispatch to the existing Stripe/CliQ services.
- `GET /api/payments/selection` and CSRF-protected `POST /payments/continue`: one reference (payment, booking or tournament), no client amount or payer accepted.
- Official unchanged Stripe/CliQ logos and attribution in `wwwroot/assets/payments/`.

Updated integrations: `Views/Fields/Details.cshtml`, `Views/Tournaments/{Index,Details}.cshtml`, `Views/Payments/Review.cshtml`, `server-bookings.js`, `server-activities.js`, `server-tournaments.js`, public/dashboard asset partials and payment-review styles. Existing Open Games/Challenges views inherit the shared assets and use their existing cache-versioned activity script.

Pending operations are reused on provider retries. Existing provider locks prevent starting CliQ after a Stripe attempt, or Stripe after simulation. A changed server total/method requires review before continuing. SQL service transactions, eligibility, availability, holds, expiry, callbacks and idempotency remain authoritative.

One related defect found by the new expiry regression was fixed: CliQ simulated expiry now assigns the same timestamp to the payment and tournament-registration deadline, so the existing release guard can withdraw that exact hold.

## Verification

- Build: succeeded, 0 warnings/errors.
- 25 unified checks on `Kicks_BookingTest_20261204_c39f2026`: all four obligations, ownership, reference validation, method validation, HTTP authorization/CSRF, forged amount/payer, retries, simulation outcomes, expiry, official Stripe TEST session creation/reuse, provider exclusion and unpaid cancellation.
- 19 Open Challenge and 20 paid/free Open Game regression checks passed on that same separate test catalog. Fixtures cleaned afterward.
- Live visual inspection: inline booking and tournament payment cards, method/button switching, desktop/mobile and light/dark. Only quote/form previews were opened on the manual database; no business action was submitted there.
- Website restarted with `tests/ManualPrep/Start-Manual.ps1`, still connected to `Kicks_BookingTest_20261204_b28f2026` at `http://127.0.0.1:5621`.

To rerun only the new focused suite (mutates its disposable test catalog only):

```powershell
$env:KICKS_TEST_CONNECTION='Server=localhost;Database=Kicks_BookingTest_20261204_c39f2026;Trusted_Connection=True;TrustServerCertificate=True'
dotnet run --project tests/Auth.Integration -- --payment-selection-core
```

## Existing limitations retained

CliQ is a Development-only local simulation, not a JoPACC bank integration. Stripe remains TEST-only and uses the existing fixed JOD-to-USD conversion; the Stripe amount appears when resuming the actual hold. Switching provider after an attempt starts still requires cancellation/new reservation under the existing rules. No full card-payment completion was performed during the visual checks; manual workflows are left for the user.
