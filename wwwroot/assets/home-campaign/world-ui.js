/* Owns only Version B copy, accessible location controls and read-only public listings. */
const section=document.querySelector('.football-world');
const root=document.documentElement;
const places=['teams','challenges','tournaments'];
const routes={teams:'/teams',challenges:'/challenges',tournaments:'/tournaments'};
const words={
 en:{heading:'Your people.\nYour next level.',intro:'Build a squad. Find your rivals.\nMake a run for the title.',illustration:'Select a pitch to explore',overview:'Full campus',flat:'2D view',spatial:'3D view',loading:'Opening the campus…',teams:'Teams',challenges:'Challenges',tournaments:'Tournaments',short_teams:'Build your squad',short_challenges:'Find your rivals',short_tournaments:'Play for the title',place_teams:'Teams',place_challenges:'Challenges',place_tournaments:'Tournaments',chapter_overview:'Football, together',title_overview:'Find your team.',body_overview:'Join a team looking for players, or start one with friends.',chapter_teams:'Teams / Your people',title_teams:'The squad comes first.',body_teams:'Find a local team, meet your teammates and build a squad that keeps coming back.',chapter_challenges:'Challenges / Your rivals',title_challenges:'Same game. New rivals.',body_challenges:'Put your team in the game. Explore open challenges and find the right opposition for your next match.',chapter_tournaments:'Tournaments / Your ambition',title_tournaments:'Make your run.',body_tournaments:'Explore upcoming competitions, check registration requirements and take your team into the tournament.',cta_teams:'Explore teams',cta_challenges:'Explore challenges',cta_tournaments:'Explore tournaments',community:'From the KICKS community',loading_data:'Finding community listings…',unavailable:'Explore the directory for current opportunities.',players:'players',recruiting:'Recruiting',open:'Open challenge',registration:'Registration open',registered:'teams registered',fallback:'The 2D campus is ready. All features and links are available.',map:'Illustrative football campus: training ground, challenge arena and championship stadium',controls:'Choose your football experience',hotspots:'Explore campus locations'},
 ar:{heading:'ناسك.\nوطموحك أكبر.',intro:'كوّن فريقك. لاقِ منافسيك.\nوابدأ مشوارك عاللقب.',illustration:'اختر ملعبًا لاستكشافه',overview:'المجمع كامل',flat:'عرض ثنائي الأبعاد',spatial:'عرض ثلاثي الأبعاد',loading:'جاري تجهيز المجمع…',teams:'الفرق',challenges:'التحديات',tournaments:'البطولات',short_teams:'كوّن فريقك',short_challenges:'لاقِ منافسيك',short_tournaments:'نافس عاللقب',place_teams:'الفرق',place_challenges:'التحديات',place_tournaments:'البطولات',chapter_overview:'كرة القدم بتجمعنا',title_overview:'اعثر على فريقك.',body_overview:'انضم لفريق ناقصه لاعبين أو كوّن فريقك مع أصحابك.',chapter_teams:'الفرق / ناسك',title_teams:'البداية من الفريق.',body_teams:'لاقِ فريق قريب منك، تعرّف على لاعبين وكونوا شلّة بترجع عالملعب كل مرة.',chapter_challenges:'التحديات / منافسيك',title_challenges:'نفس اللعبة. منافس جديد.',body_challenges:'دخّل فريقك جو المنافسة. شوف التحديات المفتوحة ولاقوا المنافس المناسب لمباراتكم الجايّة.',chapter_tournaments:'البطولات / طموحك',title_tournaments:'ابدأ مشوارك عاللقب.',body_tournaments:'اكتشف البطولات الجايّة، راجع شروط التسجيل وخد فريقك لتجربة المنافسة.',cta_teams:'اكتشف الفرق',cta_challenges:'شوف التحديات',cta_tournaments:'اكتشف البطولات',community:'من مجتمع كيكس',loading_data:'جاري تحميل فرص اللعب…',unavailable:'اكتشف الفرص المتاحة في الدليل.',players:'لاعبين',recruiting:'يبحث عن لاعبين',open:'تحدٍ مفتوح',registration:'التسجيل متاح',registered:'فرق مسجّلة',fallback:'العرض ثنائي الأبعاد جاهز. كل الأقسام والروابط متاحة.',map:'مجمع كرة قدم توضيحي: ساحة الفريق وساحة التحدي وملعب البطولة',controls:'اختار تجربتك مع كرة القدم',hotspots:'اكتشف أماكن المجمع'}
};
let selected='overview',api,ready=false,loading=true,flat=false,failed=false,visible=false,disposed=false,booting;
const data=new Map(),requests=new AbortController(),reduced=matchMedia('(prefers-reduced-motion: reduce)');
const canvas=section.querySelector('.fw-canvas'),stage=section.querySelector('.fw-stage'),hotspots=[...section.querySelectorAll('[data-place]')],buttons=[...section.querySelectorAll('[data-select]')];
const w=()=>words[root.lang==='ar'?'ar':'en'];
const still=()=>reduced.matches||document.querySelector('#motion')?.getAttribute('aria-pressed')==='true';
const element=(tag,cls,text)=>{const n=document.createElement(tag);n.className=cls;if(text!=null)n.textContent=text;return n;};
function listings(){
 const live=section.querySelector('.fw-live'),record=data.get(selected==='overview'?'teams':selected),text=w();live.replaceChildren();
 if(loading){live.append(element('p','fw-live-label',text.loading_data));return;}
 if(!record){live.append(element('p','fw-live-label',text.unavailable));return;}
 const key=selected==='overview'?'teams':selected;
 if(key==='teams'&&typeof record.logo==='string'&&record.logo.startsWith('/media/teams/')){const img=element('img','');img.src=record.logo;img.alt='';img.width=img.height=35;img.loading='lazy';live.append(img);}
 const copy=element('div',''),name=element('strong','');name.append(element('bdi','',key==='challenges'?record.host:record.name));
 const PLACE_AR={Amman:'عمّان',Irbid:'إربد',Zarqa:'الزرقاء',Aqaba:'العقبة',Salt:'السلط',Jerash:'جرش',Karak:'الكرك',Madaba:'مادبا',Mafraq:'المفرق',Ajloun:'عجلون',Balqa:'البلقاء',"Ma'an":'معان',Maan:'معان',Tafilah:'الطفيلة',Tafila:'الطفيلة','Residential district':'حي سكني','Town centre':'وسط البلد','University district':'منطقة الجامعة','City centre':'وسط المدينة','Sports city':'المدينة الرياضية'};const place=v=>document.documentElement.lang==='ar'&&PLACE_AR[v]||v;
 const meta=[place(record.city),record.format].filter(Boolean),num=n=>new Intl.NumberFormat(root.lang==='ar'?'ar-JO-u-nu-latn':'en-GB').format(n);
 if(key==='teams')meta.push(num(record.count)+' / '+num(record.capacity)+' '+text.players,...(record.open?[text.recruiting]:[]));
 else {meta.push(new Intl.DateTimeFormat(root.lang==='ar'?'ar-JO-u-nu-latn':'en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'Asia/Amman'}).format(new Date(record.startsAt)));if(key==='challenges')meta.push(text.open);else meta.push(num(record.count)+' / '+num(record.capacity)+' '+text.registered,text.registration);}
 copy.append(element('p','fw-live-label',text.community),name,element('p','',meta.join(' · ')));live.append(copy);
}
// Match each floating marker to the icon in its navigation button.
const leaders=new Map([...section.querySelectorAll('[data-leader]')].map(g=>[g.dataset.leader,g]));
for(const button of hotspots){
 const control=buttons.find(b=>b.dataset.select===button.dataset.place);
 const icon=control.querySelector('svg,.fw-control-vs').cloneNode(true);
 button.querySelector('.fw-pin-dot').replaceWith(icon);
}
function positionLabels(points){
 const width=stage.clientWidth,height=stage.clientHeight;
 for(const button of hotspots){
  const key=button.dataset.place,point=points[key],leader=leaders.get(key);
  const zoomed=ready&&!flat&&!failed&&selected!=='overview';
  const hide=!point||zoomed||(selected!=='overview'&&key!==selected);
  if(hide&&document.activeElement===button){
   buttons.find(b=>b.dataset.select===key).focus({preventScroll:true});
  }
  button.hidden=hide;
  leader.style.display=hide?'none':'';
  if(hide)continue;
  const endX=Math.round(point.x),endY=Math.round(point.y);
  const x=Math.max(24,Math.min(width-24,endX));
  const y=Math.max(25,endY-Math.min(height*.19,width*.14,110));
  button.style.transform='translate('+x+'px,'+y+'px) translate(-50%,-50%)';
  leader.firstElementChild.setAttribute('d','M'+x+' '+y+'L'+endX+' '+endY);
  leader.lastElementChild.setAttribute('cx',endX);
  leader.lastElementChild.setAttribute('cy',endY);
 }
}
function flatLabels(){
 const width=stage.clientWidth,height=stage.clientHeight,scale=Math.min(width/740,height/450);
 const pin=(x,y)=>({x:width/2+(x-520)*scale,y:height/2+(y-182)*scale});
 positionLabels({teams:pin(342,169),challenges:pin(487,85),tournaments:pin(557,245)});
}
function graphicsState(){
 const bounds=stage.getBoundingClientRect();visible=bounds.bottom>0&&bounds.top<innerHeight;
 section.dataset.graphics=failed?'fallback':flat?'flat':ready?'webgl':'loading';
 section.querySelector('[data-graphics-toggle]').textContent=w()[api&&!flat&&!failed?'flat':'spatial'];
 section.querySelector('[data-graphics-toggle]').setAttribute('aria-pressed',String(flat||failed));
 stage.setAttribute('aria-busy',String(!api&&!flat&&!failed));
 if(flat||failed||!ready)flatLabels();api?.setVisible(visible&&!flat&&!failed&&!document.hidden);
}
function wrapTitle(){
 const heading=section.querySelector('#fw-title');heading.setAttribute('aria-label',w().heading.replace(/\n/g,' '));heading.replaceChildren(...w().heading.split('\n').map(text=>{const mask=element('span','fw-title-mask'),line=element('span','fw-title-line',text);mask.append(line);return mask;}));
}
function sync(){
 const text=w();section.querySelectorAll('[data-fw]').forEach(n=>{const key=n.dataset.fw;if(text[key])n.textContent=text[key];});
 section.querySelector('.fw-copy h3').textContent=text['title_'+selected];section.querySelector('.fw-chapter').textContent=text['chapter_'+selected];section.querySelector('.fw-description>p').textContent=text['body_'+selected];
 const action=section.querySelector('.fw-action'),key=selected==='overview'?'teams':selected;action.textContent=text['cta_'+key];action.href=routes[key];
 [...buttons,...hotspots].forEach(n=>n.setAttribute('aria-pressed',String((n.dataset.select||n.dataset.place)===selected)));
 section.querySelector('[data-overview]').setAttribute('aria-pressed',String(selected==='overview'));
 section.querySelector('.fw-controls').setAttribute('aria-label',text.controls);section.querySelector('.fw-hotspots').setAttribute('aria-label',text.hotspots);section.querySelector('#fw-map-title').textContent=text.map;
 wrapTitle();listings();graphicsState();api?.reproject();
}
function select(key,announce=true){
 if(!['overview',...places].includes(key))return;const changed=selected!==key;selected=key;section.dataset.location=key;sync();api?.select(key);
 if(announce)section.querySelector('.fw-status').textContent=w()['title_'+key];
 if(changed&&!still()){const copy=section.querySelector('.fw-dock');copy.getAnimations().forEach(a=>a.cancel());copy.animate([{opacity:.45,transform:'translateY(7px)'},{opacity:1,transform:'translateY(0)'}],{duration:360,easing:'cubic-bezier(.2,.7,.2,1)'});}
}
function fallback(){failed=true;graphicsState();section.querySelector('.fw-status').textContent=w().fallback;}
function project(points){
 if(!flat&&!failed)positionLabels(points);
}
async function boot(){
 if(api||failed||disposed)return;if(booting)return booting;
 booting=(async()=>{try{const module=await import('./world-scene.js?v=3');if(disposed)return;api=module.createFootballWorld({canvas,host:stage,reduced:still(),onProject:project,onSelect:select,onFallback:fallback,onReady(){ready=true;graphicsState();}});api.setTheme(root.dataset.theme==='dark');api.select(selected,true);graphicsState();}catch{fallback();}})();return booting;
}
buttons.forEach((button,i)=>{
 button.addEventListener('click',()=>select(button.dataset.select));
 button.addEventListener('keydown',event=>{let next;if(event.key==='Home')next=0;else if(event.key==='End')next=2;else if(event.key==='ArrowRight')next=(i+(root.dir==='rtl'?2:1))%3;else if(event.key==='ArrowLeft')next=(i+(root.dir==='rtl'?1:2))%3;if(next!=null){event.preventDefault();buttons[next].focus();select(places[next]);}});
});
hotspots.forEach(button=>button.addEventListener('click',()=>select(button.dataset.place)));
section.querySelector('[data-overview]').addEventListener('click',()=>select('overview'));
section.querySelector('[data-graphics-toggle]').addEventListener('click',()=>{if(failed){section.querySelector('.fw-status').textContent=w().fallback;return;}flat=!flat;graphicsState();if(!flat){boot();api?.reproject();}});
const modeObserver=new MutationObserver(motionChange);const motion=document.querySelector('#motion');if(motion)modeObserver.observe(motion,{attributes:true,attributeFilter:['aria-pressed']});
const rootObserver=new MutationObserver(records=>{if(records.some(r=>r.attributeName==='lang'))sync();if(records.some(r=>r.attributeName==='data-theme'))api?.setTheme(root.dataset.theme==='dark');});rootObserver.observe(root,{attributes:true,attributeFilter:['lang','data-theme']});
function motionChange(){section.dataset.still=String(still());api?.setReduced(still());if(still())section.getAnimations({subtree:true}).forEach(animation=>animation.cancel());}
reduced.addEventListener('change',motionChange);motionChange();
const near=new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting)){near.disconnect();if(!flat)boot();}},{rootMargin:'400px 0px'});near.observe(stage);
const observer=new IntersectionObserver(()=>{graphicsState();},{threshold:0});observer.observe(stage);
const sizeObserver=new ResizeObserver(()=>{if(flat||failed||!ready)flatLabels();});sizeObserver.observe(stage);
const visibility=()=>graphicsState();document.addEventListener('visibilitychange',visibility);
window.addEventListener('pagehide',event=>{api?.setVisible(false);if(event.persisted)return;disposed=true;requests.abort();near.disconnect();observer.disconnect();sizeObserver.disconnect();entrance.disconnect();rootObserver.disconnect();modeObserver.disconnect();reduced.removeEventListener('change',motionChange);document.removeEventListener('visibilitychange',visibility);api?.dispose();});
window.addEventListener('pageshow',event=>{if(event.persisted)graphicsState();});
flat=navigator.connection?.saveData===true;sync();
Promise.allSettled(places.map(async key=>{
 const response=await fetch('/api/'+key,{credentials:'same-origin',cache:'no-store',signal:AbortSignal.any([requests.signal,AbortSignal.timeout(8000)])});if(!response.ok||response.redirected)throw Error();const payload=await response.json();
 const record=(Array.isArray(payload.items)?payload.items:[]).find(r=>Number.isSafeInteger(r.id)&&r.id>0&&(key==='teams'?typeof r.name==='string'&&Number.isInteger(r.count)&&Number.isInteger(r.capacity)&&r.count>=0&&r.count<=r.capacity:key==='challenges'?typeof r.host==='string'&&r.status==='Open'&&r.openPosting===true&&Date.parse(r.startsAt)>Date.now():typeof r.name==='string'&&r.status==='Registration Open'&&Number.isInteger(r.count)&&r.count>=0&&Number.isInteger(r.capacity)&&r.count<r.capacity&&Date.parse(r.startsAt)>Date.now()));if(record)data.set(key,record);
})).finally(()=>{loading=false;if(!disposed)listings();});

// Two finite viewport-triggered beats; all content stays visible before and after motion.
const entrance=new IntersectionObserver(entries=>{
 for(const entry of entries){if(!entry.isIntersecting)continue;entrance.unobserve(entry.target);if(still())continue;
 if(entry.target.classList.contains('fw-heading')){
  section.querySelectorAll('.fw-intake path').forEach((path,index)=>{const length=path.getTotalLength();path.animate([{strokeDasharray:length,strokeDashoffset:length},{strokeDasharray:length,strokeDashoffset:0}],{duration:1000,delay:index*100,easing:'cubic-bezier(.2,.7,.2,1)'});});
  section.querySelectorAll('.fw-title-line').forEach((line,index)=>line.animate([{transform:'translateY(108%)'},{transform:'translateY(0)'}],{duration:780,delay:120+index*90,easing:'cubic-bezier(.16,1,.3,1)'}));
 }else{
  stage.animate([{clipPath:'inset(9% 0 16% 0)',transform:'translateY(18px)'},{clipPath:'inset(0% 0 0% 0)',transform:'translateY(0)'}],{duration:950,easing:'cubic-bezier(.16,1,.3,1)'});
 }
 }
},{threshold:.12});
entrance.observe(section.querySelector('.fw-heading'));entrance.observe(stage);

// Keyboard entry reveals the selected location immediately during entrance motion.
section.addEventListener('focusin',()=>{section.getAnimations({subtree:true}).forEach(animation=>animation.cancel());});
