/* Shared public chrome. Routes/branding are rendered once by the public partials. */
(()=>{'use strict';if(window.KicksNavigationMounted)return;window.KicksNavigationMounted=true;
 if(document.body.dataset.dashboard){document.body.classList.add('kicks-shell','kicks-workspace');const top=document.querySelector('.dash-top');if(top&&!top.querySelector('[data-theme-control]')){const control=document.createElement('div');control.dataset.themeControl='';top.append(control)}return}

 const header=document.querySelector('[data-public-header]');if(!header)return;
 if(!document.body.classList.contains('p01'))document.body.classList.add('kicks-shell','kicks-public-shell');
 const root=document.documentElement,menu=header.querySelector('#mobile-menu'),button=header.querySelector('#menu-toggle'),narrow=matchMedia('(max-width:1359px)'),small=matchMedia('(max-width:759px)'),account=header.querySelector('#navbarAccount');let open=false,scrolled=false,frame=0;
 const arabic=()=>root.lang.startsWith('ar');
 function language(){const ar=arabic(),lang=header.querySelector('#publicLanguage');if(lang){lang.textContent=ar?'EN':'عربي';lang.setAttribute('aria-label',ar?'Switch to English':'التبديل إلى العربية');}header.querySelectorAll('[data-shell-en],[data-ui-en]').forEach(n=>{const value=ar?(n.dataset.shellAr||n.dataset.uiAr):(n.dataset.shellEn||n.dataset.uiEn);if(value&&n.textContent!==value)n.textContent=value;});header.querySelectorAll('[data-ui-label-en]').forEach(n=>{const value=ar?n.dataset.uiLabelAr:n.dataset.uiLabelEn;if(value)n.setAttribute('aria-label',value)});const login=account.querySelector('.account-login');if(login)login.textContent=ar?'تسجيل الدخول':'Log in';button.setAttribute('aria-label',ar?(open?'إغلاق القائمة':'فتح القائمة'):(open?'Close navigation':'Open navigation'));header.querySelector('#mainNavbar').setAttribute('aria-label',ar?'التنقل الرئيسي':'Main navigation');}
 function setMenu(value,restore=false){open=Boolean(value&&narrow.matches);menu.hidden=narrow.matches&&!open;button.setAttribute('aria-expanded',String(open));header.classList.toggle('menu-is-open',open);language();if(open){const profile=account.querySelector('#avatarMenu');if(profile)profile.hidden=true;account.querySelector('#avatarMenuButton')?.setAttribute('aria-expanded','false');requestAnimationFrame(()=>menu.querySelector('a,button')?.focus());}if(restore)button.focus();}
 button.addEventListener('click',()=>setMenu(!open));menu.addEventListener('click',e=>{if(e.target.closest('a'))setMenu(false);});document.addEventListener('click',e=>{if(open&&!header.contains(e.target))setMenu(false);});
 document.addEventListener('keydown',e=>{if(!e.defaultPrevented&&e.key==='Escape'&&open)setMenu(false,true);});
 const bar=header.querySelector('.premium-bar'),row=header.querySelector('.premium-nav-inner'),tools=header.querySelector('.premium-tools');
 function layout(){if(narrow.matches)menu.append(account);else bar.insertBefore(account,button);if(small.matches)menu.insertBefore(tools,account);else row.append(tools);}
 const resize=()=>{layout();setMenu(false);};narrow.addEventListener('change',resize);small.addEventListener('change',resize);layout();
 // Keep light navigation legible over the dark campaign film, even when scrolling back.
 const film=document.querySelector('.p01 .story');
 function syncFilm(){
   if(film)header.classList.toggle('over-film',film.getBoundingClientRect().bottom>50);
 }
 function scrollState(){frame=0;syncFilm();const next=scrollY>(scrolled?24:80);if(next!==scrolled){scrolled=next;header.classList.toggle('is-scrolled',scrolled);}}
 const onScroll=()=>{if(!frame)frame=requestAnimationFrame(scrollState);};addEventListener('resize',onScroll);addEventListener('scroll',onScroll,{passive:true});scrollState();
 const locale=new MutationObserver(language);locale.observe(root,{attributes:true,attributeFilter:['lang']});const identity=new MutationObserver(language);identity.observe(account,{childList:true});
 header.querySelector('#publicLanguage')?.addEventListener('click',()=>{const next=arabic()?'en':'ar';root.lang=next;root.dir=next==='ar'?'rtl':'ltr';try{localStorage.setItem('kicks-lang',next)}catch{}language();});
 function ready(){window.KicksAuth?.refreshNavigation();language();setMenu(false);}if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',ready,{once:true});else ready();
 addEventListener('pagehide',e=>{if(e.persisted)return;removeEventListener('resize',onScroll);removeEventListener('scroll',onScroll);cancelAnimationFrame(frame);narrow.removeEventListener('change',resize);small.removeEventListener('change',resize);locale.disconnect();identity.disconnect();});
})();
