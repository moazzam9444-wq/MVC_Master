# Phase 8.2 exact verification results

Final executed results: **2,353 passed, 0 failed, 0 skipped**, across separately completed and resumed suites. Debug and Release builds: **0 warnings, 0 errors**.

| Suite | Passed | Failed | Skipped |
| --- | ---: | ---: | ---: |
| sql-auth | 84 | 0 | 0 |
| sql-fields | 52 | 0 | 0 |
| sql-bookings | 111 | 0 | 0 |
| sql-teams | 91 | 0 | 0 |
| sql-phase5 | 109 | 0 | 0 |
| sql-tournaments | 153 | 0 | 0 |
| sql-stripe | 77 | 0 | 0 |
| sql-phase8 | 56 | 0 | 0 |
| isolation | 20 | 0 | 0 |
| edge-auth-final | 58 | 0 | 0 |
| edge-field | 33 | 0 | 0 |
| edge-booking | 46 | 0 | 0 |
| edge-teams | 30 | 0 | 0 |
| edge-activities | 47 | 0 | 0 |
| edge-tournaments | 45 | 0 | 0 |
| edge-phase8 | 229 | 0 | 0 |
| edge-routes | 45 | 0 | 0 |
| edge-phase8-1 | 278 | 0 | 0 |
| edge-phase8-1-final | 23 | 0 | 0 |
| edge-phase8-2 | 659 | 0 | 0 |
| edge-phase8-2-payments | 44 | 0 | 0 |
| edge-stripe | 39 | 0 | 0 |
| edge-phase8-2-fallback | 24 | 0 | 0 |

Existing coverage totals **1,626**: the previously reported1,624 plus two route checks introduced by the completed all-role navigation refinement (45 mapped routes rather than43). Phase8.2 adds727 checks:659 design journeys,44 payment/recovery checks and24 final disabled-JavaScript checks. Original test files remain unchanged.

Separate baseline evidence, excluded from the final total:211 initial assertions and637 expanded comparison assertions.

The initial full run passed SQL/isolation and browser suites through tournaments, then failed the Stripe delayed-webhook assertion. A listener preflight subsequently failed transiently; read-only API/CLI probes recovered. The fresh dedicated-listener rerun passed all39 Stripe browser assertions, including the originally failing delayed-webhook scenario. The resumed UI run passed all remaining original and new suites. Failed attempts are retained and are not counted as passes.

Evidence: `.local/phase8-2/full-regression-attempt1.log`, `resumed-regression-ui.log`, `stripe-rerun.log`, `fallback-final.log`, `final-counts.json`, `source-audit.json` and `preservation-final.json`. Some unchanged legacy suites also write their normal evidence directories; prior Phase8.1/Stripe evidence was copied before rerunning.

Source audit:39 Razor views,246 controls, existing form contracts and antiforgery preserved;61 application scripts unchanged and63 syntax checks passed. Database/source preservation checks passed after the final Stripe rerun. Screenshot review verified the four card/control/table corrections and approved the final fallback correction.

Reproduction after creating a fresh verified backup/restoration: build the solution in Debug and Release, then run `pwsh -NoProfile -File scripts/test-phase8-2.ps1 -Group All`, `node scripts/phase8-2-source-audit.cjs`, and `pwsh -NoProfile -File scripts/phase8-2-preservation-check.ps1`. The guards refuse production database mutation. The runner supports resuming with `-FromSuite`; `-ToSuite stripe` bounds the dedicated Stripe rerun.
