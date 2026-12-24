# KICKS — handoff from Claude to Codex

Everything Claude changed in this round of work, how the databases are set up, and what is left.
Repository: `C:\Users\USER\Desktop\KicksMvc` (ASP.NET Core MVC, net10.0, SQL Server on `localhost`, Windows auth).

## 1. Git state

- Work branch: **`Mohammad-Redesign`** (local). Pushed to GitHub branch **`Mohammad-Update1`** (`moazzam9444-wq/MVC_Master`).
- Both are at **`051843c`** and identical. Nothing is uncommitted except `wwwroot/prototypes/` (throwaway design prototypes, never committed on purpose).
- Rule the owner follows: commit locally; push only when the owner asks, fast-forward only, never force.
- Commit messages end with a `Co-Authored-By:` line.

## 2. Databases (SQL Server `localhost`)

| Database | What it is | Used by |
|---|---|---|
| **`Kicks`** | The original database. Now holds the **playground** test data (section 3) plus the owner's own 5 accounts | `.\tests\Playground\Start-Playground.ps1` → http://localhost:5630, and a normal `dotnet run` (`appsettings.Development.json`) |
| `Kicks_BookingTest_20261205_d50f2026` | Presentation/demo database (~160 accounts, password `KicksDemo2026!`, domain `@kicks-demo.test`) | `.\tests\PresentationPrep\Start-Presentation.ps1` → http://localhost:5621 |
| `Kicks_BookingTest_20261213_ff31beec` | Test database | Integration tests (most suites) |
| `Kicks_BookingTest_20261204_c39f2026` | Test database | Payment tests (`--jopacc`, `--payment-selection-core`, `--community-regression`, `--open-game-payments`) |
| `Kicks_BookingTest_20261204_b28f2026` | Older test copy | Not used in this round |

- Backup of `Kicks` taken before the playground was added:
  `C:\Program Files\Microsoft SQL Server\MSSQL17.MSSQLSERVER\MSSQL\Backup\Kicks_before_playground_20261215_181832.bak`
- Migration **`20261215141455_AddJopaccPayments`** (table `jopacc_payments`, check-first SQL) is applied to `Kicks`, the demo database and both test databases.
- Uploaded files (field photos, avatars, team logos, ownership PDFs) live in `App_Data/field-images`, `App_Data/team-logos`, `App_Data/ownership`.
- Do not touch demo booking **#89** (kept for the presentation's cancel/refund step).

## 3. Playground — the database for trying the whole cycle by hand

```powershell
.\tests\Playground\Start-Playground.ps1          # run the site on Kicks at http://localhost:5630
.\tests\Playground\Start-Playground.ps1 -Stop    # stop it
dotnet run --project tests/Playground -- --reset  # delete and recreate the playground data with fresh dates
```

`--reset` deletes only accounts ending in `@kicks.test` and everything that belongs to them (in foreign-key order, one transaction), then seeds again. Other accounts in `Kicks` are never touched. Full guide: `docs/playground.md`. Seeder: `tests/Playground/Program.cs`.

**Accounts — password for all: `Kicks123`**

| Email | Who |
|---|---|
| `admin@kicks.test` | Admin |
| `owner1@kicks.test` | Owner, Amman: Elite Arena 5v5 (20 JOD), Sunrise Pitch 6v6 (25), Olympic Ground 7v7 (35) |
| `owner3@kicks.test` | Owner, Irbid: Spring Field 5v5 (18), Valley Pitch 5v5 (22), Stars Arena 6v6 (28) |
| `owner2@kicks.test` | Owner account pending admin approval (has an ownership PDF) |
| `p1`…`p25@kicks.test` | Players |

**Data**
- 6 fields, each with its own 2 photos (12 different photos).
- Teams (5v5): Amman Falcons (p1 + p2–p5), Irbid Lions (p6 + p7–p10), Zarqa Stars (p11 + p12–p15), Jerash Eagles (p16 + p17–p20), Salt Rookies half team (p21 + p22; p23 has a pending join request). p24, p25 have no team.
- Tournaments: *كأس النخبة — التسجيل مفتوح* (owner1, 3/4 registered, p1 can register the 4th, then owner1 draws); *دوري الربيع — جارية* (owner3, semi-finals yesterday, results not entered, final in Draft); *كأس الوادي — مخلّصة* (finished, Amman Falcons champions).
- Challenges: open challenge from Irbid Lions; challenge from Zarqa Stars with a pending request from Jerash Eagles.
- Open games: one with one place left, one empty, one paid (3 JOD, paid via the CliQ simulation).
- Bookings: 12 past Completed bookings with legacy demo payments (10% commission), 4 upcoming Confirmed bookings.
- Settings row (commission 10%) is added only if missing.

## 4. What changed (commits, oldest first)

**Payments and bookings**
- `b7a57e1` Refund notice to the payer; test for a late Stripe event after a refund.
- `3667697` Payment pages in Arabic; amounts shown in JOD.
- `261711d` Bookings become **Completed automatically** once their session ends (owner no longer confirms by hand).
- `27ce12d` … `5443959` Arabic for tournaments/challenges pages and details, dashboards' leftover English, assistant place names, payment ticket; admin "collected" total in JOD.
- `6649823` Readable selected tab on the admin payments page in dark mode.

**JoPACC CliQ sandbox (new payment option)** — `502ccb0`, `130ec62`, `4df0e47`
- Third option next to Stripe and the local CliQ simulation, for **every** paid feature: field booking, challenge booking, open game place, tournament entry.
- Files: `Services/Payments/JopaccSettings.cs`, `JopaccClient.cs`, `JopaccPaymentService.cs`, `Controllers/JopaccController.cs`, `Views/Payments/Jopacc.cshtml`, `wwwroot/js/jopacc-payment.js`, `wwwroot/css/jopacc-payment.css`, `Models/Entities/JopaccPayment.cs`, mapping in `Data/GatewayPaymentMapping.cs`; hooks in `PaymentSelectionService`, `StripePaymentService` (checkout guard, refund, history), `CliqDemoPaymentService`, `PaymentExpiryWorker`, `PaymentsController`, `wwwroot/js/payment-selection.js`.
- Rules: amount always from the SQL hold (`GatewayPayment.AmountJod`); one JoPACC row per hold, never mixed with Stripe/CliQ; initiation alone is **not** payment — the reservation is confirmed only after the confirmation call succeeds **and** a status read-back matches messageId, instructionId, endToEnd, amount and JOD; failures keep the hold for a retry; late payments are kept and flagged `FinancialReview`.
- Enabled only when `JoPacc:Enabled=true` in Development with a https sandbox URL (`appsettings.json` has `Enabled: false`; both start scripts set `JoPacc__Enabled=true`). No credentials are needed or stored.
- Confirmed JoPACC payments count in commission and owner earnings like Stripe (`BookingCommission.EligiblePayments(db, jopacc)`); the CliQ simulation never counts.
- Admin history shows "CliQ · JoPACC" instead of a USD amount; the refund dialog says the refund is recorded only.
- Limits: the sandbox is a permissive mock (no auth, accepts any amount/IDs, "Accepted" before and after confirmation), so all checks are done in KICKS and real settlement is not proven; "Approve and pay" stands in for the bank-app approval; refunds are recorded only (`jopacc-sandbox`).

**Login and register**
- `7c39566`, `b902dee`, `0d68029`, `95d914e`, `a9abced` Several redesigns; the final one is the polished brand slashes (`wwwroot/css/kicks-auth-slash.css`, `wwwroot/js/kicks-auth-slash.js`).
- `051843c` After login, a saved page that is **another role's dashboard** is ignored and the user goes to their own home (fixes admin landing on "Access denied"). `AccountAccess.AfterSignIn`.

**Design**
- `c108f66` Quieter assistant greeting, Arabic area names and digits on the home page.
- `52ddb6b` **Alexandria** for Arabic headlines site-wide (Arabic body stays IBM Plex Sans Arabic; English stays Barlow Condensed + Manrope); Tajawal removed from auth pages.
- `8df2250` New "featured fields" section on the home page (floodlit lineup).
- `8666a46`, `a99f0b8` About page redesigned: one floodlit pitch photo + SVG scenes, clock from 17:04 to 20:00.

**Maintenance**
- `60c0e54` Microsoft packages 10.0.14 → **10.0.16** (security advisory). The machine's ASP.NET Core runtime is still 10.0.14 — install 10.0.16.
- `e36d7ae` phase5 test cleanup deletes the test users' messages first.
- `74c0ccf`, `85a2511`, `4576fe0` Code layout only (one statement per line, comments, sections). Logic verified identical by comparing whitespace-stripped code. AI assistant, Stripe, login, `Program.cs`, migrations, JS and views were deliberately not reformatted.
- `00be6b9` Arabic for leftovers in team, open game, challenge and tournament pages.
- `7249d33` Playground (section 3).

## 5. Tests

Run with `dotnet run --project tests/Auth.Integration -- --<suite>` and `KICKS_TEST_CONNECTION` pointing at a **test** database (never `Kicks` or the demo database).

Last results, all passing: auth 84, bookings 111, teams 92, tournaments 153, phase5 109, phase8 56, owner-earnings 22, fair-use 51, commission 30, account-profile 42, data-presentation 97, dashboard-design 86, home-campaign 82, owner-profile 38, community-visibility 57 (on ff31beec); payment-selection-core 28, community-regression 39, open-game-payments 20, jopacc 48 (on c39f2026); full Stripe suite 77.
AI assistant tests were not run (they need the local model).

## 6. Things to know

- Restart a site after code changes: `Start-Presentation.ps1 -Stop; Start-Presentation.ps1` (or the Playground script).
- No Python on this machine; files use CRLF line endings.
- Stripe is TEST mode only (card 4242 4242 4242 4242). Secrets live in user-secrets, never in the repo.
- The owner edits design in parallel; commit only your own changes.

## 7. Open items

- Install the ASP.NET Core **10.0.16 runtime** on the machine.
- Before enabling JoPACC on any other database, back it up and apply the `AddJopaccPayments` migration.
- On desktop width the JoPACC option sits alone on a second row of the payment chooser (layout not reviewed).
- Not tried by hand on the playground yet: the draw, entering tournament results, and a full payment + cancel + refund.
- Content-Security-Policy does not restrict script sources (needs inline scripts moved out first).
