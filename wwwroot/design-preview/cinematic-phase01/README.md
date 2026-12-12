# KICKS cinematic Phase 01

Isolated review URL `/design-preview/cinematic-phase01/index.html`.

This directory is the entire change. The live homepage, shared layouts, controllers, services, authentication and database remain independent of this preview.

## Composition and motion

The opening uses the existing KICKS logo. A native sticky stage holds the supplied athlete film while a scoped GSAP/ScrollTrigger timeline connects Hero and About. Scroll controls the actual five-second body movement in both directions. Masked headline exits give the pass a brief visual hold, followed by the About headline and live listing totals. Native scrolling remains available throughout. No Lenis, WebGL, paid API or new dependency is used.

The timeline is normalized from zero to one and scoped to the story element. Future scenes can own separate timelines and append after this stage. Teams, Challenges and Tournaments motion has not been implemented.

## Media and attribution

- User-supplied video `kling_20261208_VIDEO_Animate_th_4444_0.mp4` is preserved byte-for-byte as `media/player-original.mp4`.
- `media/player-scroll.mp4` retains the entire image, including the AI and Kling attribution marks. It is encoded H.264, 1284 × 724, 24 fps, every frame a keyframe, fast-start enabled, approximately 3.34 MB. The preview is silent.
- User-supplied `Neon Kicks Soccer Portrait.png` is preserved as `media/player-poster.png`; a WebP derivative is used as the initial and reduced-motion poster.
- Logo and fonts reuse existing project files. No additional imagery was generated.

The whole source frame remains visible on mobile to preserve its composition and attribution. This gives the athlete a smaller scale on narrow screens.

## Data and accessibility

Listing totals use existing read-only `/api/fields`, `/api/games?Mode=browse` and `/api/teams` endpoints. Failed requests leave an em dash rather than invented totals. These are listing counts, not availability or player membership claims.

English/Arabic, LTR/RTL, local theme preferences, keyboard links, focus outlines and a motion toggle are supported. Device reduced-motion preferences and data-saving mode select a static reading layout. In that layout no video source is assigned initially. The cinematic artwork stays navy in both themes; the continuation surface adapts to the chosen theme.

## Validation

- Release solution build passed with zero warnings and zero errors.
- JavaScript syntax check passed.
- Preview, scripts, styles, homepage, login, Fields and Open Games returned HTTP 200.
- Video byte-range request returned HTTP 206, allowing efficient seeking.
- Actual database listing totals verified as 35 fields, 32 game listings and 22 teams at review time.
- Browser-reviewed desktop and mobile compositions in Chrome and the in-app browser, including a 390 px mobile viewport. No horizontal overflow was observed.
- Forward/reverse seeking observed, including approximately 3.6 seconds forward and 0.39 seconds after reversing.
- Arabic layout and theme controls checked; static mode exposes both Hero and About in normal document flow.
- No browser console errors observed during checks.
- Short desktop viewport review exposed a stats/text overlap, which was corrected with height-aware typography and spacing.
- Mid-scroll refresh review exposed an initial video playhead mismatch, which was corrected by synchronizing the playhead after load and ScrollTrigger refresh.

Physical iOS/Safari devices and quantitative FPS under sustained load have not been tested. No booking, account-creation or payment workflow was executed for this presentation-only phase.
