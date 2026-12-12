(() => {
  'use strict';
  const section=document.querySelector('.how');
  if(!section)return;
  const cards=[...section.querySelectorAll('.how-tile')];
  const reduced=matchMedia('(prefers-reduced-motion:reduce)');
  const motionButton=document.getElementById('motion');
  const english=Object.fromEntries([...section.querySelectorAll('[data-how]')].map(node=>[node.dataset.how,node.textContent]));
  english.intro='Book. Play. Connect.\nYour game, all in one place.';
  const arabic={
    eyebrow:'من أول نقرة لصافرة البداية.',heading1:'ترتيب أقل.',heading2:'لعب أكثر.',intro:'احجز. العب. تواصل.\nلعبتك، كلها بمكان واحد.',
    book:'احجز.',play:'العب.',connect:'تواصل.',
    bookTitle:'اختار ملعبك.',bookBody:'اكتشف الملاعب، اختار وقت متاح، وكمل خطوات الحجز لتأكيده.',bookAction:'لاقِ ملعب',
    playTitle:'جيب حماسك.',playBody:'راجع تفاصيل مباراتك والتقِ بشلتك عالملعب.',playAction:'شوف المباريات المفتوحة',
    connectTitle:'خلّي الشلة مكملة.',connectBody:'لاقِ لاعبين، شكّل فريقك ورتّبوا المباراة الجاية.',connectAction:'اكتشف الفرق',
    outro:'البداية من الملعب المناسب.',outroAction:'لاقِ ملعبك الجاي'
  };
  let context;
  const still=()=>reduced.matches||motionButton?.getAttribute('aria-pressed')==='true';
  function animateGraphic(card){
    if(!window.gsap||still())return;
    const scope=gsap.timeline();
    const pin=card.querySelector('.how-pin');
    const check=card.querySelector('.how-calendar-check');
    const ball=card.querySelector('.how-football');
    const avatars=card.querySelectorAll('.how-avatar');
    if(pin)scope.fromTo(pin,{y:-14},{y:0,duration:.65,ease:'power3.out'},0);
    if(check)scope.fromTo(check,{scale:0,transformOrigin:'center'},{scale:1,duration:.45,ease:'back.out(1.3)'},.32);
    if(ball)scope.fromTo(ball,{y:-14,rotation:-12,transformOrigin:'center'},{y:0,rotation:0,duration:.75,ease:'power2.out'},0);
    if(avatars.length)scope.fromTo(avatars,{scale:.82,opacity:.35,transformOrigin:'center'},{scale:1,opacity:1,duration:.55,stagger:.12,ease:'power2.out'},0);
    card.querySelectorAll('.how-pitch-lines path,.how-pitch-lines rect,.how-pitch-lines circle,.how-link-line').forEach(path=>{
      const length=path.getTotalLength();
      scope.fromTo(path,{strokeDasharray:length,strokeDashoffset:length},{strokeDashoffset:0,duration:.9,ease:'power2.inOut'},.08);
    });
    return scope;
  }
  function build(){
    context?.revert();
    if(!window.gsap||!window.ScrollTrigger||still())return;
    gsap.registerPlugin(ScrollTrigger);
    context=gsap.context(()=>{
      if(!document.body.classList.contains('flow-enabled'))gsap.fromTo(section,{'--entry-depth':'95%'},{'--entry-depth':'30%',ease:'none',scrollTrigger:{trigger:section,start:'top bottom',end:'top 22%',scrub:true}});
      gsap.from(section.querySelectorAll('.how-mask>span'),{yPercent:110,duration:.85,stagger:.12,ease:'power3.out',scrollTrigger:{trigger:section,start:'top 72%',toggleActions:'play none none reverse'}});
      gsap.from(cards,{y:46,clipPath:'inset(8% 0 0 0 round 20px)',opacity:.2,duration:.9,stagger:.13,ease:'power3.out',clearProps:'transform,opacity,clipPath',scrollTrigger:{trigger:section.querySelector('.how-grid'),start:'top 86%'}});
      cards.forEach(card=>ScrollTrigger.create({trigger:card,start:'top 82%',once:true,onEnter:()=>animateGraphic(card)}));
    },section);
  }
  function translate(){
    const words=document.documentElement.lang==='ar'?arabic:english;
    section.querySelectorAll('[data-how]').forEach(node=>{node.textContent=words[node.dataset.how];});
    window.ScrollTrigger?.refresh();
  }
  cards.forEach(card=>{
    let hover;
    card.addEventListener('pointerenter',event=>{
      if(event.pointerType!=='mouse'||still()||!window.gsap)return;
      hover?.kill();
      const art=card.querySelector('.how-art');
      hover=gsap.to(art,{y:-4,duration:.4,ease:'power2.out'});
    });
    card.addEventListener('pointerleave',()=>{
      if(!window.gsap)return;
      hover?.kill();
      gsap.to(card.querySelector('.how-art'),{y:0,duration:still()?0:.4,ease:'power2.out'});
    });
  });
  new MutationObserver(records=>{
    if(records.some(record=>record.attributeName==='lang'))translate();
    if(records.some(record=>record.attributeName==='data-theme'))build();
  }).observe(document.documentElement,{attributes:true,attributeFilter:['lang','data-theme']});
  if(motionButton)new MutationObserver(build).observe(motionButton,{attributes:true,attributeFilter:['aria-pressed']});
  reduced.addEventListener('change',build);
  translate();
  build();
})();
