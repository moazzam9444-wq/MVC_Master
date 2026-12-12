# Rattiva-inspired KICKS chrome integration

Preview: http://localhost:5621/index.html
Before checkpoint: refs/checkpoints/rattiva-before (0c4b4a3284842f7b700c31fd148aa030464c7d32). Final snapshot: refs/checkpoints/rattiva-final. No remote push.

## Implementation
- One shared public Razor header: connected floating brand, grouped links/account/language/theme controls, responsive menu and scroll state. Guest four-link and full authenticated navigation retained. Homepage delegates to this header. Dashboard information architecture unchanged.
- Existing KicksTheme controller now reveals the actual new-theme View Transition snapshot from the clicked toggle center to the farthest viewport corner: 700ms ease-in-out. Disables crossfade; revision guards, cancellation, reduced-motion and unsupported-browser fallback included. Existing persistence retained. Home, auth, public and dashboard controls use the same controller.
- Shared footer delegates to the approved campaign footer: final CTA and large KICKS signature retained. Existing navigation, location, contact, attribution and social destinations retained; reference-derived seeded SVG paper tear and keyboard-accessible replay pin added. Offscreen/pagehide/reduced-motion cleanup. No map dependency or invented field locations.
- Existing centralized palette retained. New chrome surfaces use semantic tokens; navbar/footer styling is scoped, with no dashboard card/table/accordion changes. No Angular or new dependencies.

## Validation
- Build: 0 errors, 0 warnings. Existing 10 application suites: 867 checks passed against isolated Kicks_BookingTest_20261204_c39f2026. Final homepage suite repeated: 78 passed.
- Node: 19 tests passed (theme persistence, avatar fallback, circular reveal geometry/timing, both directions, interrupted/rapid toggle, reduced-motion and unsupported/capture-error fallbacks).
- Live asset graph: 44 linked assets/imports checked, no failed resources; five read-only data endpoints returned 200.
- Browser: guest four-link menu, English/Arabic RTL, measured 480px mobile and 1536/1848px desktop layouts, light/dark contrast, mobile open/close, admin sign-in/dashboard theme control, full authenticated navbar/account dropdown, circular-transition lifecycle cleanup, field-search draft retention, footer replay via click and Enter; no console errors in reviewed pages. Corrected legacy hero link-color and absolute-position mobile-menu conflicts found during review.
- Manual testing database preserved: Kicks_BookingTest_20261205_d50f2026; no seeding, schema changes or payment/workflow transactions. Startup uses Stripe test mode and CliQ local simulation.

## Limits
- Recording viewed at available endpoints; no frame-accurate timing comparison claimed. Timing and geometry verified from supplied source and tests.
- OS-level reduced motion and unsupported browser paths validated in unit tests, not separate physical browsers. Only admin authenticated UI was exercised in browser; player/owner role navigation covered by application regressions. Not an exhaustive browser/device matrix or GPU performance profile.
- Existing dashboard home-link interception observed in browser; direct homepage URL works. Unrelated dashboard behavior left unchanged.
- No embedded map added; existing location link retained.

Changed-file inventory: rattiva-files.txt (relative to before checkpoint).
