(() => {
  'use strict';
  const root=document.documentElement;
  const section=document.querySelector('.grounds');
  const content=section.querySelector('#grounds-content');
  const status=section.querySelector('.grounds-status');
  const reduced=matchMedia('(prefers-reduced-motion:reduce)');
  const motion=document.querySelector('#motion');
  const requested=new URLSearchParams(location.search).get('ground');
  const concept=['journal','campaign'].includes(requested)?requested:'index';
  section.dataset.concept=concept;
  const text={
    en:{title:'Good games\nstart here.',all:'View all fields',open:'Explore open games',loading:'Loading fields…',empty:'No fields are available right now.',error:'Fields could not be loaded. Try the field directory.',choose:'Choose your ground',view:'Book this pitch',currency:'JOD',hour:'/ hour',rating:'out of 5',photo:'Football pitch at'},
    ar:{title:'اللعبة الحلوة\nبتبدأ هون.',all:'شوف كل الملاعب',open:'شوف المباريات المفتوحة',loading:'جاري تحميل الملاعب…',empty:'ما في ملاعب متاحة حاليًا.',error:'تعذّر تحميل الملاعب. جرّب دليل الملاعب.',choose:'اختار ملعبك',view:'احجز هالملعب',currency:'د.أ',hour:'/ ساعة',rating:'من 5',photo:'ملعب كرة قدم'}
  };
  text.en.kicker='Featured fields';
  text.ar.kicker='ملاعب مميزة';
  let data=[],selected=0,state='loading',animation;
  const ar=()=>root.lang==='ar';
  const PLACE_AR={Amman:'عمّان',Irbid:'إربد',Zarqa:'الزرقاء',Aqaba:'العقبة',Salt:'السلط',Jerash:'جرش',Karak:'الكرك',Madaba:'مادبا',Mafraq:'المفرق',Ajloun:'عجلون',Balqa:'البلقاء',"Ma'an":'معان',Maan:'معان',Tafilah:'الطفيلة',Tafila:'الطفيلة','Residential district':'حي سكني','Town centre':'وسط البلد','University district':'منطقة الجامعة','City centre':'وسط المدينة','Sports city':'المدينة الرياضية'};const place=v=>document.documentElement.lang==='ar'&&PLACE_AR[v]||v;
  const copy=()=>text[ar()?'ar':'en'];
  const still=()=>reduced.matches||motion?.getAttribute('aria-pressed')==='true';
  function element(tag,className,value){
    const node=document.createElement(tag);
    if(className)node.className=className;
    if(value!==undefined)node.textContent=value;
    return node;
  }
  function starIcon(){
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
    svg.setAttribute('viewBox','0 0 32 32');svg.setAttribute('aria-hidden','true');
    const path=document.createElementNS(svg.namespaceURI,'path');
    path.setAttribute('d','m16 2 4.3 8.7 9.7 1.4-7 6.8 1.7 9.7L16 24l-8.7 4.6L9 19l-7-6.8 9.7-1.4Z');svg.append(path);
    return svg;
  }
  function name(field){
    const parts=field.name.split('|').map(value=>value.trim());
    return parts.length===2?parts[ar()?0:1]:field.name;
  }
  function photo(field){
    const sources=[field.photo,...(Array.isArray(field.images)?field.images:[])];
    const found=sources.find(value=>typeof value==='string'&&value.startsWith('/media/fields/'));
    return found||([1,2,3,4].includes(Number(field.image))?'/assets/images/field'+Number(field.image)+'.jpg':null);
  }
  function image(field){
    const node=element('img');
    const source=photo(field);
    const fallback=()=>{node.src='/assets/images/fields-island.svg';node.className='ground-placeholder';};
    if(source)node.src=source;else fallback();
    node.alt=copy().photo+' '+name(field);node.width=1400;node.height=1050;
    node.loading='lazy';node.decoding='async';
    node.addEventListener('error',fallback,{once:true});
    return node;
  }
  function rating(field){
    const node=element('span','ground-rating');
    if(Number.isFinite(field.rating)){
      node.append(starIcon(),document.createTextNode(new Intl.NumberFormat(ar()?'ar-JO-u-nu-latn':'en-GB',{maximumFractionDigits:1}).format(field.rating)));
      node.setAttribute('aria-label',field.rating+' '+copy().rating);
    }
    return node;
  }
  function price(field){
    const line=element('span','ground-price');
    const value=element('strong','',new Intl.NumberFormat(ar()?'ar-JO-u-nu-latn':'en-GB',{maximumFractionDigits:2}).format(field.price));
    const units=element('span','ground-units');
    units.append(element('b','',copy().currency),element('small','',copy().hour));
    line.append(value,units);return line;
  }
  function link(field){
    const node=element('a','ground-action ff-action k-control k-primary');
    node.href='/Pages/Fields/field-details.html?id='+encodeURIComponent(field.id);
    node.setAttribute('aria-label',copy().view+' — '+name(field));
    node.textContent=copy().view;return node;
  }
  function caption(field){
    const line=element('figcaption','ground-caption');
    const city=element('span','',[field.city,field.area].filter(Boolean).map(place).join(' · '));city.dir='auto';
    const title=element('strong','',name(field));title.dir='auto';
    const details=element('span','ground-location');
    details.append(city,element('bdi','',field.type||''));
    line.append(title,details);
    return line;
  }
  // Floodlit lineup: the fields stand side by side; the chosen one opens wide with its details.
  const AMENITY={Floodlights:['كشافات','M12 3v3M5.6 5.6l2.1 2.1M3 12h3m12 0h3m-2.6-6.4-2.1 2.1M8 16a4 4 0 1 1 8 0v3H8z'],Parking:['موقف سيارات','M6 21V4h7a5 5 0 0 1 0 10H6'],'Changing rooms':['غرف تبديل','M9 4h6l4 3-2 4-2-1v10H9V10l-2 1-2-4z'],Showers:['دشات','M5 20V9a6 6 0 0 1 12 0M14 9h6M15 13v1m3-1v1m-1.5 3v1'],Seating:['مقاعد','M5 11h14M6 11V6h12v5M7 11v9m10-9v9'],Water:['مياه','M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z']};
  function amenityIcon(d){
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
    svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');
    const path=document.createElementNS(svg.namespaceURI,'path');path.setAttribute('d',d);svg.append(path);return svg;
  }
  function amenities(field){
    const list=element('ul','ff-amenities');
    (Array.isArray(field.amenities)?field.amenities:[]).slice(0,4).forEach(a=>{
      const known=AMENITY[a?.name];if(!a?.name)return;
      const item=element('li');if(known)item.append(amenityIcon(known[1]));
      item.append(element('span','',ar()&&known?known[0]:a.name));list.append(item);
    });
    return list;
  }
  function indexView(){
    const lineup=element('div','ff-lineup');
    const panels=data.map((field,i)=>{
      const panel=element('article','ff-panel');panel.dataset.fieldId=field.id;
      const id='ff-detail-'+field.id;
      const toggle=element('button','ff-toggle');toggle.type='button';
      toggle.setAttribute('aria-controls',id);
      toggle.setAttribute('aria-label',name(field)+' · '+place(field.city));
      const top=element('div','ff-top');
      const num=element('span','ff-num',String(i+1).padStart(2,'0'));num.dir='ltr';
      const format=element('bdi','ff-format',field.type||'');
      top.append(num,format,rating(field));
      const body=element('div','ff-body');
      const where=element('p','ff-place',[field.city,field.area].filter(Boolean).map(place).join(' · '));where.dir='auto';
      const title=element('h3','ff-name',name(field));title.dir='auto';
      const brief=element('p','ff-brief');brief.append(price(field));
      const detail=element('div','ff-detail');detail.id=id;
      const foot=element('div','ff-foot');foot.append(price(field),link(field));
      detail.append(amenities(field),foot);
      body.append(where,title,brief,detail);
      panel.append(image(field),element('span','ff-shade'),element('span','ff-bar'),top,body,toggle);
      return panel;
    });
    lineup.append(...panels);
    const live=element('span','ff-live');live.setAttribute('role','status');
    const wide=matchMedia('(min-width:861px)');
    function select(i,announce){
      selected=i;
      panels.forEach((panel,n)=>{
        const open=n===i;panel.classList.toggle('is-open',open);
        const toggle=panel.querySelector('.ff-toggle');toggle.setAttribute('aria-expanded',String(open));
        const detail=panel.querySelector('.ff-detail');detail.inert=wide.matches&&!open;
        toggle.tabIndex=open?-1:0;
      });
      if(announce)live.textContent=name(data[i]);
    }
    let hover;
    panels.forEach((panel,i)=>{
      const toggle=panel.querySelector('.ff-toggle');
      toggle.addEventListener('click',()=>select(i,true));
      panel.addEventListener('pointerenter',e=>{if(e.pointerType!=='mouse'||!wide.matches)return;clearTimeout(hover);hover=setTimeout(()=>select(i,false),110);});
      panel.addEventListener('pointerleave',()=>clearTimeout(hover));
      panel.addEventListener('keydown',e=>{
        const fwd=ar()?'ArrowLeft':'ArrowRight',back=ar()?'ArrowRight':'ArrowLeft';
        if(e.key!==fwd&&e.key!==back)return;
        e.preventDefault();const n=(i+(e.key===fwd?1:data.length-1))%data.length;select(n,true);
        (panels[n].querySelector('.ff-action')||panels[n].querySelector('.ff-toggle')).focus();
      });
    });
    wide.addEventListener('change',()=>select(selected,false));
    select(Math.min(selected,data.length-1),false);
    const shell=element('div','ff-shell');shell.append(lineup,live);
    return shell;
  }
  function storyViews(){
    const shell=element('div','ground-stories');
    data.forEach(field=>{
      const article=element('article','ground-story');article.dataset.fieldId=field.id;
      const figure=element('figure','ground-story-image');figure.append(image(field),rating(field));
      const words=element('div','ground-story-copy');
      const location=element('p','ground-story-location',[field.city,field.area].filter(Boolean).map(place).join(' · '));location.dir='auto';
      const heading=element('h3','',name(field));heading.dir='auto';
      const details=element('div','ground-story-details');details.append(price(field),element('span','',field.type||''));
      words.append(location,heading,details,link(field));
      article.append(figure,words);shell.append(article);
    });
    return shell;
  }
  function reveal(){
    animation?.revert();
    if(!window.gsap||!window.ScrollTrigger||still())return;
    animation=gsap.context(()=>{
      const targets=concept==='index'?section.querySelectorAll(document.body.classList.contains('flow-enabled')?'.ff-panel':'.ff-panel'):section.querySelectorAll('.ground-story');
      targets.forEach((target,i)=>gsap.from(target,{y:20,opacity:0,duration:.6,delay:concept==='index'?i*.045:0,ease:'power3.out',clearProps:'transform,opacity',scrollTrigger:{trigger:target,start:'top 94%',once:true}}));
    },section);
  }
  function render(){
    animation?.revert();
    section.querySelectorAll('[data-ground]').forEach(node=>{node.textContent=copy()[node.dataset.ground];});
    content.replaceChildren();
    if(data.length)content.append(concept==='index'?indexView():storyViews());
    content.setAttribute('aria-busy',String(state==='loading'));
    status.hidden=state==='ready';
    if(!status.hidden)status.textContent=copy()[state];
    reveal();window.ScrollTrigger?.refresh();
  }
  new MutationObserver(render).observe(root,{attributes:true,attributeFilter:['lang']});
  if(motion)new MutationObserver(reveal).observe(motion,{attributes:true,attributeFilter:['aria-pressed']});
  reduced.addEventListener('change',reveal);
  render();
  (async()=>{
    try{
      const response=await fetch('/api/fields',{credentials:'same-origin',signal:AbortSignal.timeout(10000)});
      if(!response.ok)throw Error('Unavailable');
      const result=await response.json();
      data=(Array.isArray(result.items)?result.items:[]).filter(field=>Number.isSafeInteger(field.id)&&field.id>0&&typeof field.name==='string'&&Number.isFinite(field.price)&&field.price>=0&&!field.isArchived).slice(0,3);
      state=data.length?'ready':'empty';
    }catch{state='error';}
    render();
  })();
})();


