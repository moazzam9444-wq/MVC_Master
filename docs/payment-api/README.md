# KICKS payment API — manual testing guide

Prepared from the current `main` working tree on 4 December 2026. This describes the existing implementation; it is not a proposed API. **No requests, payments, database resets or workflow tests were executed to prepare this package.** Only documentation and Postman artifacts were added.

## 1. Import and connect

Import both files into the Postman desktop app:

- `KICKS-Payments.postman_collection.json` — 54 individually selectable requests, with response assertions.
- `KICKS-Local.postman_environment.json` — blank credentials and record IDs.

Select that environment. The default `baseUrl` is `http://127.0.0.1:5621`. The current manual host metadata identifies database `Kicks_BookingTest_20261204_b28f2026`; this package does not change it. If you run a different local demo host, set its explicit loopback URL. Keep the same hostname throughout: `localhost` and `127.0.0.1` have separate cookie jars.

**Send one request at a time. Do not run all folders as a test sequence.** Success, cancellation and expiry are alternative terminal branches. The collection stops accidental Runner progression after one response. Its pre-request guard skips non-GET requests until you set `allowDemoWrites=true` locally, including login. Sending a booking/registration/outcome request then changes persistent demo data. Choose your own new test records/slots; there are no prefilled booking/payment IDs and no automatic cleanup.

Automatic redirect following is disabled per request. Leave it disabled so you can inspect actual `302 Location` responses instead of mistaking a login page for a successful JSON response. Use Postman's cookie jar; do not add a Bearer token. Keep passwords, CSRF tokens, protected quotes and Checkout URLs local; exported starter files contain none of them. No Stripe secret key or webhook signing secret is needed in Postman.

Swagger/OpenAPI is **not configured** in the current application. No Swagger package, route or authentication bypass was added. These existing MVC actions use form/query binding, not `[FromBody]` JSON bodies. Use `application/x-www-form-urlencoded` for the POSTs below; the Stripe webhook is the exception and consumes raw JSON.

## 2. Authenticate correctly

1. In the environment, enter an existing **Active player** email/password locally. Player is the payer role. An owner or administrator account is not a player checkout account.
2. Send **00.1**: `GET /index.html`. Its script extracts the CSRF token from `<script id="kicks-auth-state" type="application/json">` and Postman retains the associated antiforgery cookie.
3. Set `allowDemoWrites=true`, then send **00.2**:

   ```text
   POST /Pages/Auth/login.html
   Email={{email}}
   Password={{password}}
   __RequestVerificationToken={{csrfToken}}
   ```

   Success: `302` with a local workspace `Location` and Identity cookie `Kicks.Identity`. Invalid credentials can return **200 HTML** with an error; that is not successful authentication. Avoid repeated invalid logins because lockout/rate limiting exists.
4. Send **00.3** after login. The CSRF token is identity-bound; an anonymous token must not be reused after authentication. The script captures `currentUserId` and `currentRole` and asserts a signed-in profile exists.
5. All normal POSTs include the new `__RequestVerificationToken` form field plus the cookie jar. The default ASP.NET antiforgery request header (`RequestVerificationToken`) is an alternative, but the collection consistently uses the form field.

To switch accounts, send **00.4 logout**, set the other credentials, then repeat 00.1–00.3. Logging in while already authenticated returns the existing account's home; it does **not** switch identities. Postman authentication is separate from your browser session. For a genuinely anonymous test, logout or clear the site's cookies and do not send copied Cookie headers.

Current MVC cookie authorization normally returns `302` to `/Pages/Auth/login.html?returnTo=...` for anonymous access, or to `/Pages/Auth/access-denied.html` for the wrong role; the access-denied page itself returns `403`. With redirects followed, these failures can look like HTML rather than the expected API response. CSRF failures usually return `400` without the application's JSON error envelope.

## 3. Create one controlled booking and verify its amount

Use folder **01**. Browse fields, then fill `fieldId`, `date` (`YYYY-MM-DD`, Amman), `hour`, and `durationMinutes` (`60` or `120`). The allowed window is 13:00–23:00 Amman, in full-hour starts, with no overlap. Paid reservations must also allow the server's 30-minute payment hold. Select a future available slot yourself from request 01.2; no script chooses or books one automatically.

| Request | Inputs | Expected result |
| --- | --- | --- |
| `GET /api/fields/{fieldId}/availability` | Query `date`, `durationMinutes` | `200`: `fieldId,date,durationMinutes,timezone,slots[{hour,time,available}],price,currency`. Price is the full selected duration in JOD. |
| `GET /bookings/quote` | Query `FieldId,Date,Hour,DurationMinutes` | `200`: `fieldId,fieldName,startsAt,endsAt,durationMinutes,price,currency,quoteToken,expiresAt`. Quote expires in 15 minutes and creates no reservation. |
| `POST /bookings` | Form `QuoteToken`, CSRF | `201` first creation, `200` durable replay. Response: `booking`, `replay`, `message`, `paymentUrl`. Paid: booking `Pending`; free: `Confirmed`, `paymentUrl:null`. |
| `GET /api/payments/selection?BookingId={bookingId}` | Payer cookie | `200` for a paid booking; captures merchant `paymentId`. Free bookings have no gateway payment, so `404` is correct. |
| `GET /bookings/{bookingId}` | Player who booked, or owner of that field | `200` with `price,status,paymentStatus,financialReview,version,canCancel,...`; unrelated player gets `404`. |

The quote/create scripts store your chosen `quoteToken`, `expectedAmountJod` and `bookingId`. The selection request verifies its numeric `amountJod` still equals the quoted amount. Inspect `amountUsdCents` for the existing Stripe conversion; the original KICKS price remains JOD. The stored server rate and cent rounding are authoritative, not a client-supplied currency or amount.

Repeat **01.5** with the **exact same** quote token after creation. Expect `200`, `replay:true` and the same booking ID; SQL should contain one gateway payment for that booking. Do not obtain a new quote for this replay test. Replaying an old token after cancellation returns that historical cancelled result rather than creating another booking. To start a genuinely new scenario, select a fresh available slot and obtain a fresh quote.

## 4. Exact payment endpoints and response contracts

All URLs below are relative to `baseUrl`. JSON uses camelCase. The field sets below describe shapes; actual values must come from your response.

| Endpoint | Auth / body | Response |
| --- | --- | --- |
| `GET /api/payments/selection` | Player; query **exactly one** of `PaymentId` (GUID), `BookingId` (integer), `TournamentId` (integer) | `200 {id,amountJod,amountUsdCents,summary,status,holdExpiresAt,active,stripeAvailable,cliqAvailable,selectedMethod}`. Amounts are numbers; flags boolean; selected method `null`, `stripe` or `cliq`. Invalid/multiple references: `400`; not this payer's payment: `404`. |
| `POST /payments/continue` | Player + CSRF; one reference above and `Method=stripe` or `Method=cliq` | `200 {"redirectUrl":"..."}`. Stripe URL is HTTPS on `checkout.stripe.com`; CliQ URL is local `/payments/cliq/{paymentId}`. Unknown method: `400`; closed hold/provider conflict: `409`; unavailable sandbox: `503`. |
| `GET /api/payments/{paymentId}` | Payer | `200 {id,status,financialReview,holdExpiresAt,holdActive}`. **No amount, bank reference, SessionId or PaymentIntentId is exposed here.** |
| `GET /payments/{paymentId}` | Payer | HTML review; redirects to the local CliQ page if a simulation already exists. |
| `GET /payments/booking/{bookingId}` | Payer | `302 Location: /payments/{paymentId}` or `404`. |
| `GET /payments/tournament/{tournamentId}` | Current payment's payer | `302 Location: /payments/{paymentId}` or `404`. |
| `POST /payments/{paymentId}/checkout` | Player + CSRF | Legacy Stripe start: `302 Location` instead of JSON. Same underlying checkout service. |
| `POST /payments/{paymentId}/cliq` | Player + CSRF | Legacy local CliQ start: `302 /payments/cliq/{paymentId}`. |
| `POST /payments/{paymentId}/cancel` | Payer + CSRF | Cancels unpaid hold, releases its target, then `302 /payments/{paymentId}`. Already paid payments reject through existing business rules. |
| `GET /payments/cliq/{paymentId}` | Payer; local demo enabled | HTML simulation/receipt, not JSON. |
| `GET /api/payments/cliq/{paymentId}` | Payer; local demo enabled | `200 {messageId,status,reservationStatus,attempts,amountJod,holdExpiresAt,isSimulated:true,settlementVerified:false}`. |
| `POST /payments/cliq/{paymentId}/outcome` | Payer + CSRF; `Outcome`, `ExpectedAttempt` | `302` to simulation page. `Outcome` is exactly `success`, `failure`, `cancel` or `expire`. `ExpectedAttempt` is the nonnegative integer from the latest GET. Invalid input: `400`. |
| `POST /payments/stripe/webhook` | No cookie/CSRF; raw Stripe event JSON and valid `Stripe-Signature` | `200 {"received":true}` after accepted processing; invalid signature/body: `400 {"message":"Invalid Stripe webhook."}`. Unrelated authentic events can be ignored without fulfilling anything. Missing signing configuration can return `503`. |

Normal payment-service errors are JSON `{message:...}` with `Accept: application/json`. Legacy HTML routes may return an HTML error page when you request `text/html`. Malformed GUID routes can simply be `404`. An `active:true` summary means Pending and before the deadline; start/fulfilment still rechecks eligibility, amount and business state.

### References: which identifier means what?

- `paymentId`: the KICKS merchant obligation GUID, shared by both providers. It is not a provider settlement reference.
- Stripe `SessionId` (`cs_test_...`) and `PaymentIntentId` (`pi_...`): persisted in `stripe_checkout_attempts`. Inspect **only your selected payment** with the supplied SELECT script or the Stripe **TEST** Dashboard. The current payer JSON endpoints do not return these fields. A `pi_` prefix alone does not prove test mode or settlement.
- CliQ `messageId` (`KICKS-CLIQ-DEMO-...`): a generated **local simulation reference**, exposed by its status endpoint. It is not a JoPACC/bank transaction reference.

## 5. Stripe TEST: success, decline, cancellation and expiry

Use a fresh paid hold that has never started CliQ. Send **03.1** and inspect the JSON `redirectUrl`. `checkoutUrl` is captured in your local environment. Re-send **03.2** while the same attempt is open: it should return the same Checkout URL, with no duplicate reservation or successful payment.

Open that URL in your browser. Confirm it is Stripe TEST/sandbox Checkout and use only test details. For success, use `4242 4242 4242 4242`, a future expiry and any three-digit CVC. For a generic decline, use `4000 0000 0000 0002`. Enter these only in Stripe's test Checkout, not in KICKS/Postman request bodies. [Official Stripe testing documentation](https://docs.stripe.com/testing).

After successful test payment, poll **02.2**, then read **01.7**. Normal on-time fulfilment is gateway `Paid`, booking `Confirmed`, `financialReview:false`. The server verifies the signature, retrieves the actual Checkout session from Stripe, checks test mode, amount/currency, payer/attempt/scope references and fulfilment eligibility, and then commits the transition. A signed late/ineligible payment can instead be `Paid` with `financialReview:true` and **no confirmed reservation**; investigate, do not pay again.

The current manual host metadata says the sandbox listener was ready at its last startup. Keep that existing listener running. Do not start an unrelated listener or paste webhook secrets into Postman. If payment remains Pending, verify delivery to `/payments/stripe/webhook` using the existing server/listener logs or Stripe TEST Dashboard. Returning from Checkout may ask for browser login because its cookie is separate from Postman's.

| Stripe test action | KICKS result while hold is active |
| --- | --- |
| Card declined | Gateway and booking stay `Pending`; retry within the same hold. There is no gateway `Failed` enum or KICKS API that fabricates Stripe failure/success. |
| Browser Back/Cancel or `?return=cancel` | Returns to payment page; **does not cancel the hold**. |
| Manually call `?return=success` before payment | Still Pending. A redirect/query parameter is not verification. |
| Explicit `POST /payments/{id}/cancel` | Gateway `Cancelled`, unpaid booking `Cancelled`; an open Stripe session is closed or retried for closing by the worker. |
| Let the 30-minute hold expire | Gateway `Expired`, unpaid target released. Worker runs roughly every 15 seconds; `holdActive:false` can appear before raw status catches up. No public Stripe “force expiry” endpoint exists. |

For webhook replay, use the provider's supported resend/delivery tooling for the **actual test session/event tied to your payment**, then poll and compare SQL. Re-delivering the same EventId must not fulfil twice. The database stores EventId uniquely and the handler locks processing. A generic `stripe trigger checkout.session.completed` fixture is normally unrelated to your KICKS obligation and is not proof of success here. The collection includes an **unsigned rejection** request, not a fabricated signed-success request. [Stripe webhook verification and redelivery guidance](https://docs.stripe.com/events/manage-webhook-endpoints).

## 6. CliQ local simulation: failure, retry and terminal outcomes

Use a **different fresh hold**, with no Stripe checkout attempt. Send 04.1, then 04.2. The latter captures `cliqAttempt` and `cliqMessageId`.

1. Send **04.3 failure** using `ExpectedAttempt=0` (or the actual current value).
2. Read **04.2**: status `Failed`, attempts `1`, reservation `Pending`, `isSimulated:true`, `settlementVerified:false`.
3. Send **04.4 success** with the newly captured attempt `1`.
4. Read **04.2**, **02.2**, **01.7** and your SQL rows.

| CliQ outcome on a valid pending target | Simulation status | Gateway status | Booking / tournament entry / game seat |
| --- | --- | --- | --- |
| `failure` | `Failed` | `Pending` | Still `Pending`; retryable until deadline |
| `success` | `SimulatedPaid` | **`Cancelled`** | `Confirmed` / `Registered` / `Joined` |
| `cancel` | `Cancelled` | `Cancelled` | `Cancelled` / `Withdrawn` / `Left` |
| `expire` | `Expired` | `Expired` | `Cancelled` / `Withdrawn` / `Left` |

Gateway `Cancelled` after **simulated success** deliberately closes the unused Stripe option. It does not mean the simulated booking failed. Read the CliQ and business target together. No Stripe Paid row/capture/webhook is fabricated. Local expiry is an existing demo outcome, not bank behaviour. If target eligibility was lost or the deadline passed, outcome processing can cancel/expire instead of reporting simulated success.

For a duplicate test, record the status/attempt count, then send **04.7** with the **previous** outcome and **old** ExpectedAttempt. It returns `302` but is a no-op. A stale attempt count or terminal simulation cannot apply the outcome twice. Get status before each intended **new** outcome; don't “fix” the replay request to the new attempt, because that would be a new deliberate action. Test cancellation and expiry on separate holds, not after success.

Once either provider has started, do not switch it on the same hold. A pending Stripe attempt blocks CliQ; an existing simulation blocks Stripe. Use the normal unpaid cancellation/new-hold process to select another provider.

## 7. Security and amount-tampering checks

Use folder 05 only on records you deliberately chose for testing.

- **05.1:** extra `Price`, `AmountJod`, `PayerId`, `UserId`, `Status` on an already-created booking are ignored; only its protected QuoteToken binds. Expect same replay ID and stored price. **05.2:** changed quote token returns `400`; no new booking.
- **05.3 actually starts the chosen demo provider.** On a compatible fresh pending hold, forged amount/currency/payer fields are ignored by `PaymentReference`; inspect selection/SQL/Stripe test Checkout to verify the original server price and conversion. It must not become 0.01 JOD, 1 cent, another payer or Paid just because those fields were submitted.
- **05.4/05.5:** unknown method or multiple references returns `400`.
- **05.6:** omit CSRF while authenticated; expect `400` before checkout dispatch.
- **05.7–05.9:** retain original IDs, switch to a different unrelated active player, refresh CSRF, then inspect/start the first player's payment/booking. Expect `404`. Using that other player's own CSRF is essential: otherwise you test CSRF instead of ownership. Reusing another player's quote also returns `400` (“belongs to another session”), not a new booking.
- **05.10:** switching a started provider or restarting a terminal hold returns `409` from the unified start path.
- **05.11:** after logout, expect the login challenge; do not treat a followed HTML login page as payment JSON.
- **05.12:** unsupported simulation outcome returns `400`.
- Owners cannot start player checkout; administrators can read financial histories but are not payer overrides. For role testing, use normal role accounts and check the redirect/access-denied response. Never change roles to perform a payment test.

## 8. Other existing paid workflows

Folder 06 covers real existing records, not new financial rules:

- **Open Games:** `GET /api/games/{id}`, then `POST /games/{id}/join` with `Position` (`Goalkeeper`, `Defender`, `Midfielder`, `Forward`) and CSRF. Paid join returns `paymentUrl:/payments/{guid}`; same pending join reuses its hold. Free join has no payment. Confirm `participation`/`joined` by reading game details after payment.
- **Tournaments:** `GET /api/tournaments/{id}`, then captain `POST /tournaments/{id}/register` with CSRF. A matching eligible team/active roster and open registration are required. Paid entry Pending, free entry Registered. Resolve using `TournamentId`, then reuse the provider requests. Inspect `ownRegistration` afterward.
- **Open Challenges:** host gets `GET /api/challenges/{id}` and reads `requests[]` plus `version`. `POST /challenges/{id}/requests/{requestId}/accept` with that Version chooses one pending applicant. Existing pitch checks apply. A priced pitch creates the **host's** booking/payment; re-read details, capture `reservation.id`, clear `expectedAmountJod`, resolve by BookingId and pay as host. Choosing an applicant is a real workflow action, not a quote.
- **Legacy addressed challenges:** opponent uses `POST /challenges/{id}/accept` with Version; **host** still pays. Switch to host before resolving the payment. No pitch/no fee means no payment. Stale challenge versions return `409`; do not repeatedly accept to retry checkout. Resume the already-created payment instead.

Team creation, applying to challenges and other currently free actions do not acquire fees. Optional owner game/tournament creation endpoints already exist but are not necessary for testing payments on existing eligible records.

## 9. Database consistency and transaction references

Open `Inspect-Payment-ReadOnly.sql` in SSMS, explicitly choose the **current demo catalog**, and paste only your captured `paymentId`/`bookingId` (and optionally a known test webhook EventId). It contains SELECTs and local variables only; no INSERT/UPDATE/DELETE, schema changes or resets. It returns the selected obligation, its target and provider references without keys, signatures, credentials or card data.

Check these together:

1. Exactly one target among BookingId, RegistrationId and GameParticipantId; positive JOD amount, stored USD conversion, and the correct payer.
2. Booking price equals its payment snapshot. Replays keep the same booking/payment IDs. At most one Pending payment per team registration/game participant; a later legitimate rejoin/re-registration can have a new payment, so historical total >1 is not automatically a duplicate.
3. Stripe success: target confirmed, gateway Paid/PaidAt set, attempt Paid with real test session/intent references; processed matching webhook outcome `Fulfilled`. A late/ineligible verified test payment can instead require manual review.
4. CliQ success: simulation SimulatedPaid/IsSimulated=1, target confirmed, gateway Cancelled/PaidAt null, and **no Stripe checkout attempt for that hold**.
5. Failure leaves the hold Pending; cancellation/expiry releases the target. Allow worker/webhook timing before comparing separate reads. Subsequent legitimate completion/cancellation can change a business target after payment; interpret history rather than assuming a permanent Confirmed state.

Admin audit: `GET /api/payments/history?page=1&review=false` returns `{items,total,page,pageSize,paidUsdCents,reviewCount,reviewOnly}`; each item has merchant ID, booking/registration IDs, description, payer, JOD/USD/rate, status and financialReview. It does not expose Stripe session/intent IDs. With CliQ demo enabled, simulation payments are excluded from that Stripe-oriented history. `GET /payments/cliq/history` is **HTML**, limited to the latest 100; there is no current CliQ history JSON API.

Finish by inspecting your own records. Cancel only your intentionally created **unpaid** test holds through the API, or let them expire. Paid cancellation/refund handling remains the existing business workflow with manual financial review; there is no automatic refund API in this package. Do not delete test records directly from the manual database.

## 10. Verification boundaries and implementation references

The 54-request collection was checked against the Postman v2.1 schema (schema identifier metadata normalized locally for the installed validator). All 102 embedded scripts compiled; variable references and CSRF coverage were checked. Another 24 offline assertions checked the guards and token/ID/URL capture scripts using in-memory sample structures, **not endpoint responses**. Its request/response contracts were traced in `Controllers/PaymentsController.cs`, `CliqDemoController.cs`, `BookingsController.cs`, `ActivitiesApiController.cs`, `TournamentApiController.cs`, `_AuthState.cshtml`, payment services/mappings and booking/activity view models. No application build or workflow run was needed because no application code changed. Actual API responses and pass/fail outcomes are for **you** to obtain by sending the requests.

Remaining constraints: Stripe confirmation requires its working TEST configuration and correctly forwarded signed webhook; CliQ is Development-only local simulation with no bank authentication or settlement; current amount conversion remains the existing server JOD→USD snapshot; full provider reference retrieval is SQL/Stripe Dashboard rather than a new payer API. This guide does not expose configuration secrets or add API functionality.
