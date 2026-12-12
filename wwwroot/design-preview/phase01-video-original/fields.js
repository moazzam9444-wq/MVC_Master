(() => {
  'use strict';
  const section=document.querySelector('.featured');
  if(!section)return;
  const list=section.querySelector('#featured-list');
  const status=section.querySelector('.featured-status');
  const reduced=matchMedia('(prefers-reduced-motion:reduce)');
  const motion=document.getElementById('motion');
  const text={
    en:{eyebrow:'Find your ground.',title1:'FEATURED FIELDS.',title2:'',all:'View all fields',loading:'Loading fields…',empty:'No fields are available to display right now.',error:'Fields could not be loaded. Explore the field directory to try again.',details:'View field',hour:'/ hour',currency:'JOD',next:'A pitch for your squad. A game when you’re on your own.',open:'Explore open games',photo:'Football pitch at',rating:'out of 5'},
    ar:{eyebrow:'لاقِ ملعبك.',title1:'ملاعب مختارة.',title2:'',all:'شوف كل الملاعب',loading:'جاري تحميل الملاعب…',empty:'ما في ملاعب متاحة للعرض حاليًا.',error:'تعذّر تحميل الملاعب. جرّب دليل الملاعب.',details:'شوف الملعب',hour:'/ ساعة',currency:'د.أ',next:'ملعب لشلتك، ومباراة لما تكون لحالك.',open:'شوف المباريات المفتوحة',photo:'ملعب كرة قدم',rating:'من 5'}
  };
  section.dataset.layout=new URLSearchParams(location.search).get('fields-layout')==='matchsheet'?'matchsheet':'overlap';
  let records=[];
  let state='loading';
  let context;
  const ar=()=>document.documentElement.lang==='ar';
  const words=()=>text[ar()?'ar':'en'];
  const still=()=>reduced.matches||motion?.getAttribute('aria-pressed')==='true';
  function node(tag,className,value){
    const element=document.createElement(tag);
    if(className)element.className=className;
    if(value!==undefined)element.textContent=value;
    return element;
  }
  function icon(markup){
    const holder=node('span');
    holder.innerHTML=markup;
    return holder.firstElementChild;
  }
  const pin='<svg viewBox="0 0 16 20" aria-hidden="true"><path d="M8 19S1 11 1 7a7 7 0 0 1 14 0c0 4-7 12-7 12Z"/><circle cx="8" cy="7" r="2.5"/></svg>';
  const star='<svg viewBox="0 0 20 20" aria-hidden="true"><path d="m10 1 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L1 7.6l6.2-.9Z"/></svg>';
  function fieldName(field){
    const parts=field.name.split('|').map(value=>value.trim());
    return parts.length===2 ? parts[ar()?0:1] : field.name;
  }
  function imageSource(field){
    const candidates=[field.photo,...(Array.isArray(field.images)?field.images:[])];
    const source=candidates.find(value=>typeof value==='string' && value.startsWith('/media/fields/'));
    if(source)return source;
    if([1,2,3,4].includes(Number(field.image)))return '/assets/images/field'+Number(field.image)+'.jpg';
    return null;
  }
  function card(field){
    const copy=words();
    const title=fieldName(field);
    const href='/Pages/Fields/field-details.html?id='+encodeURIComponent(field.id);
    const article=node('a','featured-card');
    article.href=href;
    article.setAttribute('aria-label',copy.details+' — '+title);
    article.dataset.fieldId=field.id;
    const media=node('div','featured-media');


    const photo=imageSource(field);
    if(photo){
      const image=node('img');
      image.src=photo;image.alt=copy.photo+' '+title;image.loading='lazy';image.decoding='async';
      image.width=900;image.height=1050;
      image.addEventListener('error',()=>{image.remove();},{once:true});
      media.append(image);
    }
    const format=node('span','featured-format',field.type||'');
    if(field.type)media.append(format);
    const panel=node('div','featured-panel');
    const meta=node('div','featured-meta');
    const place=node('p','featured-place');
    const location=node('span','',[field.city,field.area].filter(Boolean).join(' · '));location.dir='auto';
    place.append(icon(pin),location);
    meta.append(place);
    if(Number.isFinite(field.rating)){
      const rating=node('span','featured-rating');
      rating.setAttribute('aria-label',field.rating+' '+copy.rating);
      rating.append(icon(star),document.createTextNode(new Intl.NumberFormat(ar()?'ar-JO':'en-GB',{maximumFractionDigits:1}).format(field.rating)));
      meta.append(rating);
    }
    const heading=node('h3');
    heading.dir='auto';heading.lang=ar()?'ar':'en';heading.textContent=title;
    const titleMask=node('div','featured-name-mask');titleMask.append(heading);
    const price=node('p','featured-price');
    const amount=node('strong','',new Intl.NumberFormat(ar()?'ar-JO':'en-GB',{maximumFractionDigits:2}).format(field.price));
    const units=node('span','featured-units');
    units.append(node('b','',copy.currency),node('small','',copy.hour));
    price.append(amount,units);
    const cta=node('span','featured-cta');
    const arrow=node('span','featured-cta-arrow','↗');arrow.setAttribute('aria-hidden','true');
    cta.append(node('span','',copy.details),arrow);
    panel.append(meta,titleMask,price,cta);
    article.append(media,panel);    return article;
  }
  function animate(){
    context?.revert();
    if(!window.gsap||!window.ScrollTrigger||still())return;
    context=gsap.context(()=>{
      gsap.from(section.querySelectorAll('.featured-mask>span'),{yPercent:110,duration:.8,stagger:.1,ease:'power3.out',scrollTrigger:{trigger:section,start:'top 80%',once:true}});
      const cards=[...list.children];
      cards.forEach((item,index)=>{
        gsap.from(item,{y:24,opacity:0,duration:.65,delay:matchMedia('(min-width:1001px)').matches?index*.10:0,ease:'power3.out',clearProps:'transform,opacity',scrollTrigger:{trigger:item,start:'top 93%',once:true}});
        gsap.from(item.querySelector('h3'),{yPercent:108,duration:.7,ease:'power3.out',scrollTrigger:{trigger:item.querySelector('.featured-panel'),start:'top 94%',once:true}});
        gsap.from(item.querySelector('.featured-media'),{clipPath:'polygon(0 0,100% 0,100% 75%,94% 81%,0 81%)',duration:1,ease:'power3.out',clearProps:'clipPath',scrollTrigger:{trigger:item,start:'top 93%',once:true}});
      });
    },section);
  }
  function render(){
    context?.revert();
    section.querySelectorAll('[data-fields-copy]').forEach(element=>{
      element.textContent=words()[element.dataset.fieldsCopy];
    });
    list.replaceChildren(...records.map(card));
    list.setAttribute('aria-busy',String(state==='loading'));
    status.hidden=state==='ready';
    if(state!=='ready')status.textContent=words()[state];
    animate();
    window.ScrollTrigger?.refresh();
  }
  new MutationObserver(render).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  reduced.addEventListener('change',animate);
  if(motion)new MutationObserver(animate).observe(motion,{attributes:true,attributeFilter:['aria-pressed']});
  render();
  (async()=>{
    try{
      const response=await fetch('/api/fields',{credentials:'same-origin',signal:AbortSignal.timeout(10000)});
      if(!response.ok)throw Error('Fields unavailable');
      const result=await response.json();
      records=(Array.isArray(result.items)?result.items:[]).filter(field=>Number.isSafeInteger(field.id)&&field.id>0&&typeof field.name==='string'&&Number.isFinite(field.price)&&field.price>=0&&!field.isArchived).slice(0,3);
      state=records.length?'ready':'empty';
    }catch{state='error';}
    render();
  })();
})();




