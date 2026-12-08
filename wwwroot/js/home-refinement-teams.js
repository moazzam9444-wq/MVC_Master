/* Homepage community presentation. Uses the public team catalogue. */
(() => {
 'use strict';
 async function render(){
  const host=document.getElementById('home-team-showcase');if(!host)return;
  const esc=window.KicksStore?.escape;if(!esc)return;
  function emptyTeam(){
   return '<div class="home-empty team-empty"><span class="team-empty-mark" aria-hidden="true"></span><div><h3>Your squad starts here.</h3><p>Create a team or explore the community to find your next teammates.</p></div><a href="Pages/Teams/teams.html">Build your team <span aria-hidden="true">→</span></a></div>';
  }
  host.innerHTML='<p class="home-empty" role="status">Loading teams…</p>';host.setAttribute('aria-busy','true');
  try{
   const response=await fetch('/api/teams?Tab=discover&Page=1',{credentials:'same-origin',cache:'no-store'});
   if(!response.ok||response.redirected)throw Error();
   const data=await response.json(),teams=data.items.slice(0,6);
   window.KicksHomeTeamTotal=data.total;
   host.innerHTML=teams.length?teams.map(team=>window.KicksHomeCards.team(team)).join(''):emptyTeam();
   document.dispatchEvent(new CustomEvent('kicks:home-teams',{detail:{total:data.total}}));
  }catch{host.innerHTML='<p class="home-empty" role="alert">Teams are temporarily unavailable. <a href="Pages/Teams/teams.html">Open the team directory</a></p>';}
  finally{host.removeAttribute('aria-busy');}
 }
 document.addEventListener('DOMContentLoaded',render,{once:true});
})();
