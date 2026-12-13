# CliQ local payment simulation

KICKS is an academic demo. This integration does not move money, connect a bank account, or assert verified CliQ settlement.

## Run and review

From `C:\Users\USER\Desktop\KicksMvc`:

```powershell
./tests/DemoData/Start-Demo.ps1
```

Open **http://localhost:5621/**. Sign in as `player78@kicks-demo.test`, password **`KicksDemo2026!`**, or another active demo player. Choose an available paid field session, reserve it, and select **Continue with CliQ demo** on the payment review page. Stripe TEST remains available as the other method.

The CliQ page provides:

- **Simulate successful payment**: confirms an eligible reservation and records `SimulatedPaid` in the separate CliQ ledger.
- **Simulate declined payment**: retains the existing temporary hold and permits retry until expiry.
- **Cancel demo payment**: cancels the unpaid hold and releases the slot.
- **Simulate expiry**: immediately exercises expiry for that demo hold; naturally elapsed holds also expire through the existing background worker.

Success remains a simulation, not bank settlement. The receipt API always returns `isSimulated: true` and `settlementVerified: false`. The dashboard identifies the payment as a CliQ demo. Normal booking cancellation rules continue to apply after simulated success.

Captains can also choose CliQ simulation for paid tournament entries; the existing registration, capacity, frozen-roster and withdrawal rules are retained. Field-backed challenge bookings use the same eligibility and reservation checks.

Administrator: `admin@kicks-demo.test`, same demo password. **Payment review → CliQ local simulation history** displays a separate history, excluded from verified Stripe totals.

Once CliQ is selected, the hold stays with that method. If a Stripe attempt has already started, create a new reservation after cancelling the unpaid Stripe hold to choose CliQ. This prevents two payment methods racing for one reservation.

## Reference and sandbox attempt

Foundation: `Jopacc (2) (1).zip`, its PIS initiation/status pattern, JOD amounts, `messageId`-style references, and explicit distinction between acceptance and settlement. Subscription sample prices were not copied; amounts come from actual KICKS reservations.

The supplied `v0.4.3` development gateway was tried first with fictional 25 JOD sandbox data, interaction/idempotency headers, and no personal/bank information. It timed out after **20 seconds**. The reference contains no gateway API key; the published sandbox policy requires `x-Gateway-APIKey`. Authentication and successful external initiation were therefore not verified.

The implemented mode is deliberately **local simulation**. Runtime checkout makes no JoPACC network requests and stores no bank credentials. Do not describe it as a connected or verified JoPACC gateway. The reference's confirmation relay is not exposed as a way to claim a real payment.

## Small implementation boundary

- `CliqDemo:Enabled=true` **and Development environment** are required. Default configuration leaves the feature off. The demo launcher enables it; Production rejects its endpoints.
- One additive table, `dbo.cliq_demo_payments`, records simulated status, a stable reference, attempt counter, timestamps and an enforced `IsSimulated=true` flag, linked to the existing payment obligation.
- The empty `cliq_demo_payments` table is created on every database by the EF migration `SyncPaymentSchema` (`dotnet ef database update`), because bookings, commission and payment pages look it up even when the demo is off. The demo itself stays off unless `CliqDemo:Enabled` is set in Development. `database/migrations/AddCliqDemoPayments.sql` is still run by the start/reset scripts on isolated demo databases and does nothing where the table exists.
- Existing Stripe reservation amounts and 30-minute holds remain the source of truth. The current Stripe sandbox configuration is retained; local CliQ does not need JoPACC credentials or external network availability.
- Existing transaction locks, account/owner/captain checks, availability and fulfilment validation are reused. Stripe's signed-webhook processing is unchanged.
- Simulated success closes the unused Stripe option as `Cancelled`; it never sets a Stripe gateway row to `Paid`, fabricates a Stripe session/event, or adds verified revenue. The separate demo ledger and read models carry the simulated receipt.
- Payer-scoped endpoints, existing CSRF protection, durable single-method selection, and attempt counters protect against unauthorized requests and stale/duplicate submissions. No new dependencies or payment framework were introduced.
- Read projections and payment captions distinguish simulated outcomes in bookings, tournaments, challenges, admin history and the assistant's existing payment-status tool. AI models, prompts, routing and RAG were not changed.

## Verification and recovery

- Git checkpoint: `refs/checkpoints/cliq-demo-before` → `49434c4bafed1810bfd6eb90a6f2467b95ad0bb2`; existing work/index preserved.
- Verified pre-change database backup: `C:\Program Files\Microsoft SQL Server\MSSQL17.MSSQLSERVER\MSSQL\Backup\Kicks_before_cliq_demo_20261204.bak`.
- **67 focused HTTP/integration checks passed**, using normal Identity logins and real SQL Server business services. Covered success/retry/cancel/manual and natural expiry, replay, price tampering, ownership, CSRF, disabled/Production refusal, tournament registration/withdrawal, Stripe cancellation and rejection of unsigned webhooks.
- **11 checks against the actual running host passed** for method selection, decline/retry, success, cancellation, expiry, prices and actual reservation states. Browser verification confirmed decline/retry, success receipt and dashboard labels; light/dark screenshots and narrow/desktop layout checks were inspected.
- Builds passed with zero warnings/errors. SQL foreign-key/check validation and DBCC CHECKDB passed; all 81 foreign keys remain enabled/trusted. Verified Stripe paid rows and webhook events were not fabricated. Stripe's read-only preflight independently returned `ReadyUsdSandbox` with test mode verified after implementation.

Reusable checks (create clearly marked demo fixtures in the isolated database):

```powershell
dotnet run --project tests/DemoData -- --cliq-tests
./tests/DemoData/Smoke-Cliq.ps1
```

`Smoke-Cliq.ps1` leaves a fresh interactive checkout; its URL/account are recorded in `.local/cliq-integration/preview.json`. These checks retain simulated receipts and booking history. Use the existing `Reset-Demo.ps1 -Start` when you want a freshly seeded dataset; it backs up the current demo before resetting.

Detailed local logs: `.local/cliq-integration/{sandbox-probe.json,tests.log,live-tests.log,preview-start.log}`. Stripe's listener is configured and ready in the preview. A new completed Stripe card checkout was not executed in this phase; Stripe's hold/review/cancel and webhook rejection paths were regression-tested.
