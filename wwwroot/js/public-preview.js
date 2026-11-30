/* Explicit loopback-only visual fixtures. Never seeds a database or impersonates a user. */
(() => {
 'use strict';
 if (!['localhost','127.0.0.1','[::1]'].includes(location.hostname)) return;
 const key='kicks.public.preview', query=new URLSearchParams(location.search);
 let enabled=query.get('preview')==='1';
 try { if(query.get('preview')==='0')sessionStorage.removeItem(key);else if(enabled)sessionStorage.setItem(key,'1');enabled=query.get('preview')!=='0'&&(enabled||sessionStorage.getItem(key)==='1'); } catch {}
 if(!enabled)return;
 const image='/assets/home-refinement/kicks-night-stadium-v2.webp';
 const start=day=>new Date(Date.now()+(day+2)*86400000).toISOString();
 const end=day=>new Date(Date.parse(start(day))+3600000).toISOString();
 const names=['Demo · Amman Sports Ground','Demo · Khalda Night Pitch','Demo · Irbid Football Arena'];
 const formats=['5v5','7v7','6v6'];
 const fields=names.map((name,i)=>({id:990001+i,name,city:i===2?'Irbid':'Amman',area:['Abdoun','Khalda','University district'][i],description:'Temporary visual sample for KICKS. This is an illustrative venue, not an actual listing or offer.',type:formats[i],format:formats[i],price:[25,35,30][i],rating:[4.7,4.9,4.6][i],isArchived:false,photo:image,images:[image],amenities:[{id:1,name:'Floodlights'},{id:2,name:'Parking'},{id:3,name:'Changing rooms'}]}));
 const teams=['Demo · Amman United','Demo · City Rovers','Demo · Night Owls','Demo · Irbid Falcons'].map((name,i)=>({id:990101+i,name,city:i===3?'Irbid':'Amman',area:i===3?'University district':'Amman',level:['All levels','Intermediate','Competitive','All levels'][i],format:'7v7',capacity:14,count:[8,12,10,9][i],initials:['AU','CR','NO','IF'][i],color:'green',logo:'',bio:'Illustrative squad for the local design preview. No real team or membership is represented.',schedule:'Weekly evening football',captain:'Demo captain',open:true,isCaptain:false,isMember:false,positions:['Midfielder','Defender'],requests:[],members:Array.from({length:[8,12,10,9][i]},(_,n)=>({name:'Demo player '+(n+1),position:n?'Midfielder':'Goalkeeper',role:n?'Member':'Captain'}))}));
 const games=['Demo · Evening kick-off','Demo · Friday football','Demo · Weekend match'].map((title,i)=>({id:990201+i,title,fieldId:fields[i].id,field:fields[i].name,city:fields[i].city,image,format:formats[i],startsAt:start(i),endsAt:end(i),durationMinutes:60,status:i===1?'Full':'Open',count:[7,14,10][i],capacity:[10,14,12][i],level:['All levels','Intermediate','All levels'][i],canJoin:i!==1,canLeave:false,canManage:false,isOwner:false,joined:false,participants:[]}));
 const challenges=teams.slice(0,3).map((t,i)=>({id:990301+i,host:t.name,target:teams[(i+1)%4].name,field:fields[i].name,fieldId:fields[i].id,city:fields[i].city,format:'7v7',startsAt:start(i+2),endsAt:end(i+2),durationMinutes:60,status:['Pending','Accepted','Expired'][i],reserved:i===1,readOnly:true,canRespond:false,canWithdraw:false,note:'Temporary design sample only.',quotedPrice:null}));
 const cups=['Demo · KICKS Community Cup','Demo · Weekend Football Cup','Demo · City Seven-a-side'].map((name,i)=>({id:990401+i,name,fieldId:fields[i].id,field:fields[i].name,image,city:fields[i].city,format:'7v7',status:'Registration open',startsAt:start(i+6),endsAt:end(i+7),registrationOpensAt:start(0),registrationClosesAt:start(5),entryFee:[0,15,20][i],payment:'Visual preview only — no payment',prize:'Illustrative competition',description:'Temporary tournament sample to preview the layout, registered teams, fixtures and standings. No actual event or reservation exists.',organizer:'Demo organiser',count:4,capacity:8,matchDurationMinutes:60,canRegister:false,canWithdraw:false,canManage:false,canGenerate:false,entries:teams.map((t,n)=>({id:990501+n,team:t.name,status:'Registered',rosterCount:t.count})),matches:[0,1,2].map((n)=>({id:990601+n,matchNumber:n+1,roundNumber:n===2?2:1,status:'Draft',startsAt:null,endsAt:null,homeScore:null,awayScore:null,homePenalties:null,slots:n===2?[{team:null,sourceMatchId:990601},{team:null,sourceMatchId:990602}]:[{team:teams[n*2].name},{team:teams[n*2+1].name}],canSchedule:false,canResult:false,canCancel:false})),standings:teams.map((t,n)=>({registrationId:990501+n,team:t.name,played:0,wins:0,draws:0,losses:0,goalsFor:0,goalsAgainst:0,goalDifference:0,points:0}))}));
 const response=(data,status=200)=>Promise.resolve(new Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json'}}));
 const original=window.fetch.bind(window);
 function list(items,url,size=12){
  const value=k=>url.searchParams.get(k)||url.searchParams.get(k.toLowerCase())||'';
  let selected=items.filter(x=>(!value('Search')||JSON.stringify([x.name,x.title,x.host,x.target,x.city]).toLowerCase().includes(value('Search').toLowerCase()))&&(!value('City')||x.city===value('City'))&&(!value('Format')||(x.type||x.format)===value('Format'))&&(!value('Min')||x.price>=Number(value('Min')))&&(!value('Max')||x.price<=Number(value('Max'))));
  if(value('Sort').includes('price'))selected.sort((a,b)=>value('Sort').includes('desc')?b.price-a.price:a.price-b.price);
  const total=selected.length,page=Math.min(Math.max(1,Number(value('Page'))||1),Math.max(1,Math.ceil(total/size)));
  return {items:selected.slice((page-1)*size,page*size),total,page,pageSize:size,myTeam:null,pendingRequests:0,ownTeam:null,readOnly:true};
 }
 window.fetch=(input,init={})=>{
  const url=new URL(input instanceof Request?input.url:String(input),location.href);
  if(url.origin!==location.origin)return original(input,init);
  const method=(init.method||(input instanceof Request?input.method:'GET')).toUpperCase();
  if(!['GET','HEAD'].includes(method)||/^\/(bookings|payments|teams|challenges|games|tournaments)\//.test(url.pathname))return response({message:'Visual preview only. Turn off preview to perform real actions.'},409);
  if(url.pathname==='/api/field-cities')return response(['Amman','Irbid']);
  if(/^\/api\/fields\/\d+\/availability$/.test(url.pathname)){
   const duration=Number(url.searchParams.get('durationMinutes'))||60,field=fields.find(f=>f.id===Number(url.pathname.split('/')[3]))||fields[0];
   return response({price:field.price*duration/60,durationMinutes:duration,slots:Array.from({length:11-duration/60},(_,i)=>({hour:13+i,time:`${13+i}:00 – ${13+i+duration/60}:00`,available:![1,4,7].includes(i)}))});
  }
  const match=url.pathname.match(/^\/api\/(fields|teams|games|challenges|tournaments)(?:\/(\d+))?$/);
  if(match){const items={fields,teams,games,challenges,tournaments:cups}[match[1]];return response(match[2]?(items.find(x=>x.id===Number(match[2]))||items[0]):list(items,url));}
  return original(input,init);
 };
 function ready(){
  document.body.dataset.publicPreview='true';
  // Make preview URLs portable between tabs and browsers without global storage.
  const currentUrl=new URL(location.href);
  if(currentUrl.searchParams.get('preview')!=='1'){currentUrl.searchParams.set('preview','1');history.replaceState(history.state,'',currentUrl.href);}
  function previewLinks(){
   document.querySelectorAll('a[href]').forEach(link=>{
    const raw=link.getAttribute('href');if(!raw||raw.startsWith('#')||link.hasAttribute('download'))return;
    let url;try{url=new URL(raw,location.href);}catch{return;}
    if(url.origin!==location.origin||!(/^\/Pages\//i.test(url.pathname)||url.pathname==='/index.html'||url.pathname==='/')||/\/Pages\/Dashboard\//i.test(url.pathname)||url.searchParams.get('preview')==='0'||url.searchParams.get('preview')==='1')return;
    url.searchParams.set('preview','1');link.href=url.href;
   });
  }
  previewLinks();
  const linkObserver=new MutationObserver(previewLinks);linkObserver.observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['href']});
  addEventListener('pagehide',()=>linkObserver.disconnect(),{once:true});

  const bar=document.createElement('aside');bar.className='public-preview-banner';bar.setAttribute('aria-label','Temporary design preview');
  bar.innerHTML='<div><strong>معاينة ببيانات تجريبية</strong><span>الأسماء والأرقام والصور للعرض فقط. لا يتم حفظ حجوزات أو حسابات أو مدفوعات.</span></div><button type="button">إيقاف المعاينة</button><p role="status" aria-live="polite"></p>';
  const header=document.getElementById('site-header');if(header)header.after(bar);else document.body.prepend(bar);
  bar.querySelector('button').onclick=()=>{try{sessionStorage.removeItem(key);}catch{}const url=new URL(location.href);url.searchParams.set('preview','0');url.searchParams.delete('team');if(url.pathname.includes('field-details'))url.pathname='/Pages/Fields/fields.html';if(url.pathname.includes('game-details'))url.pathname='/Pages/OpenGames/open-games.html';if(url.pathname.includes('tournament-details'))url.pathname='/Pages/Tournaments/tournaments.html';url.searchParams.delete('id');location.assign(url.href);};
  document.addEventListener('submit',event=>{if(event.target.matches('#filterForm,#filters,#actFilters,#tuFilters'))return;event.preventDefault();event.stopImmediatePropagation();bar.querySelector('[role=status]').textContent='هذه معاينة فقط. أوقف المعاينة لتنفيذ عمليات حقيقية.';},true);
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',ready,{once:true});else ready();
})();
