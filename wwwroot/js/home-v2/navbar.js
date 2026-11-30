/* Enhance the rendered navigation. Shared account and theme contracts stay intact. */
(() => {
 'use strict';
 const header=document.querySelector('.kx-home #site-header');if(!header)return;
 const menu=header.querySelector('#mobile-menu'),toggle=header.querySelector('#menu-toggle'),groups=[...header.querySelectorAll('.home-nav-group')],mobile=matchMedia('(max-width:899px)');
 let drawer=false,intent;
 function closeGroups(){groups.forEach(g=>{g.querySelector('button').setAttribute('aria-expanded','false');g.querySelector('.home-dropdown').hidden=!mobile.matches;});}
 function openGroup(g,focus=false){clearTimeout(intent);closeGroups();g.querySelector('button').setAttribute('aria-expanded','true');g.querySelector('.home-dropdown').hidden=false;if(focus)g.querySelector('a').focus();}
 function setDrawer(open,restore=false){
  drawer=open&&mobile.matches;menu.hidden=mobile.matches&&!drawer;header.classList.toggle('drawer-open',drawer);document.body.classList.toggle('home-drawer-open',drawer);
  toggle.setAttribute('aria-expanded',String(drawer));toggle.setAttribute('aria-label',drawer?'Close menu':'Open menu');toggle.querySelector('.home-toggle-label').textContent=drawer?'Close':'Menu';
  document.querySelectorAll('main,footer').forEach(el=>el.inert=drawer);closeGroups();
  if(drawer)menu.querySelector('a').focus();else if(restore)toggle.focus();dispatchEvent(new CustomEvent('kicks-navigation-change',{detail:{open:drawer}}));
 }
 for(const g of groups){const btn=g.querySelector('button');
  btn.onclick=()=>btn.getAttribute('aria-expanded')==='true'?closeGroups():openGroup(g);
  btn.onkeydown=e=>{if(['ArrowDown','ArrowUp'].includes(e.key)){e.preventDefault();openGroup(g,true);if(e.key==='ArrowUp')g.querySelector('a:last-child').focus();}};
  g.onpointerenter=()=>{clearTimeout(intent);if(!mobile.matches)intent=setTimeout(()=>openGroup(g),80);};
  g.onpointerleave=()=>{clearTimeout(intent);if(!mobile.matches)intent=setTimeout(()=>{if(!g.contains(document.activeElement))closeGroups();},160);};
  g.addEventListener('focusout',()=>setTimeout(()=>{if(!mobile.matches&&!groups.some(node=>node.contains(document.activeElement)))closeGroups();},0));
 }
 toggle.onclick=()=>setDrawer(!drawer);
 header.addEventListener('keydown',e=>{
  const g=e.target.closest('.home-nav-group');
  if(g&&e.target.matches('a')&&['ArrowDown','ArrowUp'].includes(e.key)){e.preventDefault();const links=[...g.querySelectorAll('a')],i=links.indexOf(e.target);links[(i+(e.key==='ArrowDown'?1:links.length-1))%links.length].focus();}
  if(['ArrowLeft','ArrowRight'].includes(e.key)&&e.target.matches('.home-nav-group>button')){e.preventDefault();const items=groups.map(g=>g.querySelector('button')),i=items.indexOf(e.target);items[(i+(e.key==='ArrowRight'?1:items.length-1))%items.length].focus();}
  if(e.key==='Escape'){if(document.querySelector('#avatarMenu:not([hidden])'))return;clearTimeout(intent);if(drawer)setDrawer(false,true);else if(g){closeGroups();g.querySelector('button').focus();}}
  if(e.key==='Tab'&&drawer){const items=[...header.querySelectorAll('a,button')].filter(el=>el.getClientRects().length&&!el.closest('[hidden]'));if(e.shiftKey&&document.activeElement===items[0]){e.preventDefault();items.at(-1).focus();}else if(!e.shiftKey&&document.activeElement===items.at(-1)){e.preventDefault();items[0].focus();}}
 });
 document.addEventListener('click',e=>{if(!header.contains(e.target)){clearTimeout(intent);closeGroups();}});
 menu.addEventListener('click',e=>{if(drawer&&e.target.closest('a'))setDrawer(false);});
 function scroll(){header.classList.toggle('home-nav-scrolled',scrollY>40);}addEventListener('scroll',scroll,{passive:true});scroll();mobile.addEventListener('change',()=>setDrawer(false));setDrawer(false);
 for(const a of header.querySelectorAll('a'))if(new URL(a.href).pathname===location.pathname)a.setAttribute('aria-current','page');
 if(!['player','owner','admin'].includes(window.KicksAuth?.current()?.role)){const teams=header.querySelector('a[href="Pages/Teams/teams.html"]');if(teams)teams.href='Pages/Teams/explore.html';}
 function labels(){header.querySelectorAll('.avatar-button span,.avatar-menu strong,.avatar-menu small').forEach(el=>el.dir='auto');const theme=header.querySelector('.theme-toggle');if(theme)theme.setAttribute('aria-label','Switch to '+(document.documentElement.dataset.theme==='dark'?'light':'dark')+' theme');header.querySelectorAll('.account-login').forEach(a=>{if(a.textContent!=='Log in')a.textContent='Log in';});const logout=header.querySelector('#logoutAccount');if(logout)logout.textContent='Log out';header.querySelectorAll('.avatar-button img').forEach(img=>{img.width=36;img.height=36;});}
 new MutationObserver(labels).observe(document.querySelector('#navbarAccount'),{childList:true});document.addEventListener('DOMContentLoaded',labels,{once:true});addEventListener('kicks-theme-change',labels);
})();

