# Owner AI Tools and pitch concept planner

The owner workspace now includes AI Tools at /Pages/Dashboard/owner.html#ai-tools. The existing owner-only dashboard route, header, sidebar, theme and language controls remain in use.

## Owner workflow

The page opens with empty dimension fields and no generated diagram, equipment list or review panel. Choose a match format, then enter total site and playing-area dimensions in metres. The diagram and editing/export tools appear only after a successful explicit Generate layout / Suggest with AI action. Invalid input keeps the initial state visible. Starter dimensions are editable visual examples. The required extra perimeter belongs to this concept tool and does not claim a regulatory clearance.

Generate layout builds a bounded 2D SVG plan locally. Suggest with AI sends dimensions, enabled facilities, priority and redacted preferences to the server. The existing local Qwen2.5 model selects a pole count, bench side, entrance edge and a small list of reviewed advice codes. The geometry engine computes placements and keeps paired poles clear of the supplied benches.

The plan includes two goals, perimeter lighting and an entrance. Team benches, equipment storage and first aid can be enabled. The palette also adds seating and bins.

Select an item to move it by mouse, touch, arrow keys or position fields. Resize, rotate, duplicate or remove items. Undo and redo retain up to 60 edit states. Snapping uses half-metre increments. Generation or a new AI suggestion replaces the arrangement and clears edit history.

The layout review flags equipment entering the illustrated buffer, overlaps, site-boundary violations and missing goals or entrance. Free edits may create warnings. It does not prevent every poor arrangement or validate access routes.

Day/night is a visual preview. No illuminance, pole height, foundation, wind loading, electrical load, glare compliance, fencing certification or planning approval is calculated. A qualified site/electrical/lighting specialist must review an actual installation.

## Drafts and exports

Draft dimensions and item positions are stored in this browser under the signed-in account ID. Reloading does not automatically render them. Open saved draft explicitly restores them, including the dimension inputs and editing tools. Storage can be unavailable, in which case only the current session remains. Drafts are not database records and do not synchronise across devices. AI advice text and undo history are session-only. No field record or reservation is changed.

PNG and SVG downloads use the current plan. Print / save PDF creates a print report on the same page and opens the browser print dialog. It includes the current diagram, dimensions, item count, review-alert count and session advice.

## Security and implementation

POST /api/owner/ai-tools/pitch-plan requires an authenticated active owner with a single approved role, anti-forgery token and valid dimensions. It returns no-store responses and uses the existing assistant rate limiter. The model endpoint is server-side through the shared AssistantLocal client and inference gate.

Advice is restricted to enums and bounded counts. Unknown sides, excessive counts, malformed responses, disabled inference and unavailable providers yield an explicitly labelled starter suggestion. Network/request failures preserve the current browser layout. Notes are limited and credential/email redaction happens before inference. No third-party API key, library or new database table is needed.

Files include OwnerAiToolsController, PitchPlannerRequest, PitchPlannerService, the planner browser module and pure geometry module, planner dashboard CSS, owner asset registration and the sidebar route. Sidebar labels follow the existing bilingual dashboard navigation.

## Verification

- node --test tests/pitch-planner.test.cjs passed 41 tests. These cover format/side/entrance/light-count combinations, clear initial placements, enabled facilities, invalid dimensions, bounds, snap, warnings and hostile stored drafts.
- tests/Auth.Integration --pitch-planner passed 27 checks against Kicks_BookingTest_20261213_ff31beec only. These cover anonymous/player/admin denial, owner access, CSRF, no-store, input validation before inference, configured model, redaction and invalid/unavailable model fallback.
- --dashboard-design passed 86 existing checks.
- Build completed with zero warnings and errors.
- Playground manual browser verification covered the owner-only sidebar entry, a real AI request honouring north entrance and west benches, pointer drag, keyboard nudge, undo, warning on buffer intrusion, PNG/SVG downloads, draft reload, Arabic/English, light/dark, narrow-screen layout without horizontal overflow, mobile dimensions shortcut and opening/closing print preview.
- Screenshots are local under .local/pitch-planner. Downloaded images were verified to exist. Print preview was checked, but no PDF file was saved during the check.

The original Rattiva guide supplied by the owner informed the concept. This implementation uses KICKS MVC and plain JavaScript/SVG. No Angular runtime is included. No production or demo workflow test or database reset was run, and no migration was required.

The generation-entry revision was checked in the browser with an existing saved draft, blank initial inputs, invalid dimensions, explicit generation (13 items), reload without auto-generation, explicit draft restoration and Arabic initial-state copy. No JavaScript errors were observed.
