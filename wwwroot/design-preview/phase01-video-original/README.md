# Original video composition, enhanced
Preview at /design-preview/phase01-video-original/index.html.

Restored HTML, typography and timeline from checkpoint 701fec9 (first prototype). Later cinematic revisions and Alternative B remain separate.

Media reuses the original-upload-derived Real-ESRGAN Vulkan restoration. The upload is 1284x724, 24 fps, 5.04 seconds. All 121 source frames were processed on the RTX 3070, blended 60% restored / 40% source, and encoded 1920x1080 CRF17, all keyframes, silent, fast-start. File size 8,884,441 bytes. Original upload SHA256 matches the preserved original file. No new enhancement pass was necessary.

Visual improvement is sharper uniform/hair edges and reduced compression. Restoration can smooth textures or infer detail. It does not recover genuine missing detail. comparison.html in the adjacent cinematic-phase01 directory provides the source/enhanced comparison.

Canvas draws each decoded video frame onto a viewport-wide surface, feathers the image perimeter, and restores source attribution patches. Hero and About reserve separate text and athlete areas. Mobile keeps the entire source frame and consequently shows a smaller athlete. No video frames are cropped.

Verified Chrome at 1440x900, 1280x720 and 390x844. Forward seeking reached 4.194 seconds and reverse returned to 0.019 seconds. Actual enhanced source decoded at 1920 width, readyState 4, with no logged browser errors. Arabic/English and theme controls were exercised. JS syntax passed. These are visual and playback checks, not backend workflow tests.

Attribution remains. A clean authorized export would require the source account's eligible download or the creator's permission. No subscription was purchased.

## Polish pass — 8 December 2026
Checkpoint refs/checkpoints/video-before-polish (f8a659d211c6c91a41d008166fe66b9e96fb3493) preserves the previous preview.

New file player-polished-1080.mp4 is 13,509,900 bytes, 1920x1080 at 24 fps. It was encoded directly from the preserved original source frames and existing GPU Real-ESRGAN output, using 55% restoration / 45% original and CRF14 instead of CRF17. No new AI inference pass or sharpening was applied in this round. This retains more source texture and reduces encoding loss, with a larger download. Further true detail recovery remains limited by the source.

The film area increases by approximately 10–15% on height-constrained desktops and 15% on mobile. Wider desktop viewports may cap the increase to retain the full source frame. About keeps its gradual composition offset. The logo opening now uses separate crest and wordmark masks with a restrained lime rule.

Canvas dimensions and attribution canvases are reused between frames. The existing serialized seeking and native scrolling remain in use. Source attribution patches are repositioned inward to retain visibility with larger framing.

Browser review before access became unavailable verified the new source, desktop About at 1440x900, mobile hero at 390x844 and reverse seeking to 0.0057 seconds. The full body and football were visible in the inspected mobile hero. Browser access subsequently became unavailable, so the final attribution-position correction and final mobile About were not visually rechecked. JavaScript syntax and HTTP 200 were verified after that correction.

A watermark-free export still requires authorization through the creator's eligible Kling download or permission. No account entitlement was verified and no service was purchased. Existing marks remain present.

## Phase 02 — How It Works
Checkpoint refs/checkpoints/phase02-before (744dfe2) preserves the approved Hero, About and guest navbar.

Added how.css and how.js, and replaced the former end-of-preview placeholder with FIND / BOOK / PLAY. The section uses semantic expanding regions, native buttons, arrow/Home/End keyboard controls, masked scroll reveals, SVG path drawing and a progress connection. Manual selection takes priority over automatic scroll selection. The cinematic navy surface continues in both themes. The final action opens the existing Fields route, with no Fields section implemented.

Chrome visual review covered desktop, 390x844 mobile, English/Arabic, both theme controls, panel selection, keyboard navigation and the manual reduced-motion mode. Hero-to-About playback reached 4.192 seconds and live field count returned 35. No browser console errors were captured. HTTP 200 and JS syntax passed. scene.js and scene.css hashes match the pre-Phase02 checkpoint exactly.

## Bento refinement
Checkpoint refs/checkpoints/how-bento-before (25c0707) preserves the preceding accordion.

Replaced the accordion with the original homepage's BOOK / PLAY / CONNECT concept. Reused its existing inline pitch, pin, calendar, football and player SVG artwork, with flat pitch presentation and new prototype-scoped composition, typography and animation. The grid has one tall navy card and two smaller lime/neutral cards.

Scroll interpolates the whole section from the cinematic navy into #F3F5F8 in light mode or #080F1C in dark mode, including heading contrast. Cards reveal in sequence, SVG paths draw on entry, and short finite pin/check/ball/player motions provide feedback. Pointer hover gently lifts illustrations. Reduced motion presents all content and links directly.

Chrome checks covered desktop and 390x844 mobile, both themes, Arabic RTL and English, keyboard focus, reduced-motion mode and real existing route targets. No console errors were captured. JS syntax and all three HTTP asset checks passed. The Hero/About scene.js and scene.css hashes remain identical to the checkpoint. The final preview is isolated and ends with the existing Fields link.

## Phase 03 — Featured Fields
Checkpoint refs/checkpoints/featured-fields-before (9703bf2) preserves the approved preceding sections.

Added fields.css and fields.js and the Featured Fields markup. Existing /api/fields supplies the first three valid public records, stored project photos, locations, hourly JOD prices, ratings and field-details IDs. No records or images were fabricated. Current IDs are 36,35,34, with prices 29,24,19 JOD and ratings 4.8,4.6,4.4. The current database records are fictional demo venues with illustrative project photography.

The composition uses three offset editorial images with differing proportions, understated rating/format badges and external captions. GSAP entrance animations play once without pinning or scroll scrubbing. Hover uses small CSS image zoom and arrow feedback. Normal vertical scrolling is retained. View All Fields and the Open Games exit use existing routes.

Chrome review covered desktop, tablet 768x1024, mobile 390x844, light/dark themes, Arabic/English, actual photo loading, absence of horizontal overflow, keyboard focus and manual reduced-motion mode. A details link opened field 34 and showed the matching 19 JOD price and 4.4 rating. No browser errors were captured. JS syntax and HTTP asset checks passed. Hero/About and How It Works CSS/JS hashes match the checkpoint.

### Featured Fields polish
Each field is now one clickable anchor with one circular Navy-to-Lime arrow. Nested/duplicate image, title and footer links were removed. The section opening uses a single Featured Fields heading and reduced spacing, with wider image proportions, stronger field names and larger accent prices. All database bindings and existing targets remain the same.

Verified three card links, zero nested links and three arrow CTAs. Desktop light-mode and Arabic mobile dark-mode screenshots were reviewed, including visible keyboard focus feedback. Mobile had no horizontal overflow. Prices remained 29,24,19 JOD and no browser errors were captured. Approved scene and Bento CSS/JS hashes remain unchanged.

### Layered editorial art direction
Checkpoint refs/checkpoints/fields-artdirection-before (02c758c) preserves the prior design.

Built and visually compared overlapping vertical panels against a split-panel composition. Selected the overlapping composition for stronger photographic balance and less unused space. The split-panel alternative remains available with ?fields-layout=matchsheet for comparison.

The selected three cards use off-white, navy and lime information panels, location/rating metadata, bold names, large hourly JOD prices and full-width View Field CTAs with animated arrows. Original IDs, prices, ratings, photographs and existing details links are retained. The field footer now contains only an Open Games link, removing redundant transition prose.

Chrome reviewed both compositions at desktop size, selected design at 390x844 mobile, Arabic RTL and English, light and dark themes, keyboard focus and reduced-motion fallback. Confirmed three card links, three CTAs, zero nested links and no horizontal overflow at 390px. No browser errors were captured. Corrected the entrance clip interpolation to use matching polygon shapes. Static syntax and HTTP checks passed. Hero, About and Bento CSS/JS hashes match the checkpoint.

## Complete Fields creative reset
Checkpoint refs/checkpoints/fields-reset-before (4b0f7e8) preserves the former design. The old fields.css and fields.js are no longer loaded. New implementation uses grounds.css and grounds.js with a newly authored section.

Three independent compositions were implemented and visually reviewed in Chrome:
- Interactive index (selected default), a large shared photograph with three field selections and a large details action.
- Photographic journal, available with ?ground=journal.
- Full-width campaign, available with ?ground=campaign.

Selected the interactive index for direct comparison, compact reading length and distinctive card-free interaction. It uses new typography, SVG action controls and finite entrance/photo transitions. Selection by pointer, touch, focus or arrow keys updates the actual photograph, rating, caption and details link. All three entries display their real city, format, rating and hourly JOD price. Mobile places controls above the photo and action. Normal vertical scrolling is preserved with no new pinning, scroll hijacking or scroll scrubbing.

Chrome verified desktop/light, 390x844 mobile, Arabic RTL/dark, selection of IDs35/34, keyboard movement, correct updated href, and navigation to the existing field34 details route. Reduced-motion mode reported zero CSS transition duration. Mobile showed no horizontal overflow and no browser errors were captured. API remains /api/fields with the current three demo records and their illustrative stored project photographs. Scene and Bento CSS/JS hashes match the checkpoint.

No external references were installed and no backend, original homepage or data changes were made.
