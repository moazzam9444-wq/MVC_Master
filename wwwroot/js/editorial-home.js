/* Homepage community presentation. Uses only the existing authorized team catalogue. */
(() => {
 'use strict';
 async function render(){
  const host=document.getElementById('home-team-showcase');if(!host)return;
  const esc=window.KicksStore?.escape;if(!esc)return;
  const role=window.KicksAuth?.current()?.role;
  if(!['player','owner','admin'].includes(role)){
   const allowed=role==='owner'||role==='admin';
   host.innerHTML='<div class="home-empty"><p>Find your people and make matchday happen.</p><a href="'+(allowed?'Pages/OpenGames/open-games.html?mode='+(role==='owner'?'mine':'browse'):'Pages/Teams/teams.html')+'">'+(allowed?'Explore Open Games':'Find your squad')+' <span aria-hidden="true">→</span></a></div>';
   return;
  }
  host.innerHTML='<p class="home-empty" role="status">Loading teams…</p>';host.setAttribute('aria-busy','true');
  try{
   const response=await fetch('/api/teams?Tab=discover&Page=1',{credentials:'same-origin',cache:'no-store'});
   if(!response.ok||response.redirected)throw Error();
   const data=await response.json(),teams=data.items.slice(0,3);
   window.KicksHomeTeamTotal=data.total;
   document.dispatchEvent(new CustomEvent('kicks:home-teams',{detail:{total:data.total}}));
   host.innerHTML=teams.length?teams.map(team=>{
    const safeLogo=/^\/(?!\/)/.test(team.logo||'')||/^data:image\/(png|jpeg|webp);base64,/.test(team.logo||'');
    const logo=safeLogo?'<img src="'+esc(team.logo)+'" width="56" height="64" loading="lazy" alt="">':esc(team.initials||String(team.name||'').slice(0,2));
    const meta=[team.city,typeof team.count==='number'?team.count+(team.count===1?' player':' players'):''].filter(Boolean).join(' / ');
    return '<article class="ed-club"><div class="ed-club-top"><span class="ed-club-shield" dir="auto" aria-hidden="true">'+logo+'</span><span class="ed-club-format">'+esc(team.format||'')+'</span></div><div><h3 dir="auto">'+esc(team.name)+'</h3><p dir="auto">'+esc(meta)+'</p></div><a aria-label="Meet the squad: '+esc(team.name)+'" href="Pages/Teams/teams.html?team='+encodeURIComponent(team.id)+'">Meet the squad <span aria-hidden="true">→</span></a></article>';
   }).join(''):'<p class="home-empty">No teams to show yet. <a href="Pages/Teams/teams.html">Build your team</a></p>';
  }catch{host.innerHTML='<p class="home-empty" role="alert">Teams are temporarily unavailable. <a href="Pages/Teams/teams.html">Open the team directory</a></p>';}
  finally{host.removeAttribute('aria-busy');}
 }
 document.addEventListener('DOMContentLoaded',render,{once:true});
})();
