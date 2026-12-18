# Nearby discovery within 40 km

Near Me now requests a fresh browser location and searches within 40 km on Fields, Open Games, Tournaments and assistant cards. Catalogue results retain their own filters and permissions, use the associated public field's exact pin, and sort the complete matching set by distance before pagination. Fields without exact coordinates receive no invented distance.

Cards show a small location badge with localized distance text, including Arabic digits. English/Arabic controls, permission errors, loading and empty states are localized. The results note explains that distances are approximate straight-line distances, not driving distances. Chat uses the same radius and badge formatter. No device position is added to URLs or written to the database.

## Verification

- `--nearby`: **34 checks passed**, including real owner sign-in, field creation and pin editing through HTTP, 39.9 km inclusion/40.1 km exclusion, global pagination order, price filtering, native game/tournament field associations, chat results and CSRF.
- `node --test tests/nearby-40.test.cjs`: **10 tests passed**, covering all three catalogue adapters over multiple pages, Arabic/English text, permission failures, cancellation of stale location callbacks, network errors, badges and forwarding browser-provided Irbid coordinates unchanged.
- Existing regressions: assistant SQL-only passed; assistant safety **61** checks; data presentation **97** checks. Build succeeded with zero warnings/errors; edited JavaScript passes syntax checks.
- All automated data work used `Kicks_BookingTest_20261213_ff31beec`, never `Kicks` or the presentation database.
- Browser verification created **NearMe QA Arena** through the real owner editor, saved a map pin, and verified nearby discovery and nearest-first cards at 0 and 20.015 km, excluding a 40+ km fixture. English/Arabic labels and desktop/mobile rendering were inspected.

The initial browser verification deliberately emulated a user standing at the Amman test field. Its “Less than 100 m” badge described that test origin, not the owner's actual location in Irbid. The emulation and cached search were explicitly cleared and the test tab closed. A separate real HTTP regression starts from Irbid (32.55, 35.85), confirms the Amman fixture is over 60 km away and excludes it from 40 km results. No Amman fallback was added to the production location flow.

Temporary owner, fields, games and tournaments were removed through suite-owned cleanup after verification. The original playground was rebuilt/restarted for normal use. No new library or database migration is required. Changes are committed locally only.
