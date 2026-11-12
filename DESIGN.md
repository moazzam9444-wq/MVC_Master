---
name: KICKS
description: "Book / Play / Connect — a photographic football identity with calm operational surfaces."
colors:
  premium-night: "#07111f"
  premium-lime: "#b6ff48"
  lime-hover: "#cdff7f"
  premium-page: "#f4f6f8"
  premium-surface: "#fff"
  premium-text: "#12222b"
  premium-muted: "#55676c"
  premium-line: "#dce3e7"
  premium-soft: "#edf2f3"
  premium-dark-page: "#0a131e"
  premium-dark-surface: "#101d29"
  premium-dark-text: "#f2f5ef"
  premium-dark-muted: "#b1c1ca"
  premium-dark-line: "#2a3e4a"
  premium-dark-soft: "#192a37"
  on-night: "#f4f7f2"
  on-night-muted: "#c9d9e1"
  kx-accent: "#245e3a"
  kx-positive: "#245c37"
  kx-positive-bg: "#e6f2df"
  kx-warning: "#76500b"
  kx-warning-bg: "#fff0ce"
  kx-danger: "#af2b3a"
  kx-danger-bg: "#fff0f1"
  kx-dark-positive: "#c0f59e"
  kx-dark-positive-bg: "#1c3228"
  kx-dark-warning: "#f5d083"
  kx-dark-warning-bg: "#352d1b"
  kx-dark-danger: "#ffb0b8"
  kx-dark-danger-bg: "#342028"
typography:
  display:
    fontFamily: "KicksPremiumDisplay, 'Arial Narrow', sans-serif"
    fontSize: "clamp(72px, 8.2vw, 118px)"
    fontWeight: 700
    lineHeight: 0.89
    letterSpacing: "-0.025em"
  headline:
    fontFamily: "KicksPremiumDisplay, 'Arial Narrow', sans-serif"
    fontSize: "clamp(40px, 4.4vw, 64px)"
    fontWeight: 700
    lineHeight: 0.98
    letterSpacing: "-0.025em"
  title:
    fontFamily: "KicksPremiumDisplay, 'Arial Narrow', sans-serif"
    fontSize: "30px"
    fontWeight: 700
    lineHeight: 1.1
    letterSpacing: "-0.01em"
  workspace-display:
    fontFamily: "KicksPremiumDisplay, 'Arial Narrow', sans-serif"
    fontSize: "clamp(32px, 3.2vw, 44px)"
    fontWeight: 700
    lineHeight: 1.05
    letterSpacing: "-0.02em"
  body:
    fontFamily: "KicksPremiumBody, Manrope, Arial, sans-serif"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: 1.7
  body-large:
    fontFamily: "KicksPremiumBody, Manrope, Arial, sans-serif"
    fontSize: "16px"
    fontWeight: 400
    lineHeight: 1.8
  label:
    fontFamily: "KicksPremiumBody, Manrope, Arial, sans-serif"
    fontSize: "12px"
    fontWeight: 650
    lineHeight: 1.5
    letterSpacing: "0"
  button:
    fontFamily: "KicksPremiumBody, Manrope, Arial, sans-serif"
    fontSize: "13px"
    fontWeight: 800
    lineHeight: 1.5
    letterSpacing: "0"
  input:
    fontFamily: "KicksPremiumBody, Manrope, Arial, sans-serif"
    fontSize: "15px"
    fontWeight: 500
    lineHeight: 1.5
  status:
    fontFamily: "KicksPremiumBody, Manrope, Arial, sans-serif"
    fontSize: "11px"
    fontWeight: 700
    lineHeight: 1.4
    letterSpacing: "0"
rounded:
  badge: "3px"
  control: "8px"
  compact-surface: "10px"
  panel: "12px"
  card: "14px"
  dialog: "16px"
  hero: "20px"
  status-pill: "99px"
spacing:
  s1: "4px"
  s2: "8px"
  s3: "12px"
  s4: "16px"
  s5: "24px"
  s6: "32px"
  s7: "48px"
  s8: "64px"
  s9: "96px"
components:
  button-primary:
    backgroundColor: "{colors.premium-lime}"
    textColor: "{colors.premium-night}"
    typography: "{typography.button}"
    rounded: "{rounded.control}"
    padding: "13px 20px"
  button-primary-hover:
    backgroundColor: "{colors.lime-hover}"
    textColor: "{colors.premium-night}"
  button-ink:
    backgroundColor: "{colors.premium-night}"
    textColor: "{colors.on-night}"
    typography: "{typography.button}"
    rounded: "{rounded.control}"
    padding: "13px 20px"
  button-ink-dark:
    backgroundColor: "{colors.premium-lime}"
    textColor: "{colors.premium-night}"
  button-secondary:
    backgroundColor: "{colors.premium-surface}"
    textColor: "{colors.premium-text}"
    typography: "{typography.button}"
    rounded: "{rounded.control}"
    padding: "13px 20px"
  button-ghost:
    backgroundColor: "transparent"
    textColor: "inherit"
    typography: "{typography.button}"
    rounded: "{rounded.control}"
    padding: "13px 20px"
  input:
    backgroundColor: "{colors.premium-surface}"
    textColor: "{colors.premium-text}"
    typography: "{typography.input}"
    rounded: "{rounded.control}"
    padding: "11px 13px"
  navigation:
    backgroundColor: "{colors.premium-surface}"
    textColor: "{colors.premium-text}"
    typography: "{typography.label}"
  status-positive:
    backgroundColor: "{colors.kx-positive-bg}"
    textColor: "{colors.kx-positive}"
    typography: "{typography.status}"
    rounded: "{rounded.status-pill}"
    padding: "5px 10px"
  status-warning:
    backgroundColor: "{colors.kx-warning-bg}"
    textColor: "{colors.kx-warning}"
    typography: "{typography.status}"
    rounded: "{rounded.status-pill}"
    padding: "5px 10px"
  status-danger:
    backgroundColor: "{colors.kx-danger-bg}"
    textColor: "{colors.kx-danger}"
    typography: "{typography.status}"
    rounded: "{rounded.status-pill}"
    padding: "5px 10px"
  card:
    backgroundColor: "{colors.premium-surface}"
    textColor: "{colors.premium-text}"
    rounded: "{rounded.card}"
    padding: "24px"
  workspace-panel:
    backgroundColor: "{colors.premium-surface}"
    textColor: "{colors.premium-text}"
    rounded: "{rounded.panel}"
    padding: "24px"
  dialog:
    backgroundColor: "{colors.premium-surface}"
    textColor: "{colors.premium-text}"
    rounded: "{rounded.dialog}"
    padding: "clamp(20px, 3vw, 36px)"
  search-command:
    backgroundColor: "#fff"
    textColor: "#12222b"
    rounded: "{rounded.panel}"
    padding: "10px"
---

# Design System: KICKS

## Overview

**Creative North Star: "An invitation to local football"**

KICKS pairs oversized, condensed football lettering and existing football photography with clear, spacious surfaces. Navy provides the sporting foundation; lime draws attention to the next football action. The recurring touchline is a fine separator or restrained corner detail.

Public storytelling has room for expressive type and generous photographs. Directories, forms, payment reviews and role workspaces use the same identity with a quieter hierarchy, readable records and immediate feedback. Density follows the task; the homepage composition is not a template for operational screens.

This document records the implemented Phase 8.2 presentation layer in [premium-design.css](wwwroot/css/premium-design.css), loaded through the existing [_Phase8Head.cshtml](Views/Shared/_Phase8Head.cshtml). Preserved [kicks-system.css](wwwroot/css/kicks-system.css) and [phase8-polish.css](wwwroot/css/phase8-polish.css) supply component behavior and semantic states. The frontmatter is a portable record of observed values; the CSS cascade remains the runtime authority.

**Key Characteristics:**

- Local Barlow Condensed display lettering and Manrope body text.
- Navy, lime, cool neutral surfaces and honest football photography.
- Fine touchline separators, compact controls and gently curved panels.
- Flat resting surfaces, restrained pointer feedback and visible keyboard focus.
- Theme-aware operational states and responsive layouts.

## Colors

The palette combines a vivid football accent with cool neutrals; functional green supports readable links and focus on pale surfaces.

### Primary

- **Football Lime** (`premium-lime`): primary football actions, selected workspace navigation and text selection. Pair it with Night Navy lettering.
- **Functional Green** (`kx-accent`): light-theme links, control focus and small utility marks. Its existing dark-theme value becomes Football Lime.
- **Lime Hover** (`lime-hover`): the incumbent public primary-button hover state.

### Neutral

- **Night Navy** (`premium-night`): photographic banners, footer, workspace introduction and the persistent role sidebar.
- **Cool Page / Clear Surface / Soft Surface** (`premium-page`, `premium-surface`, `premium-soft`): page, card and tonal inset levels.
- **Field Ink / Muted Slate / Touchline** (`premium-text`, `premium-muted`, `premium-line`): foreground, secondary copy and one-pixel boundaries.
- **On Night / On Night Muted** (`on-night`, `on-night-muted`): readable copy on permanent navy surfaces.
- **Dark counterparts** (`premium-dark-*`): assigned by `html[data-theme=dark]`; retain the relative page, raised surface, text and boundary hierarchy.

### Semantic states

The `kx-positive*`, `kx-warning*` and `kx-danger*` pairs are preserved from the incumbent system, including their dark counterparts. Status text and background change together. The sidecar's synthesized OKLCH tonal strips are preview metadata, not additional runtime color tokens. Confirmed, Paid, Active, Published, Registered and Completed use the positive family; Pending and FinancialReview use warning; Cancelled, Rejected, Inactive, Expired, Archived and Withdrawn use danger. Retain visible status wording and its small current-color dot.

**The Theme Pair Rule.** Use the existing CSS variables so foreground, background and status colors switch together. Do not copy the light frontmatter snapshot into runtime inline styles. Some inherited controls still use the `kx-*` family; preserve those component contracts rather than replacing every legacy alias.

**The Search Contrast Rule.** The homepage search command deliberately stays white with dark text and light native controls in both themes. Keep this scoped exception readable against the navy photograph.

## Typography

**Display Font:** Barlow Condensed, served locally under `KicksPremiumDisplay`, with Arial Narrow and sans-serif fallbacks.
**Body Font:** Manrope, served locally under `KicksPremiumBody`, with Manrope, Arial and sans-serif fallbacks.

**Character:** Compact sporting headlines create emphasis; rounded, open body lettering keeps schedules, forms and records easy to scan. The existing local font files are authoritative; no additional font is needed.

**Preserved font aliases:** `KicksDisplay` and `KXDisplay` also serve the local Barlow Condensed family; `KicksDisplay` uses the same 700 font file as `KicksPremiumDisplay`, and `KXDisplay` retains the existing 600 and 700 faces. `KicksBody` and `KXBody` use the same local variable Manrope file as `KicksPremiumBody`. These aliases support the existing shell and component styles. Preserve them where those components depend on them; the shared premium aliases remain the reference for new presentation work.

### Hierarchy

- **Display:** the frontmatter display role describes the wide homepage hero. It is uppercase with tight tracking; its responsive sizes are set by the existing media queries.
- **Headline:** public section headings use the headline role. Operational headings are smaller; they do not inherit hero scale.
- **Title:** venue card titles use the condensed title role. Workspace panel titles use the observed smaller condensed treatment.
- **Workspace display:** role-page headings use the dedicated workspace role.
- **Body:** the base product role is compact; descriptive copy commonly uses the larger body role or intermediate observed sizes. Hero supporting copy is constrained to about 37 characters; other explanatory copy stays within the existing component measure.
- **Label:** navigation and utility labels use Manrope with restrained weight. Buttons and routine labels use sentence case.
- **Input / Status:** separate roles preserve the observed control size and compact status rhythm.

**The Record Legibility Rule.** Keep table and price numerals tabular. Preserve labels, dates, amounts and validation in body lettering; condensed type is for headings and prominent totals.

## Layout

Public content shares a centered frame (1320px maximum) with wide-screen side gutters (48px). The navigation frame is wider (1440px maximum). The shared spacing scale is `s1` through `s9`, inherited from `--kx-s1` through `--kx-s9`; component padding can use the observed intermediate values recorded above.

At the implemented 1000px breakpoint, public gutters reduce to 32px. At 767px, they reduce to 20px; the homepage hero has its own small outer margin. Public discovery changes from three columns to two at 1000px and to one at 767px. The search command changes from one row to two columns, then a single stack. Do not hide meaningful search fields to fit a narrow screen.

The full desktop role layout uses a sidebar (238px), reduces it at 1279px, and becomes one column at 900px. Existing sidebar disclosure behavior remains authoritative. Tables retain their established responsive labels or local overflow; avoid making the whole page scroll sideways. The narrowest presentation breakpoint is 359px.

Operational controls retain at least the shared touch-target minimum (44px), with most public controls taller. Dialogs remain within the viewport and scroll internally. Check both themes at the user's required widths (1440px, 768px, 390px and 320px).

## Elevation & Depth

Surfaces are flat at rest. Tonal page/surface/soft layers, fine borders and photographic cropping establish depth. Public cards and statistics do not gain heavy shadows on hover. Exceptions are restrained scrolled navigation and mobile menus, plus native dialogs where the shadow and backdrop communicate a modal layer.

### Shadow Vocabulary

- **Scrolled navigation:** `0 8px 24px #07111f08`.
- **Mobile navigation menu:** `0 20px 40px #07111f12`.
- **Native dialog:** `0 24px 80px #07111f38`; its backdrop uses navy transparency and a small blur.

**The Flat Surface Rule.** Use borders and tonal separation for ordinary cards, forms and panels. Reserve modal depth for content that actually overlays the page.

## Shapes

Controls use the compact control radius. Panels and cards use the larger panel/card radii; major photographic stages use the hero radius. Auth surfaces and native dialogs use the dialog radius. Existing compact badges retain their small corners; operational status pills intentionally use the pill radius.

One-pixel boundaries echo pitch markings. Photography fills its existing crop with `object-fit: cover`; preserve each image's intended focal point and accessible alternative text. Touchline details remain restrained.

## Components

### Buttons

Confident, compact actions with readable sentence-case labels.

Primary public buttons pair Football Lime with Night Navy; ink buttons use the reverse dark treatment and become lime in the dark product theme. Secondary buttons use a theme-aware surface and boundary. Ghost buttons inherit their context; the photographic homepage has its existing translucent navy ghost treatment.

Reuse the existing variant classes and action elements. Public buttons lift slightly on fine-pointer hover, with immediate press feedback. Disabled actions retain the incumbent disabled treatment. Keyboard focus uses a visible functional-accent outline (3px, offset 4px); do not substitute hover feedback for focus.

### Chips

Compact status pills combine text, a small dot and semantic color. Their actual server state determines the presentation. Existing badges and selected filter choices retain their own supported variants; a decorative chip must not imply availability or permission.

### Cards / Containers

Public record cards use a theme-aware surface, fine boundary, card radius and generous internal padding. Most images have no decorative filter. Workspace panels use the panel radius and a quieter heading. Empty and error containers have the same considered surface treatment and explicit, truthful text.

Tournament directory cards use a full-width vertical image/body layout, with the photograph above the record content. Keep that composition scoped to the tournament directory while reusing the shared surface, border and corner treatment.

Fine-pointer card hover lifts the supported linked surfaces (2px); homepage venue images scale slightly (1.025 maximum). Use these existing enhancements only where the component already supports them.

### Inputs / Fields

Product fields use a theme-aware surface, visible boundary and control radius. Native input/select behavior, labels, help text, validation and submission hooks remain intact. Authentication and dialogs use their observed larger field text. Error summaries use the preserved danger pair and a left boundary.

The global caret and focus colors follow the functional accent. Keep visible errors adjacent to their fields and retain the server validation summary. Do not add decorative motion that delays validation or authorization feedback.

### Navigation

The shared sticky navigation uses an opaque theme-aware surface and fine bottom boundary. Desktop links use compact Manrope text with a restrained active underline; the mobile menu uses larger condensed links. Teams and Challenges remain present for every role, while existing authorization governs actions.

The role sidebar remains navy in both themes; its selected item uses lime with navy lettering. Preserve existing active-state, expanded-state and keyboard attributes, menu behavior, account controls and routes. Standalone payment, status and access-denied pages use the existing theme controller with a compact fixed theme button; saved and system preferences remain supported.

### Native dialogs and feedback

Native dialogs use a theme-aware surface, rounded shape, modal shadow and navy backdrop. Respect viewport height, keep the close action reachable, preserve semantic headings and use the established native dialog behavior.

Loading, failed requests and empty records stay readable even when enhancements fail. The stylesheet disables supported spatial transitions and the shared loading animation for reduced motion. Homepage motion is implemented in the existing [main.js](wwwroot/assets/opendesign-football/js/main.js). Hero text settles in 650ms with a 75ms stagger; the photograph makes one small 900ms settling move. Selected community/tournament photographs and venue cards reveal once when observed (420ms for cards; 900ms for photographs). Movement is small (22px on wider screens, 10px below 768px). Content starts visible; the animation API is an enhancement. Focus finishes an active containing animation, page exit cancels it, and reduced motion or missing APIs keeps the readable resting state. Existing authentication motion remains with its established behavior; this phase adds no animation dependency. Routine color transitions are short; no operational record waits for animation.

### Search command

The white homepage command panel groups real location, date and time controls with an explicit lime submit action. Fine internal boundaries and small labels distinguish fields. The responsive grid stacks without removing controls; reuse its existing IDs, form contracts and light `color-scheme` exception.

## Do's and Don'ts

### Do:

- **Do** reuse the shared presentation layer and existing component hooks in this MVC application.
- **Do** use navy/lime identity, local display/body fonts and existing football photography.
- **Do** bind records, availability, status and empty states to the existing server-backed content.
- **Do** keep focus visible, controls touchable, reduced motion usable and both themes readable.
- **Do** preserve semantic forms, native dialogs, responsive record labels and current routes.

### Don't:

- **Don't** invent statistics, availability, testimonials, people or fixture content to fill a surface.
- **Don't** replace controller, authorization, payment, validation or data contracts while applying this visual system.
- **Don't** copy homepage-scale headings or photographic compositions into every operational screen.
- **Don't** add heavy card shadows, continuous decoration or spatial motion that blocks use.
- **Don't** replace local fonts or introduce another component framework for a styling change.
