// Run from the project root. Preserve dynamic UI states used by the existing homepage scripts.
module.exports = {
 content: [
  "Views/Home/Index.cshtml",
  "wwwroot/js/home-v2/search.js",
  "wwwroot/js/home-v2/formatters.js",
  "Views/Shared/_AuthState.cshtml",
  "wwwroot\\js\\theme.js",
  "wwwroot\\js\\dialogs.js",
  "wwwroot\\js\\editorial-home.js",
  "wwwroot\\js\\table-pagination.js",
  "wwwroot\\js\\phase8-ui.js",
  "wwwroot\\js\\ui-refinement.js",
  "wwwroot\\js\\data-store.js",
  "wwwroot\\js\\account.js",
  "wwwroot\\js\\opendesign-home.js",
  "wwwroot\\js\\jordan-places.js",
  "wwwroot\\js\\place-resolver.js",
  "wwwroot\\js\\discovery.js",
  "wwwroot\\js\\discovery-ui.js",
  "wwwroot\\js\\home-v2\\config.js",
  "wwwroot\\js\\home-v2\\motion.js",
  "wwwroot\\js\\home-v2\\navbar.js",
  "wwwroot\\js\\home-v2\\intro.js",
  "wwwroot\\js\\home-v2\\sections.js",
  "wwwroot\\js\\home-v2\\finish.js"
],
 css: ['.local/home-v2-c/combined.css'],
 output: '.local/home-v2-c/purged',
 safelist: {standard: ['kicks-shell','kx-home','kx-home-b','light','dark','line','line-mask','lenis','lenis-smooth','lenis-stopped','data-theme'],greedy:[/^home-/,/^intro-/,/aria-/,/theme-/,/avatar-/,/assistant/,/discovery/]},
 blocklist:[/^dash-/,/^workspace-/,/^kx-page$/, /^kx-secondary$/, /^kx-focused$/, /^login-page$/, /^premium-auth/, /^data-dashboard$/, /^reservations-/, /^reservation-/, /^account-review-/, /^phase8-responsive$/],
 keyframes: false, fontFace:false, variables:false
};
