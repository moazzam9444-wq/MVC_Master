# Dashboard sidebar/header reference correction

Preview: http://localhost:5621/Pages/Dashboard/admin.html (existing role sign-in required).
Before: refs/checkpoints/dashboard-chrome-before / 9fd97f56a3e87433579f6159731e6b22a5468c2e. Final: refs/checkpoints/dashboard-chrome-final. No push/deploy.

## Targeted corrections
- Original Rattiva dashboard-layout/sidebar source supplies 76/250px desktop widths, 10px/8px outer padding, 24px navigation container radius, 20px bottom control radius, 42–64px flexible navigation rows with 4px gaps and 24px icons. Width/content grid/label opacity transitions share 240ms cubic-bezier(.2,.65,.3,1). Mobile breakpoint matches source 960px.
- Removed desktop header collapse button. Existing state is now owned by the always-accessible bottom sidebar control. A separate mobile-only menu opener is necessary when the drawer is hidden. Existing persisted preference retained; source hover/focus preview retained, with manual-collapse suppression until pointer/focus leaves so a click can visibly collapse the rail. This explicit click pin is the user-requested adaptation; reference desktop source itself expands on hover/focus and opens tools at the bottom.
- Labels remain in the grid with opacity/width clipping instead of display toggling; compact icons center inside their active pills. Decorative group headings hidden only inside sidebar; every role link stays accessible with existing labels/titles. Internal nav scrollbars hidden visually while wheel/touch/keyboard scrolling remains; bottom control does not scroll away.
- Header controls use a shared 40px size, circular language/theme controls and clear sun/moon states. Avatar is 38px with readable initials and existing image fallback. Corrected root cause of oval identity: legacy .avatar-link > span applied fixed 40px width/height/circular surface to the name span. Identity now has natural dimensions and no background. Sidebar displays avatar/account actions only, without duplicated name/role. Dropdowns retain all existing actions and mobile bounds.
- Same Razor partials and dashboard-only chrome.css apply to player, owner and admin. Existing theme controller and circular reveal unchanged. Backend, database, business actions, public chrome, homepage and dashboard content components unchanged. workspace.js content/metrics/chart/messaging/filter code after its navigation block is byte-equivalent after line-ending normalization.

## Verification
- Build succeeded, zero warnings/errors. Existing role/template/asset/management endpoint integration suite: 86 passed on isolated SQL Kicks_BookingTest_20261204_c39f2026.
- Node: 29 passed (10 new sidebar state tests covering all three roles independently: collapse/restore/persistence, hover/focus/reverse, mobile focus/inert/Escape/breakpoint preservation and repeated toggles; existing 19 theme/avatar/transition tests). These are state tests, not rendered browser screenshots.
- Shared CSS/JS/fonts checked on running site; current manual DB remains Kicks_BookingTest_20261205_d50f2026. No data reset/reseed or business workflow execution. Stripe remains test-mode and CliQ local simulation.

## Visual limitations
- Browser integration reports local access unavailable. Native Chrome inventory was available but its window was minimized; the supported CUA surface could not obtain a usable preview. Therefore all three roles' rendered expanded/collapsed geometry, dark/light contrast, RTL/mobile screenshots, actual hover motion, focus-menu bounds and initial fallback visuals remain unverified in this round. Source values, supplied current screenshots and targeted regression tests were used; no frame-accurate video comparison claimed.

Changed files: dashboard-chrome-files.txt.
