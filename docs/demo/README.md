# KICKS demo platform

Live preview: **http://localhost:5621/**  
Login: **http://localhost:5621/Pages/Auth/login.html**  
Database: `Kicks_BookingTest_20261203_a17e2026`, local SQL Server, Windows authentication.

CliQ local simulation is now available alongside Stripe TEST on paid reservation reviews. See [CliQ demo instructions and validation](CLIQ.md) for success, decline/retry, cancellation and expiry testing. Simulated receipts are separate from verified Stripe captures.

The original `Kicks` database and the previously running database/website on port 5636 are preserved. Only the isolated catalog above is reset. No production application code, schema, permissions, or UI was changed for this dataset.

## Accounts

Every demo account uses **`KicksDemo2026!`**. Emails are fictional, non-deliverable `.test` addresses.

| Purpose | Email | Recommended use |
|---|---|---|
| Independent player | `player67@kicks-demo.test` | Book pitches, join games, request team membership, create a new team |
| Spare independent player | `player78@kicks-demo.test` | Second browser session; new actions without existing team membership |
| Captain, Yarmouk Falcons | `player01@kicks-demo.test` | Membership requests, team settings, challenges, tournament entries |
| Rival captain, Irbid United | `player06@kicks-demo.test` | Respond to the first captain; challenge and registration scenarios |
| Irbid field owner | `owner01@kicks-demo.test` | Yarmouk Arena, Al Husn Pitch, archived Training Ground; historical bookings |
| Free-pitch owner | `owner02@kicks-demo.test` | Irbid Community Pitch, Northern Stars, free reservations |
| In-progress tournament owner | `owner04@kicks-demo.test` | City Football and Yasmeen Ground; tournament #2 results and progression |
| Administrator | `admin@kicks-demo.test` | Accounts/approvals, records, messages, feedback, payment history |

All **93 credentials, names, roles, cities, and account states** are in [accounts.csv](accounts.csv), also available in [accounts.json](accounts.json). Owner accounts run `owner01`–`owner10`; active players run `player01`–`player78`.

Captain is a player capability, not a separate role. The implemented roles are exactly **player, owner, admin**.

Expected blocked sign-ins: `pending-player@kicks-demo.test`, `pending-owner@kicks-demo.test`, `inactive-player@kicks-demo.test`, and `rejected-owner@kicks-demo.test`. The pending owner includes a clearly marked fictional ownership PDF for administrator review. Approve pending requests through the normal admin interface; do not expect them to log in before approval.

Use separate browser profiles/incognito sessions for simultaneous roles. Localhost cookies are shared across ports, so log out before switching between demo and original hosts.

## Dataset and time

[summary.json](summary.json) contains verified counts, and [manifest.json](manifest.json) maps actual IDs, account recommendations, and the seed timestamp. A fresh reset creates:

- 78 active players, 10 active owners, one administrator, and four account-lifecycle fixtures.
- 25 pitches in Irbid, Amman, Zarqa, Ajloun, Jerash, Salt, Madaba, and Aqaba; 24 discoverable and one archived. Prices 0–45 JOD/hour; 5v5, 6v6, and 7v7, with facilities and validated photographs.
- 12 teams, 66 unique roster members, 12 independent players, 65 membership-request records, original demo shield logos, and recruiting positions. Salt Knights is deliberately full.
- 73 bookings spanning Confirmed, Completed, Cancelled, and Pending; past owner-actionable reservations and upcoming free/paid scenarios.
- 35 Open Games when the seed runs before today's 19:00 game cutoff; otherwise 34. Skill levels, full/open/cancelled/ended games, join/leave history, and 218 participation records at the initial seed.
- 10 challenges, 9 tournaments, 27 registrations with frozen rosters, and 14 generated fixtures, including six completed matches, penalties, and a champion.
- 24 platform-feedback records, 46 authorized/unread message records, 36 explicitly legacy demo-payment records, and real sandbox payment holds with pending/expired/cancelled examples. No successful Stripe transaction or webhook is fabricated.

Dates are anchored to the **day you reset**, in **Amman UTC+03:00**. The initial run was 3 December 2026. Upcoming game dates cover the next 24 days, tournament dates reach day +30, and past records remain available as history. All 24 public pitches had free slots tomorrow when verified.

The real reservation rules are **13:00–23:00**, full-hour starts, and **60 or 120 minutes**. The database has no separate per-venue hours feature. A 120-minute session cannot start after 21:00. Players may cancel their own confirmed bookings at least three hours before kick-off; owners have their existing cancellation/completion rules. Open Game leave requires at least one hour remaining. Paid holds expire after 30 minutes; use a fresh booking or reseed when an old hold expires.

Pitches, people, teams, and competitions are fictional. Existing football photographs are illustrative, and coordinates identify the city centre rather than a real venue. Catalog ratings are illustrative legacy metadata, not invented player-review aggregates. Phone numbers are left empty rather than attaching real numbers to fictional people.

## Practical manual testing

1. **Discovery and availability** — signed out, browse Fields and filter Irbid, 5v5, maximum 20 JOD/hour. Community Pitch (#4, free) and Yarmouk Arena (#1, 18 JOD) match. On day +1, Yarmouk's 18:00–20:00 Open Game blocks both hours; other slots remain free. Compare 60/120-minute totals, invalid hours, and the archived pitch's exclusion.
2. **Free booking and cancellation** — log in as player67, use Community Pitch (#4) or Ajloun Community Ground (#12), choose a free future slot, reserve, inspect the dashboard, then cancel with more than three hours remaining. Use owner02 for Irbid owner-side management. Historical ended Confirmed reservations allow the respective owner to test completion.
3. **Sandbox payment** — player67 can start a new paid booking on Capital Arena (#5, 25 JOD/hour). Review shows 25 JOD / 35 USD for one hour using the configured test conversion, then Continue to Stripe TEST. Complete, abandon, cancel, or let the hold expire; inspect booking/payment status afterward. For tournament payment, captain player01 or player06 can use tournament #9. Challenge #5 has a priced team reservation payable by its challenging captain, player21. Paid confirmations require a genuine Stripe test webhook; see payment notes below.
4. **Open Games** — player67 or player78 can join game #1 (Irbid, day +1, 18:00) and then leave. Compare #8/#16/#24 (full), #25–#30 (past), and #31–#34 (cancelled). Owner01 can create another game on an available owned-pitch slot and manage participants/cancellation through existing controls.
5. **Teams** — captain player01 can inspect Yarmouk Falcons (#1) and player67's pending request. Accept or reject, then observe the requester's dashboard in another session. Test editing, logo upload, recruiting positions, membership removal, and captain transfer through normal controls. Player78 can create a new team while unaffiliated. Salt Knights (#8) tests a full squad. Join requests, rather than a separate invitation feature, are implemented.
6. **Challenges** — challenge #1 is pending from player01's team to player06's team; log in as player06 to accept/reject. #2 is Booked on free pitch #4 (day +4, 16:00), #3 is Agreed without a pitch, #4 is Rejected, #5 awaits payment, #6 is Withdrawn, and past proposals exercise expiration/history. Create a fresh challenge as a captain to explore field and format validation. The backend has no dedicated challenge score/completion action; ended Booked team reservations are retained without invented results.
7. **Tournament registration** — #3, Yarmouk Open Entry, starts day +14 with 2/8 teams. Captain player11 (Amman Rovers) can register/withdraw. #4, Jerash, has 3/4 teams and one free place; captain player26 (Jerash Rangers) has withdrawn history and can test re-entry. #7 (7v7, Aqaba) opens on day +7; captains player53/player60 have matching rosters. The tournament page enforces captain, format, roster, capacity, and timing rules.
8. **Tournament management** — owner04 manages #2, the in-progress Capital competition: three quarter-finals have results and one ended quarter-final awaits a result; one semi-final is scheduled today at 20:00, other advanced fixtures await scheduling. Enter the remaining result, inspect advancement, schedule within the event's window, and progress when the real clock permits. Owner06 manages #5, the full Ajloun draw with scheduled semi-finals. Owner05 manages #6, a 6v6 final on day +4. #1 has a completed bracket with penalties and Yarmouk Falcons as champion. #8 is cancelled.
9. **Admin, profiles, records, messages** — admin can review pending accounts and the fictional proof document, inspect feedback/bookings/fields/payment records, and manage supported account states. Players and owners can edit their own profiles and use existing authorized contacts. Player67 has an unread welcome message. Existing conversation/unread badges provide notification scenarios; there is no separate notification centre entity.
10. **KICKS AI** — try `بدي ملاعب بإربد سعر الساعة أقل من 20 دينار`, followed by a cheapest-result question. Try `Show me open games in Irbid tomorrow`, or explain that you have no team and want people to play with. Ask for availability at 18:00 on day +1 and compare against the actual pitch schedule. qwen3:8b, local Ollama, embeddings, KB, and read-only tools remain unchanged. Create a new conversation after switching accounts.

There are intentionally vacant rosters, free hours, game spots, and tournament places. Do not change computer time to force progression: past and future fixtures already cover lifecycle stages without bypassing rules.

## Sandbox payment notes

The launcher uses the project's existing Development-only Stripe test-listener tool and the existing securely configured test credentials. It forwards to **127.0.0.1:5621/payments/stripe/webhook**; keep it running. No credentials are written into this guide or the seed source. Readiness appears in `.local/demo-platform/host.json` and the sanitized listener log.

KICKS displays JOD. The current configured sandbox conversion is **1 JOD = 1.4 USD**. Use only Stripe's published test payment methods in [Stripe testing documentation](https://docs.stripe.com/testing); never use real card details. The normal successful test card is `4242 4242 4242 4242`, with a future expiry and any valid test CVC. No real money moves in test mode.

Seeded historical `Paid (demo)` ledger entries are explicitly `IsDemo=true`; they are not signed Stripe payments and do not substitute for testing a real sandbox checkout. Revenue based on modern confirmed payments can remain zero until you complete a test checkout. The smoke test verifies the paid hold, conversion, review page and unpaid cancellation; successful card payment/webhook confirmation remains a manual scenario.

## Reset, reseed, and launch

Run PowerShell from `C:\Users\USER\Desktop\KicksMvc`:

```powershell
# Preserve the current demo in a verified backup, restore its empty isolated baseline,
# seed fresh dates via existing services, verify, then launch the dedicated preview.
./tests/DemoData/Reset-Demo.ps1 -Start

# Restart just the demo preview and its existing Stripe test listener.
./tests/DemoData/Start-Demo.ps1

# Stop only the demo processes created by that launcher.
./tests/DemoData/Start-Demo.ps1 -Stop

# Verify the fresh baseline dataset; does not reset data.
dotnet run --project tests/DemoData -- --verify

# Idempotent seed: retains a complete existing fixture set, with no duplicates.
dotnet run --project tests/DemoData -- --seed

# Optional focused live read checks. -Actions adds disposable demo workflows;
# -Ai performs one real local-model request. Reset afterward for a pristine baseline.
./tests/DemoData/Smoke-Demo.ps1 -Actions -Ai
```

Requirements: installed .NET 10 SDK, existing SQL Server and `sqlcmd`, Windows SQL permissions already used by the app, local original photo assets, and the existing authenticated Stripe CLI for checkout callbacks. No new infrastructure is installed. Source logos and the fictional PDF live under `tests/DemoData/assets`; `Create-assets.ps1` can recreate them. Uploaded images/documents remain in the existing app storage; reset never deletes shared media or original files.

`--seed` refuses non-demo accounts and does not append to an existing dataset. Verification expects the baseline counts, so after making manual changes use Reset rather than expecting a modified database to match the fresh-fixture check. Initialization is internal to the original isolated-copy setup; normal reuse needs only the commands above.

## Recovery and safety evidence

Pre-task Git checkpoint: **`refs/checkpoints/demo-platform-before`**, commit **`706504ee33726c9e421b290fb61908785365446a`**. Existing work and the index were preserved.

SQL Server-owned backup directory: `C:\Program Files\Microsoft SQL Server\MSSQL17.MSSQLSERVER\MSSQL\Backup\`.

- `Kicks_before_demo_20261203.bak`: original Kicks, COPY_ONLY/CHECKSUM, verified.
- `Kicks_current_before_demo_20261203.bak`: previously running website DB, COPY_ONLY/CHECKSUM, verified.
- `Kicks_demo_empty_a17e2026.bak`: exact isolated empty baseline, verified; used by reset.
- `Kicks_demo_before_reset_*.bak`: automatic verified preservation of the demo before each reset.
- `Kicks_demo_ready_20261203.bak`: verified final populated demo snapshot.

Backup files are accessed by SQL Server; Windows Explorer access to its directory is not required. Scripts check the constant demo catalog and its own physical files before mutation; never point them at another catalog. No foreign keys/checks are disabled, no migrations are added, and no SQL authentication or authorization is bypassed.

The final validation report is in [VALIDATION.md](VALIDATION.md). The dataset was built using Identity and the existing field, team, game, challenge, tournament and booking services. Supported legacy booking/payment history and catalog metadata are explicitly identified fixtures, not forged gateway events.
