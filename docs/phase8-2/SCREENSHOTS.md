# Phase 8.2 screenshot index

All captures are actual Microsoft Edge. Before captures use the exact `2eb46f0` baseline checkout. Files are private, ignored artifacts under `.local/phase8-2/`; compare matching names in `before-premium` and `after-premium`. Baseline: 164 captures. Redesign: 168 captures, plus payment/recovery captures.

| Surface | Representative filename in both comparison directories |
| --- | --- |
| Home desktop | `home-viewport-1440-light.png` |
| Home tablet | `home-viewport-768-light.png` |
| Home mobile / small mobile | `home-viewport-390-light.png`, `home-viewport-320-dark.png` |
| Populated homepage | `home-populated-1440-light.png`, `home-populated-390-dark.png` |
| Fields | `fields-populated-1440-light.png`, `fields-populated-390-dark.png` |
| Field details | `field-details-1440-light.png`, `field-details-390-dark.png` |
| Open Games | `games-populated-1440-light.png`, `games-populated-390-dark.png` |
| Teams | `teams-player-1440-light.png`, `teams-player-390-dark.png` |
| Challenges | `challenges-player-1440-light.png`, `challenges-player-390-dark.png` |
| Tournaments | `tournaments-populated-1440-dark.png`, `tournament-details-390-light.png` |
| Player | `player-overview-1440-light.png`, `player-overview-390-dark.png` |
| Owner | `owner-overview-1440-dark.png`, `owner-overview-390-light.png` |
| Administrator | `admin-overview-1440-light.png`, `admin-overview-390-dark.png` |
| Field dialog | `owner-field-dialog-1440-light.png`, `owner-field-dialog-390-dark.png` |
| Authentication | `login-1440-light.png`, `register-390-dark.png` |

The result JSON in each directory inventories every capture. Final-only captures include `guest-mobile-menu-390-light.png` and the three `fallback-*-320.png` images. Payment captures in `payment-visual/` include `reservation-dialog-{1440,390}-{light,dark}.png`, `payment-review-{1440,390}-{light,dark}.png`, and narrow dark recovery pages. Existing Stripe regression screenshots remain in `.local/stripe-phase/browser/`; prior evidence was copied before rerunning.

These populated records belong to isolated SQL fixtures. They are not additions to the original Kicks database.
