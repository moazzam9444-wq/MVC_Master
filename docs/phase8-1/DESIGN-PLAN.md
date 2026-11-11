# Phase 8.1 design plan

Baseline: `dba4dbb9ea8999c3e6125466a12ab70aa57fbf49`, clean working tree. Branch: `feature/phase8-1-premium-ui-ux`.

The approved November 11 audit is the implementation checklist: contrast; Teams tabs; dashboard focus; role navigation; owner onboarding; first-use hierarchy; owner KPIs; administrator queue links; typography; grouped forms; validation recovery; honest photo state; message refresh; natural copy/icons.

## Direction

Keep the football photography and expressive Book / Play / Connect hero. Navy `#07111f`, lime `#b6ff48`, surface `#ffffff`, dark surface `#101d29`, text `#12222b`, and muted text `#55676c` remain the palette. Use the installed KICKS display/body fonts; no new font or design framework. Lime is an accent on navy; text on pale surfaces uses a darker accessible foreground.

The homepage is a pitch-side invitation: strong left-aligned type, a clear booking action, visible search, then venues, games, teams and competitions. Keep supporting sections quieter than the hero. Operational dashboards use compact introductions, useful first actions and truthful server metrics. Preserve the mobile record layouts and every existing workflow.

Motion is one short hero entrance, one-time section/photo reveals and restrained response to hover/focus. Use native scrolling and lightweight browser animation/IntersectionObserver; stop loading the homepage's existing GSAP/ScrollTrigger/SplitText/Lenis imports. No new dependency. Content starts visible, remains readable if initialization fails, and settles immediately for reduced motion or keyboard focus. Do not animate counters or delay transactional feedback.

Canvas-design informs balance and negative space; its raster-art workflow is not useful here. No decorative artwork is required. Framework-neutral UI/UX guidance applies to this ASP.NET Core MVC application; no matching MVC stack preset exists.

## Controlled stages

1. Preserve source, backend, private files, original static files and original database; make a verified isolated restoration. Capture baseline Edge views.
2. Refine homepage composition and replace competing motion with a fail-open browser-native implementation.
3. Fix the five confirmed navigation/accessibility defects.
4. Refine overview hierarchy, typography, forms, validation, photos and messages.
5. Exercise widths 1440/768/390/320, both themes, keyboard, motion preference changes, unavailable animation APIs and disabled JavaScript.
6. Run all current MVC Phase 1–8 SQL/Edge/Stripe suites and targeted Phase 8.1 tests. Verify original preservation, document exact results and commit locally. No push or merge.

Controllers, Services, models, migrations, authentication, payment logic, endpoint contracts and validation rules are outside the edit surface. Existing financial disclosures and destructive confirmations remain.

Private baseline and browser evidence: `.local/phase8-1/` (ignored). The first baseline host was accidentally started in Production over HTTP, which correctly rejects secure antiforgery cookies. Restarting the isolated host in Development produced the usable baseline; production security was not changed.
