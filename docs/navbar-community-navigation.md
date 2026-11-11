# Universal community navigation

Teams and Challenges appear once in the main navbar for Guest, Player, Owner and Admin, on desktop and in the mobile menu. The existing navigation styling and keyboard behavior are retained. Shared navbar imports have a new cache version.

| Visitor | Teams destination | Challenges destination |
|---|---|---|
| Player | Existing team directory | Existing challenge workspace |
| Guest | Public Teams introduction with a sign-in link | Public introduction with a sign-in link |
| Owner / Admin | Public Teams introduction | Public Challenges introduction |

`/Pages/Teams/explore.html` is a presentation-only GET action. The existing Challenges view renders an introduction for non-players. These pages describe the features without querying private team/challenge APIs. Guest sign-in return URLs are public, role-safe destinations. No existing authorization attribute, API, mutation, service, model or database rule changed. Owners/admins are offered existing Open Games navigation rather than a dead-end player-only action.

## Verification

- Release build: zero warnings/errors.
- 198 focused Microsoft Edge assertions passed: all four roles at 1440/768/390/320px, desktop/mobile visibility, unique links, destinations, active state, overflow, unchanged protected GET permissions, and no mutating browser requests or JavaScript errors.
- 45 mapped-page/internal-link assertions passed against the same read-only host. The prior count was 43; the public Teams page and its sign-in return URL add coverage. Existing regression expectations were updated accordingly.
- Browser testing used temporary role principals in the external SELECT-only inspection host, not real sign-ins. SQL non-SELECT commands and HTTP mutations were blocked, and the payment-expiry worker was disabled. No fixtures, submissions or database-writing suites ran.
- All 38 inspection-database tables retain their row counts/checksums. Original database table SHA-256 fingerprints, schema, relationships and identity counters are unchanged. All 4,925 non-Git historical frontend files, including the two pre-existing uncommitted files, match their checkpoint. Ephemeral Codex-managed Git refs from the older checkpoint are not treated as frontend files.

The focused browser test is `tests/navbar-readonly-browser.cjs`; it requires the dedicated loopback read-only preview host and refuses to run without its safety flags. Private screenshots/results are retained in `.local/navbar/`.
