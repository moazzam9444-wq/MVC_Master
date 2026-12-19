# KICKS smoke test — 19 December 2026

A broad smoke/regression pass covered public pages, account roles, dashboards, fields, bookings, payments/refunds, teams, challenges, open games, knockout tournaments, messages, feedback, notifications, Near Me, World Football, the chatbot and the pitch planner.

## Fixed findings

1. **Nearby chat could ask for a city after location was already shared.** When the model fell back to local parsing, `AssistantDecisionPolicy` still treated an absent city as missing location. Browser coordinates now satisfy location prerequisites for field/game/tournament discovery, including a clarification that already identifies the category. Team discovery still requires a city because teams have no venue coordinates. Seven deterministic policy regressions cover the located/unlocated cases and the team exception. Running the new suite against the previous implementation reproduced the failure; the fixed suite passed. The previously failing HTTP Near Me suite passed **34/34** afterward, including real distances, global ordering and Irbid-versus-Amman exclusion.

2. **Adding pitch-plan equipment also invoked the dashboard editor.** The planner's generic `data-add` attribute collided with the dashboard's document-level add-record handler, which attempted `Object.entries(schemas.light)` and raised a TypeError. Planner palette actions now use `data-pp-add`. Browser verification restored a saved plan and added another light: the item/light counts increased, the draft saved, and no new dashboard error occurred.

3. **Pitch-planner save status retained its old language.** The planner stored a finished English/Arabic sentence rather than save state. It now stores a state code and renders the selected language whenever the plan updates/rebuilds. Verified Arabic → English → Arabic after an actual edit, preserving dimensions, selected equipment and the layout.

4. **Old regression harnesses blocked useful checks.** Six legacy Nearby JavaScript tests tried to slice the implementation at a removed comment and still expected 15 km/older copy. They now execute the whole module, expect 40 km/current localized statuses, and retain cross-page ranking, filters, clear, denial and repeated-page protection. The open-challenge suite now uses the existing shared payment-fixture allowlist (including the current test DB), and cleans notifications created by its own run.

## Isolation

- Mutating integration suites: `Kicks_BookingTest_20261213_ff31beec`.
- Seeded public/dashboard HTTP and browser checks: separate restored `Kicks_BookingTest_20261218_5ee10142`, served temporarily on **5633**. This copy was reseeded successfully afterward (**41** pre-commit checks); its temporary host/tab were closed.
- No automated workflow suite ran against original `Kicks` or presentation `Kicks_BookingTest_20261205_d50f2026`; presentation booking #89 was not changed.
- The dedicated old community DB rejected the suite because it lacks `notifications`. It was not migrated; the suite was rerun successfully on the already migrated current test DB after its obsolete single-database guard was updated.
- Original Kicks was started on **http://localhost:5630** with the final build, Stripe TEST listener ready, local CliQ simulation and JoPACC sandbox. A read-only readiness request returned **200**. No original scenario data was reset or consumed by these tests.

## Results

Final results below use successful post-fix runs where applicable. Notification tests intentionally execute several base suites again; counts describe executions, not unique test cases.

| Integration suite | Passed |
|---|---:|
| `--auth` | 84 |
| `--fields` | 52 |
| `--bookings` | 111 |
| `--teams` | 92 |
| `--tournaments` | 169 |
| `--phase5` | 109 |
| `--notifications` | 38 notification-specific, plus base auth/team/booking/activity/tournament/JoPACC checks |
| `--open-game-payments` | 20 |
| `--payment-selection-core` | 28 |
| `--jopacc` | 48 |
| `--owner-profile` | 37 |
| `--account-profile` | 42 |
| `--owner-earnings` | 22 |
| `--commission` | 30 |
| `--community-visibility` | 57 |
| `--nearby` | 34 |
| `--pitch-planner` | 31 |
| `--world-football` | 40 |
| `--assistant-safety` | 61 |
| `--assistant-sql-only` | 20 |
| `--assistant-audit` | 146 |
| `--dashboard-design` | 86 |
| `--data-presentation` | 97 |
| `--assistant-architecture-policy` | 42 |
| `--assistant-routing-final` | 18 scenarios |
| `--assistant-full-comparison` | 19/19 conversations with Qwen2.5 |
| `--phase8` | 56 |
| `--fair-use` | 51 |
| `--assistant-website` | 49 |
| `--community-regression` | 19 challenge + 20 paid-game checks |
| `--playground-scenario` | 33 HTTP assertions on disposable seeded copy |

Additional checks:

- **99/99** dependency-free JavaScript tests (`node --test tests/*.test.cjs`).
- Syntax checked **120** JavaScript files; **0 failures**.
- **311/311** public/role HTTP checks, including **184** distinct local scripts/styles/fonts/images and local CSS dependencies. The expected redirects/401/403/input-validation responses were checked separately from successful page loads.
- Release build: **0 warnings, 0 errors**. `git diff --check` passed.
- Browser: owner sign-in, initially empty AI planner, generation, saved-draft restore, equipment addition, language switching, mobile sidebar/notifications, light/dark, Esc/focus return, admin account/payment panels, actual unread notification + mark-all-read, live World Football fixtures and match details, Arabic chatbot discovery against the six sourced venues. A 390-pixel responsive viewport was requested; the actual embedded layout reported 341 CSS pixels with **no horizontal body overflow**. Temporary viewport override was reset.
- Seeded-cycle HTTP: final free game place → Full → leave; paid-game hold/selection link; pending p23 approval → 5/5 team; fourth cup registration → draw → both semi-final winners → final winner/champion.

The fair-use/payment suites exercised Stripe **TEST** success and refund; no real-money charge. JoPACC failure/confirmation tests use a fake provider. Live World Football loaded its provider results in-browser. Qwen guidance/pitch and 19 multi-turn conversation scenarios used the configured local model.

## Reproduction and limits

Set `KICKS_TEST_CONNECTION` explicitly to the current isolated test database before invoking any integration switch above. The seeded-cycle suite additionally refuses databases outside its dedicated December 18 preview pattern. Read [playground.md](playground.md) for normal site startup; do not run workflow tests against Kicks.

Local raw logs, before/after regression evidence and the HTTP/syntax reports are in `.local/smoke-20261218/` (the folder name was retained from the previous scenario work). This is a smoke/regression pass over the listed paths and scenarios, not a guarantee against every possible input, device, concurrency pattern or external-provider outage. Google consent/sign-in and real-money settlement were not exercised. Actual physical device GPS was not remeasured or overridden; location behavior used isolated reference coordinates and the existing boundary fixtures.

Changed product files: `Services/Assistant/AssistantDecisionPolicy.cs`, `wwwroot/js/pitch-planner.js`. Changed verification files: `tests/Auth.Integration/AssistantArchitectureTests.cs`, `tests/Auth.Integration/OpenChallengeTests.cs`, `tests/nearby-live-adapter.test.cjs`. No business rules, database migration or library was added. Changes are committed locally only, without pushing.
