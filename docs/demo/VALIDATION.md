# Demo validation — 3 December 2026

Project: `C:\Users\USER\Desktop\KicksMvc`, branch `main`. Dedicated preview: http://localhost:5621/. Database: `Kicks_BookingTest_20261203_a17e2026`.

## Database and safety

- Inspected the actual EF entities, SQL relationships/check constraints, Identity roles, and booking/game/team/challenge/tournament/payment services before generating fixtures.
- Pre-task checkpoint: `706504ee33726c9e421b290fb61908785365446a` (`refs/checkpoints/demo-platform-before`). Original and previously active databases backed up with COPY_ONLY/CHECKSUM; backups verified.
- Dedicated physical demo database files; original `Kicks` and previous host database retained. Prior host on port 5636 remained running.
- 38 tables; all **80 foreign keys and 91 check constraints** enabled and trusted. `DBCC CHECKCONSTRAINTS` and `DBCC CHECKDB` passed.
- Fifteen fixture checks passed: account isolation, counts, captain/roster integrity, game capacity/free pricing, booking prices/owners/durations/hours/Amman offsets, honest sandbox records, no active field-allocation overlaps, and remaining public availability/registration capacity.
- All **24 public pitches have free slots tomorrow**. One archived pitch stays outside public discovery.
- Reset-Demo.ps1 was actually executed: backup current demo, verify backup/baseline, restore isolated baseline, reseed through existing services, verify and restart. A second `--seed` retained the same dataset without duplicates or shifted dates. Attempting initial-copy cleanup on the populated demo was correctly refused; 93 accounts and 73 bookings remained intact.
- Final populated backup `Kicks_demo_ready_20261203.bak` passed RESTORE VERIFYONLY with CHECKSUM. No schema migrations or production application changes were introduced.

## Live HTTP and browser checks

Twenty live HTTP checks passed before the final clean reset:

- Public catalog: 24 fields, archived exclusion, exact Irbid maximum-price filtering, all 24 field photos and all 12 logos load.
- Completed tournament #1 exposes all three finalized fixtures; tomorrow's Yarmouk 18:00–20:00 game correctly blocks its field hours while other hours remain available.
- Normal password/cookie login and correct dashboard for player78, owner01, admin and captain player01; player-to-admin access rejected with 403.
- Pending owner visible to administrator; captain receives actionable requests.
- Open Game join/leave works and releases the place.
- Free booking quote/create/cancel works with current version and normal CSRF validation.
- Paid booking creates a real sandbox hold; review shows **25 JOD / 35 USD**; unpaid cancellation releases it.

After the reset, all **13 read/authentication checks** passed again. The action checks' disposable bookings/participation changes were removed by that reset.

Browser inspection confirmed public field results; seeded player, owner and admin dashboard records/counts; pending owner/player rows and fictional proof link; tournament entry stages; and a completed bracket with 3–2 scores, a 2–2 match settled 5–4 on penalties, and Yarmouk Falcons as champion. The final public homepage remains open and signed out for manual testing.

## AI, payments, and builds

- One actual live Arabic request, `بدي ملاعب بإربد سعر الساعة أقل من 20 دينار`, returned exactly field #4 (0 JOD) and #1 (18 JOD), strict `<20`, city Irbid. Response source **Ollama**, measured HTTP latency **8,821 ms**. No model/prompt/RAG code changed.
- Existing Stripe read-only preflight: `ReadyUsdSandbox`, test mode verified, no DB access. Existing Stripe listener ready and forwarding to port 5621 after the final restart. No secrets printed or added to source.
- Both preview build and final standalone seed-tool build passed with **zero warnings and zero errors**.

Full successful card payment and signed-webhook confirmation are provided as a **manual scenario**, not claimed as executed. No successful payment events or sessions were fabricated. The dataset has 36 explicitly legacy demo-ledger entries plus genuine pending/expired/cancelled sandbox holds.

## Practical limits

- Open Games are free-only under the implemented creation service.
- Captains are players; reviews are platform feedback. Membership requests and unread messages cover existing invitation/notification-like workflows; no unsupported entities were invented.
- No dedicated challenge result/completion API exists. Past Booked challenges retain their actual reservation history.
- Venue ratings and photos are illustrative; city-level map points are explicitly labelled. These are fictional venues, not real businesses.
- Pending holds naturally expire after 30 minutes; current-day fixtures and tournament progression follow the real clock. Reset reanchors dates. Final seed: see manifest.json.
- This is a focused end-to-end demo validation, not exhaustive testing of every possible state transition. The manual guide identifies recommended accounts and remaining scenarios.

Local detailed logs: `.local/demo-platform/{verify,idempotence,smoke-final,reset-check,final-integrity,seed-build-final,initialization-guard}.log`; AI response is stored locally in `assistant-smoke.json`. They are excluded from Git.
