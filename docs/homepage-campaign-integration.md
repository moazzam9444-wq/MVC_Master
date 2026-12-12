# Approved homepage integration — 2026-12-10

The existing `/` and `/index.html` routes render the approved campaign directly through `Views/Home/Index.cshtml` and `Views/Home/Campaign/` Razor partials. The original controller and all business services are unchanged.

## Files and integration boundary

- `Views/Home/Index.cshtml`: page metadata, versioned canonical assets, existing Identity state and assistant scripts.
- `Views/Home/Campaign/`: approved sections, footer, and a navbar presentation variant using the existing `_PublicLinks` source.
- `wwwroot/assets/home-campaign/`: approved scoped CSS/JS, local Three.js + license, fonts, poster and video. `integration.css/js` adapt mobile navigation and the existing account component without loading legacy homepage styling or generic button rules.
- `tests/Auth.Integration/HomeCampaignTests.cs`, plus its test-runner switch: 72 direct-route, asset, link, guest/authenticated role and video range checks.

The approved prototype, Version A, and Football World Version B remain at their original preview paths. Their files were checked against the pre-integration checkpoint and have no content changes. The pre-existing `_PublicLinks.cshtml` edit was preserved.

## Verified results

Release application and integration-test builds succeeded with zero warnings/errors. The actual homepage was restarted on `http://localhost:5621` using the existing presentation-session startup script and existing manual-testing database. The Stripe TEST listener and CliQ local simulation configuration were retained.

861 assertions passed on the separate guarded `Kicks_BookingTest_20261204_c39f2026` database:

| Suite | Passed |
| --- | ---: |
| Homepage campaign | 72 |
| Authentication | 84 |
| Fields | 52 |
| Bookings | 111 |
| Teams | 92 |
| Open games / activities | 109 |
| Tournaments | 153 |
| Workspace / messages / security | 56 |
| Community visibility | 68 |
| Payment selection, open challenges and paid open games | 64 |

No external Stripe transactions were executed. Fixtures were confined to the disposable test database. The first legacy-database test attempt exposed an outdated payment schema and fixture assumptions; the complete set above then passed on the dedicated current-schema regression database, without business logic or schema changes.

Live HTTP checks found no missing files among 37 static dependencies. All homepage destination pages returned successfully. The five public listing endpoints returned SQL-backed records. Normalized section markup and the copied approved styles/animation modules were compared with the prototype. The only scene-script adaptations are the canonical video path and removal of the preview's redundant homepage identity fetch.

Manual-session table row counts were unchanged before/after verification. Logs and detailed results are in `.local/home-integration/`.

## Performance and accessibility

The approved video is preserved at 13,509,900 bytes, with HTTP byte-range support verified (206/1024 bytes). The poster is 1,703,096 bytes. GSAP is reused locally. Three.js loads dynamically near the world section; the approved adaptive pixel ratio, finite interaction rendering, idle/offscreen suspension, resource disposal and 2D fallback are retained. All homepage selectors are scoped to `.p01`; integration chrome selectors are further scoped to `.campaign-navigation`. No global application CSS was changed.

## Explicit limitations

Browser automation returned `Local browser access is unavailable for this chat`. No new browser screenshots, visual comparison, console/network runtime audit, FPS measurements, mobile/RTL visual verification, keyboard UI execution, reduced-motion UI execution, or WebGL-loss simulation are claimed. The homepage-specific automated checks verify server output and HTTP behavior; existing functional suites verify backend workflows. A final browser review remains necessary. Long AI/model evaluations and external Stripe test-API transactions were not rerun for this frontend integration.

## Checkpoints and rollback

Pre-integration checkpoint: `refs/checkpoints/home-integration-before` (`7772b08`). Final checkpoint: `refs/checkpoints/home-integration-final`.

To restore the original homepage without touching unrelated changes or the database, run from the project root:

```powershell
git restore --source refs/checkpoints/home-integration-before -- Views/Home/Index.cshtml
powershell -NoProfile -ExecutionPolicy Bypass -File tests/PresentationPrep/Start-Presentation.ps1
```

The added campaign partials/assets may remain inactive as a backup. No GitHub push or remote deployment was performed.
