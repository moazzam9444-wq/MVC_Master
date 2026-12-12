/* Homepage identity adapter; shared navigation.js owns all public chrome behavior. */
(()=>{'use strict';try{const profile=JSON.parse(document.querySelector('#kicks-auth-state').textContent).profile;document.documentElement.dataset.viewerRole=profile?String(profile.role).toLowerCase():'guest';}catch{document.documentElement.dataset.viewerRole='guest';}})();
