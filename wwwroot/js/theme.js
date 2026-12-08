/* Apply the existing saved preference synchronously before paint. */
(() => {
  'use strict';
  const system=matchMedia('(prefers-color-scheme: dark)');
  let choice,toggle;
  try{choice=localStorage.getItem('kicks-theme');}catch{}
  if(!['light','dark'].includes(choice))choice=null;
  const theme=()=>choice||(system.matches?'dark':'light');
  function apply(){
    const value=theme();document.documentElement.dataset.theme=value;document.documentElement.style.colorScheme=value;
    if(toggle){const ar=document.documentElement.lang.startsWith('ar');toggle.setAttribute('aria-label',ar?'الوضع الداكن':'Dark mode');toggle.title=ar?(value==='dark'?'التبديل إلى الوضع الفاتح':'التبديل إلى الوضع الداكن'):(value==='dark'?'Switch to light mode':'Switch to dark mode');toggle.setAttribute('aria-checked',String(value==='dark'));toggle.querySelector('.theme-label').textContent=ar?(value==='dark'?'داكن':'فاتح'):(value==='dark'?'Dark':'Light');}
    dispatchEvent(new CustomEvent('kicks-theme-change',{detail:{theme:value}}));
  }
  function set(value){choice=['light','dark'].includes(value)?value:null;try{if(choice)localStorage.setItem('kicks-theme',choice);else localStorage.removeItem('kicks-theme');}catch{}apply();}
  apply();window.KicksTheme={set,get:theme};
  document.addEventListener('DOMContentLoaded',()=>{
    toggle=document.createElement('button');toggle.type='button';toggle.className='theme-toggle ku-theme';toggle.setAttribute('role','switch');
    toggle.innerHTML='<span class="ku-theme-track" aria-hidden="true"><svg class="ku-icon ku-theme-sun" viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/></svg><svg class="ku-icon ku-theme-moon" viewBox="0 0 24 24"><path d="M20 15.4A8.4 8.4 0 0 1 8.6 4a8.4 8.4 0 1 0 11.4 11.4Z"/></svg><span class="ku-theme-thumb"></span></span><span class="theme-label ku-visually-hidden"></span>';
    toggle.addEventListener('click',()=>set(theme()==='dark'?'light':'dark'));
    (document.querySelector('[data-theme-control]')||document.querySelector('#mainNavbar, .dash-top, .auth-top')||document.body).append(toggle);apply();
  },{once:true});
  new MutationObserver(apply).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  system.addEventListener('change',()=>{if(!choice)apply();});
  addEventListener('storage',e=>{if(e.key!=='kicks-theme'&&e.key!==null)return;choice=['light','dark'].includes(e.newValue)?e.newValue:null;apply();});
})();
