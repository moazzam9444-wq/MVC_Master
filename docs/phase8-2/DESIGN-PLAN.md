# Phase 8.2 design plan

Kind: football booking and community software, with a photographic public homepage and operational role workspaces.

Baseline: clean `2eb46f0` on `feature/phase8-1-premium-ui-ux`; implementation branch `feature/phase8-2-premium-redesign`. The first actual Edge baseline run passed 211 assertions. A fresh COPY_ONLY/CHECKSUM backup passed RESTORE VERIFYONLY, DBCC CHECKDB and complete restored fingerprints before fixtures ran.

## Direction contract

An invitation to local football: oversized Barlow Condensed lettering, a generously cropped stadium photograph, a pale search command panel and ample clear space. The recurring visual is the football touchline, used as a fine separator or a restrained corner detail. Avoid decorative dashboards, fabricated match statistics and continuous effects. Homepage is Persuade; all directories, forms and workspaces are Operate.

The previous full-width three-line hero becomes a composed photographic stage with a two-line football headline and integrated search. The long sticky how-to sequence becomes three compact photographic steps; real field discovery comes immediately after the hero. Teams and Challenges get a paired community invitation with existing routes. Competition photography and truthful server state remain visible together. A large KICKS wordmark anchors the footer.

Navy `#07111f`, lime `#b6ff48`, cool page `#f4f6f8`, white surface `#ffffff`, dark surface `#101d29`, foreground `#12222b`, muted `#55676c`. Keep semantic status colors and dark counterparts. Shared Barlow Condensed display and Manrope body fonts are local; no additional font or package. Use 4/8/12/16/24/32/48/64/96 spacing; 12–20px panel radii, compact 8px controls, 44px minimum touch targets. Align public content to the same 1320px frame.

The UI UX Pro Max sports query verified a hero-centric, bold sporting direction; the initial generic premium result returned fashion typography and was rejected as unsuitable. Existing brand colors and fonts take precedence over the suggested red palette and additional fonts. Frontend Design, Taste, Impeccable, Motion Design and UI Animation inform composition, content, accessible controls and motion. Their greenfield template workflows are adapted to the user's protected MVC contracts. Existing content and real contact details remain authoritative.

## Motion beat map

0–650ms: headline lines settle with a short stagger, then supporting copy and actions. The image makes one very small settling move. Content begins readable; no reveal stylesheet hides content. Selected marketing photographs reveal once on entering view. Linked cards lift 2px and images scale at most 1.025 on pointer hover. Press feedback is immediate. All spatial motion settles for reduced motion, focus, page exit or animation API failure. Operational data, validation and authorization feedback never wait for animation. Native CSS/WAAPI is sufficient; no new GSAP or other dependency.

## Implementation and evidence

1. Record protected file manifests, original database fingerprints, clean Git state and Edge before captures.
2. Introduce one documented shared presentation layer through the existing head partial, then compose the homepage with its existing live IDs and search controls.
3. Refine public hero, directory, card, auth, payment, error and footer surfaces; keep routes and role checks.
4. Refine all three workspaces and shared forms, tables, dialogs, messages and status presentation.
5. Verify actual Edge at every requested width/theme, keyboard and motion settings; test real isolated populated and empty states.
6. Run Debug/Release builds and all unchanged Phase 1–8.1 suites, add focused Phase 8.2 tests, verify every preservation manifest and original database, document exact results and commit locally.

Private evidence stays in `.local/phase8-2`; backup lives outside both application directories. No production data mutation, migration, push or merge is part of this work.
