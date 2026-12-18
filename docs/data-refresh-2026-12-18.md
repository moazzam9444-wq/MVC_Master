# Jordan venues and manual-cycle data refresh — 18 December 2026

The user explicitly authorized replacement of **all** existing accounts and activity in the original `Kicks` database, conditional on a verified backup first. The user selected genuine Jordanian venue names and documented locations, and later allowed illustrative pitch photos where real photos were not sufficiently clear.

## Backup and application

- The original host was stopped before backup and remained stopped until replacement completed.
- SQL `COPY_ONLY, CHECKSUM` backup: `Kicks_before_refresh_20261218_210641_cde1ba.bak` in SQL Server's backup directory. `RESTORE VERIFYONLY WITH CHECKSUM` passed before staging and again immediately before replacement.
- Uploaded photos, team logos, ownership documents and keys were archived in `.local/backups/kicks-refresh-20261218_210641_cde1ba/uploads-and-keys.zip`. ZIP integrity passed for all **702** entries. The private manifest in that directory records the full paths and before counts.
- Restored the backup to dedicated disposable **`Kicks_BookingTest_20261218_5ee10142`**, with separate MDF/LDF files, for automated verification. No automated suite ran against Kicks or the presentation database.
- Replaced activity in one SQL transaction, running scenario validation **before commit**. Preserved schema/migrations, roles, amenities and settings. Old uploads were retained because another database can share files.
- Original before → after: accounts **34 → 34** (all old accounts replaced), fields **7 → 6**, teams **6 → 5**, open games **3 → 4**, tournaments **3 → 3**, bookings **19 → 28**. Old payment ledgers, Stripe events, messages, notifications and feedback were removed along with the old user/domain rows. Final read-only query confirmed **zero non-scenario accounts**.
- Restarted http://localhost:5630 on Kicks. Build: **0 warnings, 0 errors**. Stripe TEST and sandbox listener ready; CliQ simulation and JoPACC sandbox remain enabled. No real payment was made.

## Data and source accuracy

Six venues: Marar Football Pitches, North Amman Sports and 6 Yard in Amman; Al Midan, Al Kofahi and Al Wataniya in Irbid. Names, individually published venue pins, photo URLs, dimensions and hashes are recorded in `tests/Playground/assets/venues/sources.json`. Irbid coordinates use the business JSON-LD geo, **not** the directory's generic footer map. These are sourced directory pins, not a survey or independent ground-truth certification.

There are **12 gallery images** with distinct covers per venue. Marar and North Amman use their listing photos as covers (960 pixels wide). The other four use existing KICKS illustrative covers (1600/1672/1600/1920 pixels wide) and an additional genuine listing photo. Each applicable field description explicitly identifies its cover as illustrative. No small image was upscaled or passed off as a genuine venue photo. Source attribution does not establish reuse rights; verify directory-photo permission before public deployment.

Accounts, ownership assignments, teams, schedules, prices, ratings (left at zero rather than fabricated reviews), booking/payment history and results are controlled scenario data. They do not establish actual venue participation or official offers. Existing legacy demo receipts and local CliQ simulation records represent scenario history only. No fabricated Stripe payment intent or settled bank payment was introduced.

- **34 accounts:** admin, two active owners, one pending owner, 30 named players; password `Kicks123`.
- **5 teams:** four full 5/5 rosters plus Salt Rovers 4/5, captain **رائد الزعبي / p21**, with **نور الرواشدة / p23** waiting for the final forward place.
- **4 games:** two with one space, two with two spaces; one charges 3 JOD. p24/p25 are free to join all four.
- **2 challenges:** an open Irbid Lions challenge; Zarqa Stars has a pending Jerash Eagles application.
- **3 cups:** كأس عمّان open at 3/4 before the draw (p1 registers); كأس إربد with pending semi-final results and draft final; كأس الشمال complete, including a penalty-decided final.
- **28 bookings:** 24 completed history entries across preceding weeks, 4 future bookings. Reservations were checked for game/tournament conflicts.
- Automatic sample notices use notifications; the two remaining chat messages form an actual captain-to-captain conversation.

## Verification

All mutating checks below used the dedicated restored preview copy:

| Check | Passed |
|---|---:|
| Pre-commit scenario validation | 41 |
| Prepared-scenario HTTP cycle (`--playground-scenario`) | 33 |
| Existing `--teams` | 92 |
| Existing `--bookings` | 111 |
| Existing `--tournaments` | 169 |
| Existing `--phase5` | 109 |
| **Total** | **555** |

The prepared-scenario HTTP suite signs in using the published accounts, loads every gallery image, fills and leaves the final free game place, creates a paid-game hold/selection link, accepts p23's request, registers the fourth tournament team, generates the draw, advances both semi-final winners and the final winner without scheduling, and verifies a champion. These actions consumed only the preview copy, which was reseeded afterward. It refuses any database outside the dedicated December 18 preview naming pattern.

Scoped `--reset` was also run successfully on the preview copy, with all 41 scenario checks passing. Full replacement requires explicit `--replace-all` and, for Kicks, a recent verified backup manifest. SQL Server verifies its own protected backup file; application filesystem read permission on the backup folder is not required.

After original application, read-only checks confirmed all six public fields, all 12 gallery images served, six distinct exact-source pins and correct near-Irbid grouping: the reference Irbid point includes the three Irbid venues inside 40 km and excludes all Amman venues. This reference calculation did not override browser geolocation. Browser inspection confirmed the refreshed Arabic venue cards and distinct images. No live scenario activity was consumed. The presentation database and booking #89 were not modified.

Account names, captains and the complete manual flow are in [playground.md](playground.md). Source assets, seed changes and verification are committed locally only; no push.
