# KICKS interaction preview

Interactive reference at `/design-preview/buttons/index.html`. The approved components now live in `/css/kicks-interactions.css`, shared with the website through `_InteractionAssets`. No network requests, shared theme storage, authentication, bookings or backend actions are used by this demo.

- `kicks-ui.css`: compatibility import of the approved shared tokens and components.
- `preview.css`: studio presentation only; not intended for deployment on application pages.
- `preview.js`: local interactive examples only. This is not a replacement for existing application event handlers.
- `index.html`: bilingual, responsive preview with light/dark themes.

Primary, secondary, outline, icon and destructive variants; compact/standard/large sizes; disabled/loading/success states; keyboard focus, reduced-motion support; authenticated navbar and dashboard account disclosure. Links have no default underline within this preview and use color, weight, hover and focus instead.

All actions are explicitly simulated. The role picker only changes a preview label, not permissions. The theme switch changes this page only and does not overwrite KICKS settings. Logout never calls the real application.

## Inspiration

Reviewed [Uiverse buttons](https://uiverse.io/buttons), including the [arrow interaction](https://uiverse.io/satyamchaudharydev/modern-sheep-10) and [contained outline treatment](https://uiverse.io/cssbuttons-io/calm-tiger-42). Original KICKS-specific implementation; no third-party button code or dependencies copied.

## Approval boundary

Approved and integrated on 5 December 2026. The website uses existing handlers and account/theme state. This standalone studio remains a safe interactive reference; its example actions never affect live data.
