# Button/content boundary regression check — 5 December 2026

Reference: `619376a`. Safety checkpoint before this fix: `refs/checkpoints/interaction-regression-before` (`d1169193b0b78788d61e5f6507a0074895f6d209`).

## Findings and targeted fixes

- The integration selected every `button`. That made structural controls, carousel/path selectors and unrecognized composite controls eligible for action-button padding, typography, alignment and transforms. Eligibility now requires an existing action component or explicit submit semantics. Disclosure headers, tabs, selection widgets, image/card surfaces and rich structural content are excluded. Native summaries stay native.
- The three reported dashboard headers were **not** carrying `ku-btn`. Their legacy grid and title font rules were identical to `619376a`. Arabic `dir=auto` made `text-align:start` resolve at the right edge of the first grid cell, visually centering titles. Names now align to the page's content direction while preserving their own text direction. Existing grid proportions, cards, spacing and type sizes remain.
- City/area/format, field name and the Amman date/time were concatenated into one mixed-direction string. Separate isolated fragments now preserve reading order; dates and counts retain LTR numeric order. No values, filters, time zones or backend contracts changed.
- A legacy `html[dir=rtl] .kx-secondary main` rule intended for public pages also matched dashboard main content. Its auto margins/max-width caused content-dependent narrowing. It now excludes dashboard bodies. The existing banner image uses logical positioning and a mirrored RTL clipping edge, without flipping the artwork or changing the LTR design.
- Preview-era global `hidden` and root text-color behavior were narrowed to the UI components/studio. Approved link underline removal and focus states remain.
- The three dashboard views now content-version their dashboard renderer and secondary stylesheet, so cached fixed query strings cannot retain old layout rules.

Approved buttons, switch, authenticated navbar and profile/account menu markup/services were retained. No backend, schema, records or business workflows were changed.

## Actual verification

- Compared checkpoint content CSS with the current populated DOM, before and after, using temporary local review controls. Confirmed the legacy component stylesheet was byte-identical before this fix. The original game header font was `700 16px / 24px`; its grid stayed a grid and its type scale was retained.
- Visually inspected populated My Games, My Team and My Tournaments in collapsed/expanded states, LTR/RTL and light/dark, including mobile at **434 CSS pixels**. Native Enter toggling worked. No horizontal document overflow in these checks. Tested the existing **فريق طارق** row through the read-only All Teams search; no join/invitation action was executed.
- Verified RTL dashboard content again after restarting with content-versioned assets: main width **1165.33px**, `max-width:none`, banner on the left, and no horizontal overflow at a 1422px desktop viewport. Explicit dates remained LTR.
- Browser-audited home, fields/list/detail, Open Games/list/detail, teams, challenges, tournaments/list/detail, About and Contact. Login/registration were checked separately as a guest because authenticated navigation redirects them. These 13 public page types each had one shared stylesheet, zero inappropriate structural `ku-btn` matches and zero default underlined links in the observed DOM.
- Owner: populated four-game list and expanded participant cards; first expanded roster had four players. Admin: populated Open Games list and 20-row account table, including attachment layout. No styling was applied to summary, table or row containers. Approved account chrome and theme switch were still present; existing logout worked.
- Source-audited the shared role templates and message/profile/settings renderers for the same selector problem. Conversations were not opened, avoiding automatic read receipts. This was a visual regression audit, not a business-workflow test.
- Temporary comparison controls and the checkpoint CSS copy were removed before final restart. Build and JavaScript syntax checks passed. Manual database remains `Kicks_BookingTest_20261204_b28f2026`; no reset/reseed or business submissions occurred.

Screenshots were reviewed in the browser during the checks. Existing English page content was preserved; RTL checks changed presentation only, not application data or a language preference stored in the database.
