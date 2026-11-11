# Phase 8.1 browser evidence

These are actual Microsoft Edge captures of the MVC application against isolated SQL data. Images are ignored local evidence, not generated artwork or edited comparisons. The baseline matrix used `dba4dbb`; after captures use Phase 8.1. Both matrices use 1000px viewport height and the stated width. Independent fixture runs have different identifiers and account names; data differences are not presented as design changes.

## Representative before/after pairs

| Page | Width | Before | After |
|---|---:|---|---|
| Home | 1440 | [Baseline](C:/Users/USER/Desktop/KicksMvc/.local/phase8-1/before/home-1440.png) | [Final light](C:/Users/USER/Desktop/KicksMvc/.local/phase8-1/targeted/home-1440-light.png) |
| Home | 390 | [Baseline](C:/Users/USER/Desktop/KicksMvc/.local/phase8-1/before/home-390.png) | [Final light](C:/Users/USER/Desktop/KicksMvc/.local/phase8-1/targeted/home-390-light.png) |
| Field discovery | 390 | [Baseline](C:/Users/USER/Desktop/KicksMvc/.local/phase8-1/before/fields-390.png) | [After](C:/Users/USER/Desktop/KicksMvc/.local/phase8-1/after/fields-390.png) |
| Player overview | 1440 | [Baseline](C:/Users/USER/Desktop/KicksMvc/.local/phase8-1/before/player-overview-1440.png) | [After](C:/Users/USER/Desktop/KicksMvc/.local/phase8-1/targeted/player-overview-1440-light.png) |
| Owner overview | 1440 | [Baseline](C:/Users/USER/Desktop/KicksMvc/.local/phase8-1/before/owner-overview-1440.png) | [After](C:/Users/USER/Desktop/KicksMvc/.local/phase8-1/targeted/owner-overview-1440-light.png) |
| Administrator overview | 1440 | [Baseline](C:/Users/USER/Desktop/KicksMvc/.local/phase8-1/before/admin-overview-1440.png) | [After](C:/Users/USER/Desktop/KicksMvc/.local/phase8-1/targeted/admin-overview-1440-light.png) |
| Player booking table | 390 | [Baseline](C:/Users/USER/Desktop/KicksMvc/.local/phase8-1/before/player-bookings-390.png) | [After](C:/Users/USER/Desktop/KicksMvc/.local/phase8-1/after/player-bookings-390.png) |
| Tournament catalogue | 390 | [Baseline](C:/Users/USER/Desktop/KicksMvc/.local/phase8-1/before/tournaments-390.png) | [After](C:/Users/USER/Desktop/KicksMvc/.local/phase8-1/after/tournaments-390.png) |
| Field creation | 390 | [Audit baseline](C:/Users/USER/Desktop/KicksMvc/.local/phase8-1/before/audit-owner-field-form-390.png) | [Grouped form](C:/Users/USER/Desktop/KicksMvc/.local/phase8-1/targeted/field-form-390-light.png) |
| Team creation | 390 | [Audit baseline](C:/Users/USER/Desktop/KicksMvc/.local/phase8-1/before/audit-player-team-form-390.png) | [Grouped form](C:/Users/USER/Desktop/KicksMvc/.local/phase8-1/targeted/team-form-390-light.png) |
| Tournament creation | 320 | [Audit baseline](C:/Users/USER/Desktop/KicksMvc/.local/phase8-1/before/audit-owner-tournament-form-320.png) | [Grouped form](C:/Users/USER/Desktop/KicksMvc/.local/phase8-1/targeted/tournament-form-320-light.png) |

The supplemental audit-baseline form images were captured on November 11 before implementation using read-only role presentation contexts at the same `dba4dbb` UI revision. They are identified separately from the authenticated fixture matrix. They are not evidence of a login or submission.

## Focused final evidence

- [320px homepage viewport](C:/Users/USER/Desktop/KicksMvc/.local/phase8-1/finishing/home-viewport-320.png) and [390px viewport](C:/Users/USER/Desktop/KicksMvc/.local/phase8-1/finishing/home-viewport-390.png): readable, stacked native search controls.
- [First-use player overview](C:/Users/USER/Desktop/KicksMvc/.local/phase8-1/finishing/player-first-use-1440.png) and [390px dark first-use state](C:/Users/USER/Desktop/KicksMvc/.local/phase8-1/finishing/player-first-use-390-dark.png): actual zero-valued SQL fixtures, without empty status charts.
- [Player dark overview](C:/Users/USER/Desktop/KicksMvc/.local/phase8-1/targeted/player-overview-390-dark.png): theme-consistent recent reservation records.
- [Owner dark overview](C:/Users/USER/Desktop/KicksMvc/.local/phase8-1/targeted/owner-overview-1440-dark.png) and [administrator dark overview](C:/Users/USER/Desktop/KicksMvc/.local/phase8-1/targeted/admin-overview-1440-dark.png).
- [Dark field form](C:/Users/USER/Desktop/KicksMvc/.local/phase8-1/targeted/field-form-390-dark.png), [dark team form](C:/Users/USER/Desktop/KicksMvc/.local/phase8-1/targeted/team-form-390-dark.png), and [dark tournament form](C:/Users/USER/Desktop/KicksMvc/.local/phase8-1/targeted/tournament-form-320-dark.png).
- [Actual SQL squad on the homepage](C:/Users/USER/Desktop/KicksMvc/.local/phase8-1/finishing/player-home-sql-team.png): a team created through the grouped form, not a prototype browser record.
- [Player photo after scrolling](C:/Users/USER/Desktop/KicksMvc/.local/phase8-1/finishing/people-media-390.png) and [tournament photo after scrolling](C:/Users/USER/Desktop/KicksMvc/.local/phase8-1/finishing/tour-media-390.png). Full-page captures taken from the top may leave below-the-fold lazy images unloaded; these focused captures show the loaded media.
- [No-JavaScript fallback](C:/Users/USER/Desktop/KicksMvc/.local/phase8-1/targeted/home-no-javascript.png), [missing observer](C:/Users/USER/Desktop/KicksMvc/.local/phase8-1/targeted/home-no-observer.png), and [animation API failure](C:/Users/USER/Desktop/KicksMvc/.local/phase8-1/targeted/home-animation-error.png).
- [Stripe TEST review](C:/Users/USER/Desktop/KicksMvc/.local/phase8-1/edge-stripe/review-390.png): actual sandbox regression evidence; payment behavior is unchanged.

The matrix also checks 768px and 320px where a representative screenshot is not retained. Screenshots are visual evidence; keyboard, focus, payload, authorization, persistence and payment assertions are recorded in the accompanying private suite logs and JSON results.
