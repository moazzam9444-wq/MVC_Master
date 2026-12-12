/* A personal KICKS monogram, generated locally; stored account photos are never rewritten. */
(() => {
  'use strict';
  const escape = value => value.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
  function url(name) {
    const words=String(name||'KICKS').trim().split(/\s+/).filter(Boolean);
    // Arabic names: skip the article "ال" (رامي العبدلي → ر ع).
    const letters=words.slice(0,2).map(w=>w.replace(/^ال(?=\S{2,})/,'')).map(w=>typeof Intl.Segmenter==='function'?[...new Intl.Segmenter(undefined,{granularity:'grapheme'}).segment(w)][0].segment:Array.from(w)[0]).join(' ').toLocaleUpperCase()||'K';
    const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="160" height="160" viewBox="0 0 160 160"><defs><clipPath id="round"><circle cx="80" cy="80" r="79"/></clipPath></defs><g clip-path="url(#round)"><path fill="#142438" d="M0 0h160v160H0z"/><path fill="#1E344B" d="M116 0h44v160H71z"/><path fill="none" stroke="#B5FF36" stroke-opacity=".36" d="m130-5-50 170"/><path fill="#B5FF36" d="m28 49 9-5-20 66-7 5z"/><text x="86" y="84" dominant-baseline="middle" text-anchor="middle" fill="#F4F7FB" font-family="Arial,sans-serif" font-size="${words.length>1?46:60}" font-weight="700">${escape(letters)}</text><circle cx="80" cy="80" r="77" fill="none" stroke="#D8E5F1" stroke-opacity=".16" stroke-width="2"/></g></svg>`;
    return 'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg);
  }
  globalThis.KicksAvatar={url};
  const selector='.ku-avatar,.profile-view-avatar,.owner-profile-avatar,#ownerProfilePhotoPreview,.profile-avatar-editor img,.avatar-link img,#sidebarProfile img';
  function fallback(img) {
    if (!(img instanceof HTMLImageElement)||!img.matches(selector)||img.src.startsWith('data:image/svg+xml'))return;
    const group=img.closest('.ku-profile,.ku-menu-heading,.avatar-link,.profile-view-heading,.profile-avatar-editor,.owner-profile-identity');
    const name=img.dataset?.avatarName||group?.querySelector('strong,h2')?.textContent?.trim()||img.alt||'KICKS';
    img.src=url(name);
  }
  document.addEventListener('error',e=>fallback(e.target),true);
  function scan(scope=document){scope.querySelectorAll(selector).forEach(img=>{if(img instanceof HTMLImageElement&&(/\/assets\/images\/avatar\.svg(?:[?#]|$)/.test(img.src)||img.complete&&!img.naturalWidth))fallback(img);});}
  function start(){scan();new MutationObserver(records=>{for(const r of records)for(const node of r.addedNodes)if(node.nodeType===1){if(node.matches(selector))fallbackIfDefault(node);scan(node);}}).observe(document.body,{childList:true,subtree:true});}
  function fallbackIfDefault(img){if(/\/assets\/images\/avatar\.svg(?:[?#]|$)/.test(img.src)||img.complete&&!img.naturalWidth)fallback(img);}
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})();
