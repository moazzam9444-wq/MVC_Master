# KICKS — your manual testing session

Website: **http://127.0.0.1:5621/**  
Login: **http://127.0.0.1:5621/Pages/Auth/login.html**  
Isolated SQL Server database: **`Kicks_BookingTest_20261204_b28f2026`**.

This session was prepared on **4 December 2026**, using Amman time (UTC+03:00). The original `Kicks` database and previous demo `Kicks_BookingTest_20261203_a17e2026` are preserved. The new catalog has the same schema: 39 tables, 81 enabled/trusted foreign keys and 94 enabled/trusted check constraints. No application business logic, permissions, schema or design was changed.

Only background fixture records were seeded. **No registration forms, logins, bookings, joins, payment checkouts, challenge decisions, tournament operations or automated end-to-end workflow tests were executed on your behalf.** Completed records below are explicitly seeded fictional history, not completed personal test cases.

## Existing demo accounts

All existing demo accounts use **`KicksDemo2026!`**.

| Use | Email | Starting position |
|---|---|---|
| Independent player | `player95@kicks-demo.test` | No team, bookings, game participation or membership requests |
| Second independent player | `player96@kicks-demo.test` | Same clean starting position |
| Additional independent players | `player89`–`player94` at `kicks-demo.test` | Available for you to manually join games or build a team |
| Captain — Yarmouk Falcons | `player01@kicks-demo.test` | Existing 5v5 squad, vacancies and one pending background join request |
| Captain — Irbid United | `player06@kicks-demo.test` | Existing opponent squad and pending background challenge #1 |
| Irbid field owner | `owner01@kicks-demo.test` | Yarmouk Arena and Al Husn Pitch; booking history |
| Empty owner dashboard | `owner11@kicks-demo.test` | No fields — you can add one yourself |
| Second empty owner | `owner12@kicks-demo.test` | No fields |
| Tournament organiser | `owner04@kicks-demo.test` | In-progress tournament #2 and editable remaining fixtures/results |
| Administrator | `admin@kicks-demo.test` | Account approval, records, feedback, payment review |

All **109 existing account credentials and fictional names** are in [accounts.csv](accounts.csv). [manifest.json](manifest.json) maps field IDs, team IDs and captain user IDs. No account called `your-new-player@kicks-demo.test` or `your-new-owner@kicks-demo.test` was created: you may use these unused addresses, or choose your own fictional addresses, when registering personally.

Use separate browser profiles/private windows for different roles, or log out before switching accounts. Use the exact `127.0.0.1` URL above for a fresh browser origin, separate from the previous localhost session and assistant conversation storage. You are not automatically signed in.

## Prepared background records

| Records | Quantity |
|---|---:|
| Active players / field owners / administrators | 96 / 12 / 1 |
| Football fields | 30: 29 public, 1 archived |
| Cities | Irbid, Amman, Zarqa, Ajloun, Jerash, Salt, Madaba, Aqaba, Mafraq, Karak |
| Teams / roster members / unaffiliated players | 18 / 86 / 10 |
| Open Games | 32: 29 upcoming and joinable, 3 historical |
| Game participation history | 159 |
| Challenges | 24: pending, agreed, cancelled, booked and expired/history |
| Tournaments / registrations / fixtures | 9 / 24 / 14 |
| Bookings | 76: 32 Confirmed, 26 Completed, 15 Cancelled, 3 Pending |
| Platform feedback / messages | 32 / 46 |
| Membership request history | 70, including 2 pending |
| Legacy demo payments / historical CliQ simulations | 43 / 5 |
| Verified Stripe captures / Stripe sessions / webhook events | 0 / 0 / 0 |

All 29 public fields have at least one available slot today at preparation time. Game places, team vacancies and tournament registration slots remain open. Players 89–96 have no pre-completed team, game or booking workflows; owner11/owner12 have no fields. The signup approval queue starts empty until you register your own accounts.

Venues, people, teams and competitions are fictional. Existing football photographs are illustrative; coordinates indicate city centres rather than real business addresses. Catalog ratings are legacy demo metadata, not fabricated player-review aggregates. Phones are left blank. Uploaded media exists in the normal app storage and team badges match the fictional squads.

## Suggested order — you perform every action

1. **Register your new player and owner.** Submit the forms yourself. Both registration types require administrator approval before login. Use admin in a separate browser to approve them. The owner form requires a document; a clearly marked fictional sample is available at `tests/ManualPrep/assets/DEMO-ownership.pdf` for this academic demo only.
2. **Add your field as your newly approved owner.** Upload a suitable image, set city/format/price/facilities and save. Existing sample photographs are under `wwwroot/assets/images/field1-home.webp` through `field4-home.webp`. Alternatively, owner11 starts with an empty dashboard. Approved owners' non-archived fields publish directly; there is no separate field-approval stage.
3. **Discover and book.** Search cities, price and 5v5/6v6/7v7. Irbid fields #1 (18 JOD/hour) and #4 (free) provide priced/free comparisons. Choose a genuinely available slot, reserve it and review the result yourself. Sessions are full-hour starts from 13:00, last 60/120 minutes and must end by 23:00 Amman time.
4. **Try both payment methods on separate new paid reservations.** Choose Stripe TEST for one and CliQ local simulation for another. Personally exercise success, failure/retry, cancellation and expiry. Paid holds last 30 minutes. Confirmed booking cancellation requires at least three hours before kick-off for players; owners retain their existing rules.
5. **Create and join Open Games.** Owners choose the required player level and a price per player (0 = free). Free games join immediately. Paid games hold a seat for 30 minutes and confirm it through Stripe TEST or CliQ local simulation. Start paid joining at least 30 minutes before kick-off. Leaving requires at least one hour remaining; verified test payments require manual financial review after cancellation. The seeded games remain free so you can create paid examples yourself.
6. **Create your new team, then add players manually.** Players 89–94 are free agents you may sign into yourself to request membership of your new team. Accept those requests as your new captain. Gather at least five players for a 5v5 tournament. Existing captain player01 also has an outstanding request from player87 if you want to inspect an existing request queue.
7. **Publish an open challenge.** Use your new captain to post without choosing an opponent. In a separate session, another captain applies with their team; the host reviews applications and chooses one. Selecting a pitch rechecks availability and price, and the host completes any required test payment. Existing targeted invitations remain supported, including challenge #1 from Yarmouk Falcons to Irbid United (player06 can respond).
8. **Register a team in a tournament.** #3 (Yarmouk) has 6 open places; #4 (Jerash) has 1; #8 (Capital) has 8 places with a 10 JOD demo entry fee. A captain, matching format and sufficient active roster members are required. #7 opens on day +3 for 7v7 teams. See [competitions.json](competitions.json) for dates and organisers.
9. **Manage fixtures and results.** Owner04 manages tournament #2: three past quarter-finals have background results; the fourth has ended and awaits your result. A semi-final is scheduled today at 20:00; remaining matches need scheduling/progression. Future results remain subject to the real clock. Tournament #1 has a completed historical bracket; #5 and #6 have future scheduled draws.
10. **Inspect the remaining journeys.** Edit profiles, inspect dashboards, unread messages and request badges; submit platform feedback and inspect it as admin. Open KICKS AI and ask your own Arabic/English questions, comparisons and searches against this database. No assistant prompts were run during preparation.

## Payment and AI configuration

- **Stripe:** existing test credentials only, `SandboxOnly=true`; JOD catalog prices use the existing fixed sandbox conversion **1 JOD = 1.4 USD**. The matching Stripe test listener forwards to `127.0.0.1:5621/payments/stripe/webhook`. No payment session or capture was created during this preparation. Use Stripe's published test card information from [the official testing guide](https://docs.stripe.com/testing), never real payment details.
- **CliQ:** explicitly labeled local simulation, enabled in Development. No JoPACC credential or bank connection is used. Simulated receipts remain separate from verified Stripe captures. Historical simulation rows are clearly marked; all new payment outcomes are left to you.
- **AI:** local Ollama is reachable, with `qwen3:8b` and `embeddinggemma:300m` installed. The running application's connection targets this manual-session database. Model, prompts, RAG and existing backend logic are unchanged; no inference or recommendation test was performed.

Current startup readiness is recorded locally in `.local/manual-prep/host.json`, `stripe-status.json` and `ollama-status.json`. Secrets are not included in these files or this guide.

## Known implementation limits

- Separate team invitations are not implemented: the backend supports join requests and captain approval. This is a feature limit, not a seed problem.
- Admin approves user/owner accounts, not individual field listings.
- Reviews are platform feedback; there is no field-review entity. Notifications are existing unread messages/request badges rather than a separate notification-centre feature.
- Open Games are owner-created, with free joining or test payments per player. The price is fixed after publication. Owner cancellation and unpaid expiry release pending seats; CliQ simulations stay separate from verified Stripe records.
- There is no dedicated challenge score/completion endpoint. Existing supported challenge and booking states are preserved.

These features were not invented or fixed during preparation. Report any issues you encounter individually.

## Restart or reset when you choose

From `C:\Users\USER\Desktop\KicksMvc`:

```powershell
# Restart the manual-session host/listener without changing your data.
./tests/ManualPrep/Start-Manual.ps1

# Stop only this manual-session host/listener; preserve all records.
./tests/ManualPrep/Start-Manual.ps1 -Stop

# Reset ONLY the manual database, then seed fresh background dates and restart.
# Your current manual-session database is backed up and verified before reset.
./tests/ManualPrep/Reset-Manual.ps1 -Start
```

Do not use the older `tests/DemoData/Reset-Demo.ps1` for this session; that script targets the previous database. Reset is optional and discards your manual actions from the active demo after preserving a backup. No reset is scheduled or automatic. SQL Server backup files are accessed through SQL Server; Explorer access to its protected folder is unnecessary.

Checkpoint: `refs/checkpoints/manual-session-before` → `8128058f5f18efea0758868946ecd45f53222cc4`. Verified backups in `C:\Program Files\Microsoft SQL Server\MSSQL17.MSSQLSERVER\MSSQL\Backup\`:

- `Kicks_original_before_manual_20261204.bak` — original database.
- `Kicks_before_manual_session_20261204.bak` — previous demo, including prior project test records.
- `Kicks_manual_empty_b28f2026.bak` — identical-schema, empty manual baseline.
- `Kicks_manual_before_reset_*.bak` — automatic backup before an explicit manual reset.

Preparation checks were limited to fixture/database integrity, media existence, application startup, a read-only Stripe mode check and Ollama's installed-model list. No manual workflows were tested. Full counts are in [summary.json](summary.json).
