# Navbar roles and destinations — 19 December 2026

The public navigation uses this final order:

- **Guest:** Home → Fields → Open Games → World Football → About → Contact.
- **Signed-in player, owner, admin:** Home → Fields → Open Games → Teams → Challenges → Tournaments → World Football → About → Contact. These remain public browsing destinations. Account controls link to the current role's own dashboard and `#profile` section; application permissions remain server-enforced.

Fixed the previous guest menu (About first, no Home, Contact pointing to the home footer). Restored the Sign up action that `account.js` discarded after load, and removed the obsolete mobile rule that hid it even inside the expanded menu. Log in/Sign up remain account actions outside the primary link list and disappear when signed in.

The expanded mobile menu now handles nested Escape correctly: close the account submenu and return focus to its avatar first, leaving primary navigation open. A second Escape closes primary navigation. Public account button accessibility labels follow Arabic/English. The nine-link signed-in layout retains sufficient width after scrolling: the previous 1120px cap let links overlap account controls; the compact header now caps at 1280px while keeping its smaller height.

## Verification

- **130 navigation integration checks:** guest + player + owner + admin on all nine public destinations; exact ordered primary links for each role; correct `aria-current`; World Football active on match details; own dashboard succeeds; other roles' dashboards remain denied. Temporary identities were created and removed only on `Kicks_BookingTest_20261213_ff31beec`.
- **106 JavaScript tests passed**, including seven new account-navigation checks: both guest actions survive refresh, role-specific dashboard/profile targets, escaped account names, nested Escape/focus behavior for all three roles.
- Existing dashboard design **86** and data presentation **97** checks passed.
- Browser checks used the isolated seeded preview at 5633: guest links in Arabic/English/mobile; Contact opened its actual page; mobile Sign up visible; player Dashboard opened `player.html`; owner My profile opened `owner.html#profile`; admin Dashboard opened `admin.html`; no browser errors. Shared public account labels were confirmed Arabic. Temporary viewport override was reset and test tab/host closed.
- Desktop compact layout measured at a real 1600 CSS px viewport: navbar content fit inside its assigned width, with space before account controls after scrolling. The earlier overlapping state was reproduced before the CSS change.
- Final World Football guest addition was rechecked by the full navigation integration suite. Release build passed with zero warnings/errors and the original site was rebuilt/restarted at http://localhost:5630. No original workflow data was reset or consumed.

Run the new integration suite with `dotnet run --project tests/Auth.Integration -- --navigation` only after explicitly setting the isolated test connection. Logs are under `.local/navigation-20261219/`. Changes are local only; no push.
