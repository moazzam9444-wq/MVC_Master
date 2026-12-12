(() => {
 'use strict';
 const section=document.querySelector('.competition');if(!section)return;
 const root=document.documentElement,acts=['teams','challenges','tournaments'];
 const tabs=Array.from(section.querySelectorAll('[role=tab]')),live=section.querySelector('.cp-live');
 const copy={
 en:{heading:'Your squad.\nA bigger game.',intro:'Build your squad. Challenge your rivals.\nCompete for the title.',tab_teams:'Build your squad',tab_challenges:'Face your rivals',tab_tournaments:'Play for the title',feature_teams:'Teams',feature_challenges:'Challenges',feature_tournaments:'Tournaments',title_teams:'Find your people.',title_challenges:'Make it a rivalry.',title_tournaments:'Play for the title.',body_teams:'Find teammates, build your squad and keep your football together.',body_challenges:'Find an opponent, arrange your next match and take your team onto the pitch.',body_tournaments:'Explore competitions, check the entry requirements and follow your team’s progress.',cta_teams:'Explore teams',cta_challenges:'Explore challenges',cta_tournaments:'Explore tournaments',illustration:'Illustrative formation',quarter:'Quarter-finals',semi:'Semi-finals',final:'Final',loading:'Finding community listings…',unavailable:'Open the directory to explore the community.',community:'From the KICKS community',players:'players',open:'Open challenge',registration:'Registration open',recruiting:'Recruiting',joined:'teams registered',label_teams:'Illustrative formation',label_challenges:'Illustrative matchup',label_tournaments:'Illustrative knockout route',nav:'Your competitive journey'},
 ar:{heading:'فريقك.\nوالطموح أكبر.',intro:'كوّن فريقك. تحدّى منافسيك.\nونافس عاللقب.',tab_teams:'كوّن فريقك',tab_challenges:'تحدّى منافسيك',tab_tournaments:'نافس عاللقب',feature_teams:'الفرق',feature_challenges:'التحديات',feature_tournaments:'البطولات',title_teams:'لاقِ ناسك.',title_challenges:'خصم جديد. حماس أكبر.',title_tournaments:'الطموح عاللقب.',body_teams:'لاقِ لاعبين، كوّن فريقك وخلّي شلتك مكملة عالملعب.',body_challenges:'لاقِ منافس لفريقك، رتّبوا المباراة وانزلوا عالملعب.',body_tournaments:'اكتشف البطولات، راجع شروط المشاركة وتابع مشوار فريقك.',cta_teams:'اكتشف الفرق',cta_challenges:'شوف التحديات',cta_tournaments:'اكتشف البطولات',illustration:'تشكيلة توضيحية',quarter:'ربع النهائي',semi:'نصف النهائي',final:'النهائي',loading:'جاري تحميل آخر فرص اللعب…',unavailable:'افتح الدليل واكتشف مجتمع كيكس.',community:'من مجتمع كيكس',players:'لاعبين',open:'تحدٍ مفتوح',registration:'التسجيل متاح',recruiting:'يبحث عن لاعبين',joined:'فرق مسجّلة',label_teams:'تشكيلة توضيحية',label_challenges:'مواجهة توضيحية',label_tournaments:'مسار بطولة توضيحي',nav:'مشوار فريقك التنافسي'}
 };
 const data=new Map();let selected='teams',loading=true;
 const ar=()=>root.lang==='ar',words=()=>copy[ar()?'ar':'en'];
 const number=n=>new Intl.NumberFormat(ar()?'ar-JO':'en-GB').format(n);
 const date=s=>new Intl.DateTimeFormat(ar()?'ar-JO':'en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'Asia/Amman'}).format(new Date(s));
 const node=(tag,cls,text)=>{const n=document.createElement(tag);n.className=cls;if(text!=null)n.textContent=text;return n;};
 function listing() {
  live.replaceChildren();const record=data.get(selected);const w=words();
  live.append(node('p','cp-live-label',loading?w.loading:w.community));
  if(loading)return;
  if(!record){live.append(node('p','cp-live-label',w.unavailable));return;}
  const row=node('div','cp-listing'),text=node('div','');
  if(selected==='teams'&&typeof record.logo==='string'&&record.logo.startsWith('/media/teams/')) {const image=node('img','');image.src=record.logo;image.alt='';image.width=image.height=42;image.loading='lazy';row.append(image);}
  const title=node('h4',''),name=selected==='challenges'?record.host:record.name;
  title.append(node('bdi','',name));
  const meta=[];
  if(record.city)meta.push(record.city);
  if(record.format)meta.push(record.format);
  if(selected==='teams')meta.push(number(record.count)+' / '+number(record.capacity)+' '+w.players,...(record.open?[w.recruiting]:[]));
  else if(selected==='challenges')meta.push(date(record.startsAt),w.open);
  else meta.push(date(record.startsAt),number(record.count)+' / '+number(record.capacity)+' '+w.joined,w.registration);
  text.append(title,node('p','',meta.join(' · ')));row.append(text);live.append(row);
 }
 function translate() {
  const w=words();section.querySelectorAll('[data-cp]').forEach(n=>n.textContent=w[n.dataset.cp]||'');
  section.querySelector('.cp-tabs').setAttribute('aria-label',w.nav);
  section.querySelector('.cp-art-note').textContent=w['label_'+selected];listing();
  section.dispatchEvent(new Event('competition:locale'));
 }
 function activate(key,focus=false) {
  if(!acts.includes(key))return;const previous=selected;selected=key;section.dataset.act=key;
  section.querySelector('.cp-core').setAttribute('r',key==='teams'?170:key==='challenges'?118:98);
  tabs.forEach(tab=>{const on=tab.dataset.act===key;tab.setAttribute('aria-selected',String(on));tab.tabIndex=on?0:-1;if(on&&focus)tab.focus();});
  acts.forEach(act=>{section.querySelector('#cp-panel-'+act).hidden=act!==key;});
  section.querySelector('.cp-art-note').textContent=words()['label_'+key];listing();
  if(previous!==key)section.dispatchEvent(new CustomEvent('competition:act',{detail:{key,previous}}));
 }
 tabs.forEach((tab,index)=>{
  tab.addEventListener('click',()=>activate(tab.dataset.act));
  tab.addEventListener('keydown',event=>{
   let next;if(event.key==='Home')next=0;else if(event.key==='End')next=2;
   else if(event.key==='ArrowRight')next=(index+(ar()?2:1))%3;
   else if(event.key==='ArrowLeft')next=(index+(ar()?1:2))%3;
   if(next!=null){event.preventDefault();activate(acts[next],true);}
  });
 });
 new MutationObserver(translate).observe(root,{attributes:true,attributeFilter:['lang']});
 translate();activate(selected);
 Promise.allSettled(acts.map(async key=>{
  const response=await fetch('/api/'+key,{credentials:'same-origin',cache:'no-store',signal:AbortSignal.timeout(8000)});
  if(!response.ok||response.redirected)throw Error();const result=await response.json();
  const candidates=Array.isArray(result.items)?result.items:[];
  const found=candidates.find(r=>Number.isSafeInteger(r.id)&&r.id>0&&(
   key==='teams'?typeof r.name==='string'&&Number.isInteger(r.count)&&Number.isInteger(r.capacity)&&r.count>=0&&r.count<=r.capacity:
   key==='challenges'?typeof r.host==='string'&&r.status==='Open'&&r.openPosting===true&&Date.parse(r.startsAt)>Date.now():
   typeof r.name==='string'&&r.status==='Registration Open'&&Number.isInteger(r.count)&&Number.isInteger(r.capacity)&&r.count<r.capacity&&Date.parse(r.startsAt)>Date.now()));
  if(found)data.set(key,found);
 })).finally(()=>{loading=false;listing();});
})();
