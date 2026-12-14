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
    en:{title:'Good games\nstart here.',all:'View all fields',open:'Explore open games',loading:'Loading fields…',empty:'No fields are available right now.',error:'Fields could not be loaded. Try the field directory.',choose:'Choose your ground',view:'Explore this pitch',currency:'JOD',hour:'/ hour',rating:'out of 5',photo:'Football pitch at'},
    ar:{title:'اللعبة الحلوة\nبتبدأ هون.',all:'شوف كل الملاعب',open:'شوف المباريات المفتوحة',loading:'جاري تحميل الملاعب…',empty:'ما في ملاعب متاحة حاليًا.',error:'تعذّر تحميل الملاعب. جرّب دليل الملاعب.',choose:'اختار ملعبك',view:'اكتشف هالملعب',currency:'د.أ',hour:'/ ساعة',rating:'من 5',photo:'ملعب كرة قدم'}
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
    const node=element('a','ground-action k-control k-primary');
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
  function indexView(){
    const shell=element('div','ground-index');
    const figure=element('figure','ground-stage');
    const photos=element('div','ground-photos');
    data.forEach((field,i)=>{
      const frame=element('div','ground-frame'+(i===selected?' is-current':''));
      frame.setAttribute('aria-hidden',String(i!==selected));
      frame.append(image(field),rating(field));photos.append(frame);
    });
    figure.append(photos,caption(data[selected]));
    const counter=element('span','ground-count');
    counter.dir='ltr';counter.setAttribute('aria-hidden','true');
    const count=()=>{counter.textContent=String(selected+1).padStart(2,'0')+' / '+String(data.length).padStart(2,'0');};
    count();figure.append(counter);
    const side=element('div','ground-selector');
    const label=element('p','ground-instruction',copy().choose);
    const list=element('div','ground-choices');list.setAttribute('role','radiogroup');list.setAttribute('aria-label',copy().choose);
    const buttons=data.map((field,i)=>{
      const button=element('button','ground-choice');
      button.type='button';
      button.setAttribute('role','radio');
      button.setAttribute('aria-checked',String(i===selected));
      button.tabIndex=i===selected?0:-1;
      button.dataset.fieldId=field.id;
      const meta=element('span','ground-choice-meta');
      const facts=element('span','ground-choice-facts');
      facts.append(element('span','',field.type||''),rating(field));
      meta.append(element('span','',place(field.city)),facts);
      const identity=element('span','ground-choice-name',name(field));identity.dir='auto';
      const thumbnail=element('span','ground-thumb');
      const preview=image(field);preview.alt='';thumbnail.append(preview);
      const description=element('span','ground-description');
      description.append(identity,meta);
      button.append(thumbnail,description,price(field));
      return button;
    });
    list.append(...buttons);
    const action=link(data[selected]);
    const live=element('span','ground-live');live.setAttribute('role','status');
    function select(i){
      if(i===selected)return;
      selected=i;count();
      photos.querySelectorAll('.ground-frame').forEach((frame,n)=>{frame.classList.toggle('is-current',i===n);frame.setAttribute('aria-hidden',String(i!==n));});
      buttons.forEach((button,n)=>{
        button.setAttribute('aria-checked',String(n===i));
        button.tabIndex=n===i?0:-1;
      });
      const nextCaption=caption(data[i]);
      figure.querySelector('figcaption').replaceWith(nextCaption);
      if(!still())nextCaption.animate?.([{opacity:0,transform:'translateY(7px)'},{opacity:1,transform:'none'}],{duration:320,easing:'ease-out'});
      const replacement=link(data[i]);
      action.href=replacement.href;action.setAttribute('aria-label',replacement.getAttribute('aria-label'));
      live.textContent=name(data[i]);
    }
    buttons.forEach((button,i)=>{
      button.addEventListener('click',()=>select(i));
      button.addEventListener('pointerenter',event=>{if(event.pointerType==='mouse'&&!list.contains(document.activeElement)&&matchMedia('(hover:hover)').matches)select(i);});
      button.addEventListener('focus',()=>select(i));
      button.addEventListener('keydown',event=>{
        let next;
        if(event.key==='ArrowDown'||event.key===(ar()?'ArrowLeft':'ArrowRight'))next=(i+1)%data.length;
        if(event.key==='ArrowUp'||event.key===(ar()?'ArrowRight':'ArrowLeft'))next=(i+data.length-1)%data.length;
        if(next!==undefined){event.preventDefault();buttons[next].focus();}
      });
    });
    side.append(label,list,action,live);shell.append(figure,side);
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
      const targets=concept==='index'?section.querySelectorAll(document.body.classList.contains('flow-enabled')?'.ground-instruction,.ground-choice,.ground-action':'.ground-stage,.ground-instruction,.ground-choice,.ground-action'):section.querySelectorAll('.ground-story');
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


