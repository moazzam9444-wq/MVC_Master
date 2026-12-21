(() => {
  if(window.KicksAssistantMounted)return;
  window.KicksAssistantMounted=true;
  const css=document.createElement('link');css.rel='stylesheet';css.href='/css/assistant.css?v=compact-3';document.head.append(css);
  const el=(tag,value,cls)=>{const x=document.createElement(tag);if(value)x.textContent=value;if(cls)x.className=cls;return x;};
  // Presentation only. The existing request, storage and result rendering contracts stay intact.
  // The launcher and the chat portraits share the same drawing.
  const portrait = `
    <g stroke="#101b30" stroke-width="2.5" stroke-linejoin="round">
      <path fill="#ed9659" d="M38 59C24 49 24 72 39 72M90 59C104 49 104 72 89 72"/>
      <path fill="#f9b579" d="M36 48Q36 27 64 28Q94 27 92 55L90 68Q88 83 64 84Q40 83 38 68Z"/>
      <path fill="#d9794b" stroke="none" d="M38 54Q60 60 86 43L89 57L90 44L45 39Z"/>
      <path fill="#141e34" d="M36 63Q24 55 30 44Q22 34 36 31Q36 22 49 24Q58 13 68 21Q82 14 87 26Q99 25 97 38Q105 49 92 62L86 43Q77 51 65 49L71 43Q57 54 41 49Z"/>
      <path fill="#354768" stroke="none" d="M33 41Q31 32 43 34Q45 25 55 29Q62 20 70 27Q80 22 84 30Q67 27 55 38L57 33Q49 40 33 41"/>
      <path stroke="#b6ff48" stroke-width="4" d="M33 49Q38 46 41 46M87 43L96 46"/>
      <path d="M45 56Q50 52 55 55M73 55Q78 52 83 56" stroke-linecap="round" fill="none"/>
      <g fill="#f68a6c" stroke="none"><ellipse cx="45" cy="69" rx="5" ry="3"/><ellipse cx="83" cy="69" rx="5" ry="3"/></g>
      <g class="kp-gaze"><g class="kp-eyes" fill="#131b2b" stroke="none">
        <ellipse cx="51" cy="63" rx="4.4" ry="6"/><ellipse cx="77" cy="63" rx="4.4" ry="6"/>
        <g fill="white"><circle cx="52" cy="61" r="1.7"/><circle cx="78" cy="61" r="1.7"/></g>
      </g></g>
      <path fill="#572339" d="M57 72Q64 74 71 72Q66 83 57 72Z" stroke-width="1.8"/>
      <path d="M61 76Q64 74 67 76" stroke="#ff9480" stroke-width="2"/>
    </g>`;
  const face = '<svg viewBox="24 14 80 80" aria-hidden="true"><circle cx="64" cy="54" r="40" fill="#b6ff48"/>'+portrait+'</svg>';
  const player = `<svg class="ka-character" viewBox="0 0 128 160" aria-hidden="true" fill="none">
    <defs>
      <linearGradient id="kp-kit" x2=".7" y2="1"><stop stop-color="#efffae"/><stop offset=".55" stop-color="#b6ff48"/><stop offset="1" stop-color="#72c82d"/></linearGradient>
      <radialGradient id="kp-leather" cx=".35" cy=".24" r=".8"><stop stop-color="white"/><stop offset=".67" stop-color="#f3f8ff"/><stop offset="1" stop-color="#a2b2c9"/></radialGradient>
    </defs>
    <ellipse cx="64" cy="153" rx="40" ry="4" fill="#0b182c" opacity=".24"/>
    <g class="kp-chat" fill="#142438" stroke="#b6ff48" stroke-width="2">
      <path d="M10 16H31Q38 16 38 23V29Q38 36 31 36H29L30 43L21 36H10Q3 36 3 29V23Q3 16 10 16Z"/>
      <path d="M13 26h.1M20 26h.1M27 26h.1" stroke-linecap="round" stroke-width="4"/>
    </g>
    <g stroke-linecap="round" stroke-linejoin="round" stroke="#111d32">
      ${[-1,1].map(side=>`<g transform="translate(64 0) scale(${side} 1)">
        <g class="kp-leg">
          <path d="M10 115L13 130L14 145" stroke-width="15"/>
          <path d="M10 115L13 130L14 145" stroke="#efa069" stroke-width="10"/>
          <path d="M13 134L14 145" stroke="white" stroke-width="10"/>
          <path d="M8 134L18 133" stroke="#95e536" stroke-width="3"/>
          <g class="kp-boot">
            <path d="M8 143Q14 139 21 143L29 146Q33 148 29 152H8Z" fill="#152741" stroke-width="2"/>
            <path d="M10 151H28M17 147L23 145" stroke="#c3ff56" stroke-width="3"/>
          </g>
        </g>
      </g>`).join('')}
      <g class="kp-body">
        ${[-1,1].map(side=>`<g transform="translate(64 0) scale(${side} 1)">
          <g class="kp-arm">
            <path d="M16 93L30 102L40 96" stroke-width="13"/>
            <path d="M16 93L30 102L40 96" stroke="#f4a968" stroke-width="8"/>
            <path class="kp-finger" d="M40 96V85" stroke="#ffbf83" stroke-width="5" opacity="0"/>
            <circle cx="40" cy="96" r="5.8" stroke-width="2" fill="#ffbf83"/>
          </g>
        </g>`).join('')}
        <path d="M47 107H81L85 124L67 127L64 121L61 127L43 124Z" fill="#213653" stroke-width="3"/>
        <path d="M48 113L46 121M80 113L82 121" stroke="#b6ff48" stroke-width="3"/>
        <path d="M52 82L43 85L35 95L46 102L49 97L47 113Q64 118 81 113L79 97L82 102L93 95L85 85L74 82Z" fill="url(#kp-kit)" stroke-width="3"/>
        <path d="M53 83Q64 98 75 83M40 94L46 98M82 98L88 94" stroke-width="3"/>
        <path fill="#448216" opacity=".42" stroke="none" d="M50 96L54 109Q67 114 79 106L80 112Q64 116 49 112Z"/>
        <path fill="#101d32" stroke="none" d="M58 94H71V98L65 110H59L66 98H58Z"/>
        <g class="kp-head">${portrait}</g>
      </g>
      <g class="kp-ball" transform="translate(96 129)">
        <circle r="12" fill="url(#kp-leather)" stroke-width="2"/>
        <path d="M0 -5L5 -1L3 5H-3L-5 -1ZM-4 -11L0 -8L4 -11M11 -4L8 0L11 3M-11 -4L-8 0L-11 3M-8 9L-5 7L-3 11M8 9L5 7L3 11" fill="#142238"/>
        <path d="M0 -9V-5M-9 0L-5 -1M9 0L5 -1M-5 8L-3 5M5 8L3 5"/>
      </g>
    </g>
  </svg>`;
  function animatePlayer(button) {
    const root=button.querySelector('.ka-character');
    const part=name=>root.querySelector('.kp-'+name);
    const ball=part('ball'),body=part('body'),head=part('head'),gaze=part('gaze');
    const boots=[...root.querySelectorAll('.kp-boot')];
    const finger=root.querySelectorAll('.kp-finger')[1],chat=part('chat');
    const legs=[...root.querySelectorAll('.kp-leg')],arms=[...root.querySelectorAll('.kp-arm')];
    const motion=matchMedia('(prefers-reduced-motion: reduce)');
    // Each beat describes a contact point, then the time and rise to the next touch.
    const beats=[
      [96,128,.65,43],[96,128,.68,33],[32,128,.65,43],[32,128,.72,33],
      [96,128,.55,0],[96,128,.84,38],[32,128,.64,33],
      [96,128,.62,23],[104,71,1.1,0],[104,71,.6,23],
      [96,128,1.05,30],[64,13,.62,0],[64,13,1.05,30],
      [32,128,.68,34],[96,128,.6,38],[32,128,.73,34]
    ];
    const duration=beats.reduce((sum,b)=>sum+b[2],0);
    let frame=0,lastFrame=0,elapsed=0;
    const transform=(node,value)=>node.setAttribute('transform',value);
    function pose(time){
      let i=0,t=time%duration;
      while(i<beats.length-1 && t>=beats[i][2])t-=beats[i++][2];
      const [x,y,seconds,rise]=beats[i], [nx,ny]=beats[(i+1)%beats.length];
      const u=t/seconds, arc=4*u*(1-u), high=y!==ny&&(y===13||ny===13);
      const bx=x+(nx-x)*u+(high?30*Math.sin(Math.PI*u)*(x+nx>128?1:-1):0);
      const by=y+(ny-y)*u-rise*arc;
      const balance=Math.max(0,1-(by-13)/36);
      chat.setAttribute('opacity',Math.min(1,Math.max(0,(by-48)/20)));
      const spinning=y===71&&ny===71;
      const hand=y===71||ny===71;
      const steady=spinning?1:hand?Math.max(0,1-(y===71?t:seconds-t)/.2):0;
      finger.setAttribute('opacity',steady);
      const spin=spinning?u*1440:rise?u*360:0;
      transform(ball,'translate('+bx+' '+by+') rotate('+spin+')');
      const sway=(bx-64)/18*(1-steady);
      const lift=balance*6+(1-steady)*(1.5*Math.cos(u*Math.PI*2)+.55*Math.sin(time*3));
      transform(gaze,'translate('+((bx-64)*.04)+' '+Math.tanh((by-65)/36)*1.4+')');
      transform(body,'translate('+(-sway)+' '+lift+') rotate('+(-sway*1.8)+' 64 112)');
      transform(head,'rotate('+sway*2.6+' 64 76)');
      for(let j=0;j<2;j++){
        const side=j?1:-1;
        const hit=(at,dt)=>at!==64+side*32?0:dt>=.28?0:.5+.5*Math.cos(Math.PI*dt/.28);
        const kick=rise?hit(x,t)+hit(nx,seconds-t):hit(x,0);
        transform(legs[j],'rotate('+(-23*kick)+' 10 115)');
        transform(boots[j],'rotate('+(17*kick)+' 14 145)');
        transform(arms[j],'rotate('+(-18*balance-12*kick+side*sway*4)+' 16 93)');
      }
    }
    function tick(now){
      if(lastFrame)elapsed+=Math.min(64,now-lastFrame);
      lastFrame=now;
      pose(elapsed/1000);
      frame=requestAnimationFrame(tick);
    }
    function sync(){
      cancelAnimationFrame(frame);
      lastFrame=0;
      if(motion.matches){pose(2.9);return;}
      if(!document.hidden && button.getAttribute('aria-expanded')!=='true')frame=requestAnimationFrame(tick);
    }
    document.addEventListener('visibilitychange',sync);
    motion.addEventListener('change',sync);
    new MutationObserver(sync).observe(button,{attributes:true,attributeFilter:['aria-expanded']});
    sync();
  }
  const icon=d=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+d+'</svg>';
  const ic={pitch:icon('<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M12 5v14M3 10h3v4H3m18-4h-3v4h3"/><circle cx="12" cy="12" r="2.2"/>'),ball:icon('<circle cx="12" cy="12" r="9"/><path d="m12 7.5 3.6 2.6-1.4 4.3H9.8L8.4 10.1zM12 3v4.5m8.6 2.6-5 0m-1.4 4.3 2.6 4.3M9.8 14.4l-2.6 4.3M8.4 10.1l-5 0"/>'),calendar:icon('<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M8 3v4m8-4v4M4 10h16m-11 4 2 2 4-4"/>'),trophy:icon('<path d="M8 4h8v5a4 4 0 0 1-8 0zM8 6H5a3 3 0 0 0 3 4m8-4h3a3 3 0 0 1-3 4M12 13v4m-4 3h8m-6-3h4"/>'),help:icon('<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6v.6M12 17h.01"/>'),pin:icon('<path d="M12 21s-6-5.3-6-10a6 6 0 0 1 12 0c0 4.7-6 10-6 10z"/><circle cx="12" cy="11" r="2.2"/>'),clock:icon('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'),route:icon('<circle cx="6" cy="18" r="2"/><circle cx="18" cy="6" r="2"/><path d="M8 18h7a3 3 0 0 0 0-6H9a3 3 0 0 1 0-6h7"/>'),arrow:icon('<path d="M5 12h14m-5-5 5 5-5 5"/>'),chev:icon('<path d="m9 6 6 6-6 6"/>'),chevBack:icon('<path d="m15 6-6 6 6 6"/>'),send:'<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M3.4 20.2 21 12 3.4 3.8l.1 6.4 11 1.8-11 1.8z"/></svg>'};
  const profile=(()=>{try{return JSON.parse(document.querySelector('#kicks-auth-state')?.textContent||'{}').profile||null;}catch{return null;}})();
  let moodTimer=0;
  function baseMood(){return busy?'thinking':(input&&document.activeElement===input&&input.value.trim()?'listening':'idle');}
  function setMood(next,ms){clearTimeout(moodTimer);panel.querySelector('.ka-mark').dataset.mood=next;if(ms)moodTimer=setTimeout(()=>setMood(baseMood()),ms);}
  const firstName=String(profile?.name||'').trim().split(/\s+/)[0]||'';
  const expandIcon=icon('<path d="M14 4h6v6M10 20H4v-6M20 4l-7 7M4 20l7-7"/>'),restoreIcon=icon('<path d="M4 14h6v6m10-10h-6V4m0 6 7-7M10 14l-7 7"/>');
  const cross='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg>';
  const dock=el('div',null,'ka-dock');
  const teaser=el('div',null,'ka-teaser');teaser.innerHTML='<div><span class="ka-dot"></span><strong>KICKS Assistant</strong><button type="button" class="ka-dismiss" aria-label="Dismiss greeting">'+cross+'</button></div><button type="button" class="ka-teaser-copy">Ready for your next game?</button>';
  const launch=el('button',null,'ka-launch');launch.type='button';launch.innerHTML=player;animatePlayer(launch);launch.setAttribute('aria-label','Open KICKS Assistant');launch.setAttribute('aria-expanded','false');launch.setAttribute('aria-haspopup','dialog');dock.append(teaser,launch);document.body.append(dock);
  const backdrop=el('div',null,'ka-backdrop');backdrop.hidden=true;document.body.append(backdrop);
  const panel=el('section',null,'ka-panel');panel.id='kicksAssistant';panel.hidden=true;panel.setAttribute('role','dialog');panel.setAttribute('aria-modal','true');panel.setAttribute('aria-labelledby','ka-title');launch.setAttribute('aria-controls',panel.id);
  const welcomeHTML=()=>'<div class="ka-greet"><p class="ka-greet-bubble"><strong class="ka-greet-hi"></strong><span class="ka-greet-ask"></span></p></div>';
  panel.innerHTML='<header class="ka-head"><span class="ka-head-art" aria-hidden="true"></span><div class="ka-identity"><span class="ka-mark">'+face+'</span><div class="ka-id-text"><div class="ka-title-row"><h2 id="ka-title"><span class="ka-word">KICKS</span><span class="ka-title-rest">Assistant</span></h2><span class="ka-ai" aria-hidden="true">AI</span></div><p class="ka-status-row"><span class="ka-ready">Ready</span><span class="ka-status">Your football assistant</span></p></div></div><div class="ka-head-actions"><button type="button" class="ka-expand" aria-pressed="false" aria-label="Expand" title="Expand">'+expandIcon+'</button><button type="button" class="ka-reset" aria-label="Start a new chat" title="New chat"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M20 7v5h-5M19 12a7 7 0 1 0-2 5"/></svg></button><button type="button" class="ka-close" aria-label="Close assistant">'+cross+'</button></div></header><div class="ka-history" role="log" aria-label="Conversation" aria-live="polite"><div class="ka-welcome">'+welcomeHTML()+'</div><div class="ka-suggestions"></div></div><button type="button" class="ka-latest" hidden>Latest messages ↓</button><p class="ka-location" role="status"></p><div class="ka-quick" role="group"></div><form class="ka-form"><label class="ka-sr" for="ka-input">Your message</label><div class="ka-composer"><div class="ka-tools"><button type="button" data-near>'+ic.pin+'<span>Near me</span></button><button type="button" data-clear hidden>Clear location</button></div><textarea id="ka-input" rows="1" maxlength="500" required placeholder="Ask KICKS…" dir="auto" enterkeyhint="send"></textarea><button type="submit" class="ka-send" aria-label="Send message">'+ic.send+'</button></div><p class="ka-hint">Enter to send · Shift + Enter for a new line</p></form>';
  document.body.append(panel);
  let closeTimer,previousOverflow;
  // the greeting waits until the visitor scrolls, shows once, and stays closed once dismissed
  const TEASED='kicks-ka-teased';let seen=false;try{seen=!!localStorage.getItem(TEASED)}catch{}
  teaser.hidden=true;const keep=()=>{try{localStorage.setItem(TEASED,'1')}catch{}};
  if(!seen){const show=()=>{if(scrollY<innerHeight*.9)return;removeEventListener('scroll',show);teaser.hidden=false;keep();setTimeout(()=>{teaser.hidden=true},9000)};addEventListener('scroll',show,{passive:true})}
  teaser.querySelector('.ka-dismiss').onclick=()=>{teaser.hidden=true;keep();};teaser.querySelector('.ka-teaser-copy').onclick=()=>open(true);
  const latest=panel.querySelector('.ka-latest');latest.onclick=()=>history.scrollTo({top:history.scrollHeight,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
  const history=panel.querySelector('.ka-history'),input=panel.querySelector('textarea'),send=panel.querySelector('[type=submit]'),note=panel.querySelector('.ka-location'),suggestions=panel.querySelector('.ka-suggestions');
  const composer=panel.querySelector('.ka-composer'),expand=panel.querySelector('.ka-expand');const syncSend=()=>composer.classList.toggle('ka-has-text',!!input.value.trim());
  let filters={},busy=false,position=null,arabic=false,topic=null,resultsToken=null,conversationToken=null,activeRequest=null,cancelled=false;const questions=[];
  const tr=(en,ar)=>arabic?ar:en;
  function language(ar){arabic=ar;panel.querySelector('.ka-close').setAttribute('aria-label',tr('Close assistant','إغلاق المساعد'));send.setAttribute('aria-label',tr('Send message','إرسال الرسالة'));panel.querySelector('.ka-sr').textContent=tr('Your message','رسالتك');launch.setAttribute('aria-label',tr('Open KICKS Assistant','افتح مساعد KICKS'));const welcome=panel.querySelector('.ka-welcome');if(welcome){{const hi=welcome.querySelector('.ka-greet-hi');if(firstName){hi.replaceChildren(tr('Hi ','أهلاً '),el('bdi',firstName),'!');}else hi.textContent=tr('Hi there!','أهلاً فيك!');}welcome.querySelector('.ka-greet-ask').textContent=tr('How can I help you today?','كيف أقدر أساعدك اليوم؟');}panel.dir=ar?'rtl':'ltr';panel.querySelector('.ka-title-rest').textContent=tr('Assistant','المساعد');panel.querySelector('.ka-status').textContent=tr('Pitches, games, bookings, tournaments','ملاعب، مباريات، حجوزات وبطولات');input.placeholder=tr('Ask KICKS…','اسأل KICKS…');input.setAttribute('aria-label',tr('Your message','رسالتك'));panel.querySelector('[data-near] span').textContent=tr('Near me','قريب مني');panel.querySelector('[data-near]').title=tr('Search near me','ابحث قريب مني');panel.querySelector('[data-clear]').textContent=tr('Clear location','مسح الموقع');panel.querySelector('.ka-hint').textContent=tr('Enter to send · Shift + Enter for a new line','Enter للإرسال · Shift + Enter لسطر جديد');panel.querySelector('.ka-reset').setAttribute('aria-label',tr('Start a new chat','ابدأ محادثة جديدة'));panel.querySelector('.ka-reset').title=tr('New chat','محادثة جديدة');panel.querySelector('.ka-ready').textContent=busy?tr('Thinking…','لحظة…'):tr('Ready','جاهز');latest.textContent=tr('Latest messages ↓','آخر الرسائل ↓');teaser.querySelector('.ka-teaser-copy').textContent=tr('Ready for your next game?','جاهز للعبتك الجاية؟');teaser.querySelector('strong').textContent=tr('KICKS Assistant','مساعد KICKS');teaser.querySelector('.ka-dismiss').setAttribute('aria-label',tr('Dismiss greeting','إخفاء الترحيب'));for(const label of panel.querySelectorAll('.ka-message-label'))label.textContent=label.dataset.user==='true'?tr('You','أنت'):'KICKS';labelExpand();const cancel=panel.querySelector('.ka-cancel');if(cancel){cancel.textContent=tr('Cancel','إلغاء');cancel.setAttribute('aria-label',tr('Cancel request','إلغاء الطلب'));}const sr=panel.querySelector('.ka-thinking-row .ka-sr');if(sr)sr.textContent=tr('Thinking…','لحظة…');}
  function labelExpand(){const on=panel.classList.contains('ka-expanded'),text=on?tr('Restore size','تصغير'):tr('Expand','تكبير');expand.setAttribute('aria-pressed',String(on));expand.setAttribute('aria-label',text);expand.title=text;expand.innerHTML=on?restoreIcon:expandIcon;}
  // Four starting points. Each sends a question the assistant already answers; the subtitle says what it will look for.
  function suggest(){suggestions.replaceChildren();const actions=[[ic.pitch,tr('Find a venue','ابحث عن ملعب'),tr('Pitches in Amman','ملاعب في عمّان'),tr('Find a pitch in Amman','بدي ملعب بعمان')],[ic.ball,tr('Find a match','مباراة مفتوحة'),tr('Open games in Irbid','مباريات في إربد'),tr('Any open games in Irbid?','في مباريات مفتوحة بإربد؟')],[ic.help,tr('How to book','طريقة الحجز'),tr('Step by step','خطوة بخطوة'),tr('How do I book a field?','كيف أحجز ملعب؟')],[ic.trophy,tr('Tournaments','البطولات'),tr('Explore & register','استكشف وسجّل'),tr('Which tournaments are open?','شو البطولات المفتوحة؟')]];for(const [svg,title,sub,question] of actions){const b=el('button');b.type='button';const mark=el('span',null,'ka-act-icon');mark.innerHTML=svg;const text=el('span',null,'ka-act-text');text.append(el('strong',title),el('small',sub));b.append(mark,text);b.onclick=()=>ask(question);suggestions.append(b);}const quick=panel.querySelector('.ka-quick');quick.replaceChildren();quick.setAttribute('aria-label',tr('Quick questions','أسئلة جاهزة'));quick.dir=arabic?'rtl':'ltr';for(const [label,question] of [[tr('My bookings','حجوزاتي'),tr('Show my bookings','اعرض حجوزاتي')],[tr('How to book','كيف أحجز؟'),tr('How do I book a pitch?','كيف بحجز ملعب؟')],[tr('Cancel a booking','إلغاء حجز'),tr('How do I cancel my booking?','كيف بلغي حجزي؟')],[tr('Open games','مباريات مفتوحة'),tr('Any open games this week?','في مباريات مفتوحة هالأسبوع؟')],[tr('What is offside?','شو التسلل؟'),tr('What is offside?','شو هو التسلل؟')],[tr('Match length','مدة المباراة'),tr('How long is a football match?','كم مدة المباراة؟')],[tr('Jordan national team','النشامى'),tr('Who are Al-Nashama?','مين هم النشامى؟')]]){const b=el('button',label);b.type='button';b.onclick=()=>ask(question);quick.append(b);}}
  // Do not redisplay cached answers containing retired rules or implementation details.
  const storageKey='kicks-assistant-v3';
  const identity=()=>{try{return String(JSON.parse(document.querySelector('#kicks-auth-state')?.textContent||'{}').profile?.id||'guest');}catch{return 'guest';}};
  const owner=identity();let turns=[];
  function save(){try{sessionStorage.setItem(storageKey,JSON.stringify({owner,filters,topic,resultsToken,conversationToken,questions:questions.slice(-6),turns:turns.slice(-30),open:panel.classList.contains('ka-open')}));}catch{}}
  function clear(){turns=[];questions.length=0;filters={};topic=null;resultsToken=null;conversationToken=null;history.querySelectorAll('.ka-message').forEach(x=>x.remove());try{sessionStorage.removeItem(storageKey);}catch{}}
  const guide=window.KicksGuide?.({panel,dock,profile,ask,open,bubble,busy:()=>busy,tr,icon});
  const quick=panel.querySelector('.ka-quick');
  const toggle=el('button',null,'ka-prompts');
  toggle.type='button';
  toggle.innerHTML=icon('<path d="M4 4h16v13H9l-5 4zM8 9h8M8 13h5"/>')+'<span></span>';
  quick.id='ka-questions';
  toggle.setAttribute('aria-controls',quick.id);
  (panel.querySelector('.ka-guide')||panel.querySelector('.ka-tools')).prepend(toggle);
  function showQuestions(show){
    quick.hidden=!show;
    toggle.setAttribute('aria-expanded',String(show));
    if(show)quick.querySelector('button')?.focus();
  }
  showQuestions(false);
  toggle.onclick=()=>showQuestions(quick.hidden);
  panel.addEventListener('click',e=>{
    if(!quick.hidden&&!toggle.contains(e.target)&&!quick.contains(e.target))showQuestions(false);
  });
  function syncLanguage(){
    language(document.documentElement.lang.startsWith('ar'));
    toggle.lastElementChild.textContent=tr('Ideas','أسئلة');
    toggle.title=tr('Quick questions','أسئلة جاهزة');
    toggle.setAttribute('aria-label',toggle.title);
    suggest();
    guide?.language();
  }
  syncLanguage();new MutationObserver(syncLanguage).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  addEventListener('pagehide',save);
  document.addEventListener('submit',e=>{if(/logout/i.test(e.target.action||''))clear();},true);
  document.addEventListener('click',e=>{if(e.target.closest('[data-logout],#logoutAccount,a[href*="logout"],button[data-action="logout"]'))clear();},true);
  try{const saved=JSON.parse(sessionStorage.getItem(storageKey)||'null');if(saved?.owner===owner){filters=saved.filters||{};topic=saved.topic;resultsToken=saved.resultsToken||null;conversationToken=saved.conversationToken||null;questions.push(...(saved.questions||[]));turns=saved.turns||[];for(const turn of turns){const b=bubble(turn.message,turn.user,turn.ar);if(turn.data){const art=diagram(turn.data.visual,turn.ar);if(art)b.append(art);cards(turn.data.results,b,turn.data.filters,null,turn.ar);for(const source of turn.data.sources||[]){if(source.url?.startsWith('/')&&!source.url.startsWith('//')){const a=el('a',source.title,'ka-details');a.href=source.url;b.append(a);}}}}if(turns.length){panel.querySelector('.ka-welcome')?.remove();suggestions.remove();}if(saved.open)open(true);}else clear();}catch{clear();}
  function bubble(value,user=false,ar=arabic){const row=el('div',null,'ka-message'+(user?' ka-user':''));row.dir=ar?'rtl':'ltr';const wrap=el('div',null,'ka-message-wrap'),label=el('span',user?tr('You','أنت'):'KICKS','ka-message-label');label.dataset.user=String(user);const b=el('div',null,'ka-bubble');b.append(el('div',value,'ka-message-text'));wrap.append(label,b);if(!user){const avatar=el('span',null,'ka-avatar');avatar.setAttribute('aria-hidden','true');avatar.innerHTML=face;row.append(avatar);}row.append(wrap);history.append(row);history.scrollTop=history.scrollHeight;return b;}
  // Thinking indicator, adapted from a dotted-sphere loader: points on a Fibonacci sphere, a bright head travelling round it.
  function sphere(canvas){const ctx=canvas.getContext&&canvas.getContext('2d');if(!ctx)return {stop(){}};const size=56,radius=19,count=170,golden=Math.PI*(3-Math.sqrt(5)),still=matchMedia('(prefers-reduced-motion: reduce)').matches,dpr=Math.min(2,devicePixelRatio||1);canvas.width=canvas.height=Math.round(size*dpr);ctx.setTransform(dpr,0,0,dpr,0,0);const style=getComputedStyle(canvas),rgb=(css,fallback)=>{const m=String(css).match(/^rgba?\((\d+),\s*(\d+),\s*(\d+)/);return m?[+m[1],+m[2],+m[3]]:fallback;},base=rgb(style.color,[7,17,31]),glow=rgb(style.outlineColor,[182,255,72]),tc=Math.cos(.42),ts=Math.sin(.42);let build=still?1:0,time=still?1.2:0,rot=still?.6:0,last=performance.now(),raf=0,dead=false;
    const draw=dt=>{ctx.clearRect(0,0,size,size);time+=dt;rot+=.9*dt;build=Math.min(1,build+dt/.9);const c=Math.cos(rot),s=Math.sin(rot),head=(time*140)%count,mid=size/2;for(let i=0;i<count;i++){const y=1-2*(i+.5)/count,r=Math.sqrt(1-y*y),x=Math.cos(i*golden)*r,z=Math.sin(i*golden)*r,part=Math.max(0,Math.min(1,(build-(1-y)/2*.42)/.58));if(part<=.001)continue;const grown=1-Math.pow(1-part,3),x1=x*c+z*s,z1=-x*s+z*c,y2=y*tc-z1*ts,z2=y*ts+z1*tc,f=3.4/(3.4-z2),depth=(z2+1)/2,near=Math.abs(i-head),v=Math.max(0,1-Math.min(near,count-near)/14),lit=v*v,alpha=Math.min(1,.16+.36*depth*depth+.75*lit)*grown;if(alpha<.01)continue;const mix=k=>Math.round(base[k]+(glow[k]-base[k])*lit);ctx.fillStyle='rgba('+mix(0)+','+mix(1)+','+mix(2)+','+alpha.toFixed(3)+')';ctx.beginPath();ctx.arc(mid+x1*radius*grown*f,mid-y2*radius*grown*f,(.62*(.45+.75*depth)*f+.6*lit)*(.4+.6*grown),0,Math.PI*2);ctx.fill();}};
    const frame=now=>{if(dead)return;const dt=still?0:Math.max(0,Math.min(.05,(now-last)/1000));last=now;draw(dt);if(!still)raf=requestAnimationFrame(frame);};raf=requestAnimationFrame(frame);return {stop(){dead=true;cancelAnimationFrame(raf);}};}
  function thinking(){const row=el('div',null,'ka-thinking-row');row.dir=arabic?'rtl':'ltr';row.innerHTML='<canvas class="ka-orb" aria-hidden="true"></canvas><div class="ka-thinking-text" aria-hidden="true"><span class="ka-stage"></span><span class="ka-slow" hidden></span></div><span class="ka-sr"></span><button type="button" class="ka-cancel"></button>';history.append(row);history.scrollTop=history.scrollHeight;
    const stage=row.querySelector('.ka-stage'),slow=row.querySelector('.ka-slow'),steps=()=>tr(['Reading your question','Searching fields and games','Picking the best matches','Writing the answer'],['أقرأ سؤالك','أبحث في الملاعب والمباريات','أختار الأنسب لك','أكتب الرد']);let step=0;const started=Date.now();const show=()=>{stage.textContent=steps()[step];stage.classList.remove('ka-swap');void stage.offsetWidth;stage.classList.add('ka-swap');};show();row.querySelector('.ka-sr').textContent=tr('Thinking…','لحظة…');const cancel=row.querySelector('.ka-cancel');cancel.textContent=tr('Cancel','إلغاء');cancel.setAttribute('aria-label',tr('Cancel request','إلغاء الطلب'));cancel.onclick=()=>{cancelled=true;activeRequest?.abort();};
    const timer=setInterval(()=>{const seconds=Math.floor((Date.now()-started)/1000);if(step<steps().length-1){step++;show();}if(seconds>=8){slow.hidden=false;slow.textContent=tr('Still working · '+seconds+'s','ما زلت أعمل · '+seconds+' ث');}},1400);const orb=sphere(row.querySelector('canvas'));
    return {stop(){clearInterval(timer);orb.stop();row.remove();}};}
  function open(value,focus=true){if(!value){showQuestions(false);guide?.silence();}clearTimeout(closeTimer);dock.classList.toggle('ka-active',value);backdrop.hidden=!value;if(value){previousOverflow??=document.body.style.overflow;document.body.style.overflow='hidden';}else{document.body.style.overflow=previousOverflow??'';previousOverflow=undefined;}if(value){panel.hidden=false;setMood('wave',1700);requestAnimationFrame(()=>panel.classList.add('ka-open'));if(focus)input.focus();else panel.querySelector('.ka-close').focus();}else{panel.classList.remove('ka-open');closeTimer=setTimeout(()=>{if(!panel.classList.contains('ka-open'))panel.hidden=true;},220);launch.focus();}launch.setAttribute('aria-expanded',String(value));save();}
  launch.onclick=()=>open(!panel.classList.contains('ka-open'));panel.querySelector('.ka-close').onclick=()=>open(false);backdrop.onclick=()=>open(false);expand.onclick=()=>{panel.classList.toggle('ka-expanded');labelExpand();input.focus();};panel.onkeydown=e=>{if(e.key==='Escape'){e.preventDefault();if(!quick.hidden){showQuestions(false);toggle.focus();return;}if(panel.classList.contains('ka-expanded')){panel.classList.remove('ka-expanded');labelExpand();}else open(false);}if(e.key==='Tab'){const controls=[...panel.querySelectorAll('button:not(:disabled),textarea,a[href]')].filter(x=>x.getClientRects().length);const first=controls[0],last=controls.at(-1);if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}}};
  panel.querySelector('.ka-reset').onclick=()=>{if(busy)return;guide?.silence();clear();history.replaceChildren();const w=el('div',null,'ka-welcome');w.innerHTML=welcomeHTML();history.append(w,suggestions);syncLanguage();input.focus();save();};
  history.addEventListener('scroll',()=>{latest.hidden=history.scrollHeight-history.scrollTop-history.clientHeight<120;},{passive:true});
  if(window.visualViewport){const resize=()=>{panel.style.setProperty('--ka-viewport',visualViewport.height+'px');panel.style.setProperty('--ka-keyboard',Math.max(0,innerHeight-visualViewport.height-visualViewport.offsetTop)+'px');};visualViewport.addEventListener('resize',resize);resize();}
  const token=()=>{try{return JSON.parse(document.querySelector('#kicks-auth-state')?.textContent||'{}').token||'';}catch{return '';}};
  // Rules diagrams drawn inline as SVG; labels follow the language of the question.
  function diagram(key,ar){
    const T=(en,a)=>ar?a:en,K=matchMedia('(max-width: 600px)').matches?1.18:1;
    const NAVY='#0e1c2f',INK='#eef7f0',MUTED='#a9b9cc',lime='#b6ff48',blue='#7aa7ff',amber='#ffcf4a',red='#ff6b6b';
    const uid=Math.random().toString(36).slice(2,8);
    // Anchors are geometric (start = text extends right of x); Arabic lines are right-to-left, so start/end swap.
    const anc=a=>ar?({start:'end',end:'start'}[a]||'middle'):(a||'middle');
    const text=(x,y,s,o={})=>`<text x="${x}" y="${y}" font-size="${((o.size||10.5)*K).toFixed(1)}" font-weight="${o.weight||700}" fill="${o.fill||INK}" text-anchor="${anc(o.anchor)}"${ar?' direction="rtl"':''}>${s}</text>`;
    // A label on a small rounded plate; the plate is sized to the text once the figure is on screen.
    const tag=(x,y,s,o={})=>`<g class="ka-tag"><rect rx="5" fill="${o.bg||'rgba(8,18,32,.82)'}"${o.line?` stroke="${o.line}" stroke-width="1"`:''}/>${text(x,y,s,{...o,fill:o.fill||INK})}</g>`;
    const grass=(h)=>`<rect width="320" height="${h}" fill="#196239"/>`+Array.from({length:10},(_,i)=>i%2?'':`<rect x="${i*32}" width="32" height="${h}" fill="#1c6c3f"/>`).join('')+`<rect width="320" height="${h}" fill="url(#g${uid})"/>`;
    const L=`fill="none" stroke="#fff" stroke-opacity=".78" stroke-width="1.6"`;
    const man=(x,y,c,o={})=>`<circle cx="${x}" cy="${y+1.6}" r="8.6" fill="#000" opacity=".28"/><circle cx="${x}" cy="${y}" r="8" fill="${c}" stroke="${NAVY}" stroke-width="2"/>`+(o.ring?`<circle cx="${x}" cy="${y}" r="13" fill="none" stroke="${o.ring}" stroke-width="2" stroke-dasharray="3.5 3"/>`:'');
    const ball=(x,y)=>`<circle cx="${x}" cy="${y}" r="4.6" fill="#fff" stroke="${NAVY}" stroke-width="1.6"/><circle cx="${x}" cy="${y}" r="1.6" fill="${NAVY}"/>`;
    const path=(d,c=lime)=>`<path d="${d}" fill="none" stroke="${c}" stroke-width="2.4" stroke-dasharray="6 4" stroke-linecap="round" marker-end="url(#a${uid})"/>`;
    const measure=(x1,x2,y,s)=>`<g stroke="${lime}" stroke-width="1.8"><line x1="${x1}" y1="${y}" x2="${x2}" y2="${y}"/><line x1="${x1}" y1="${y-5}" x2="${x1}" y2="${y+5}"/><line x1="${x2}" y1="${y-5}" x2="${x2}" y2="${y+5}"/></g>`+tag((x1+x2)/2,y+4,s,{fill:NAVY,bg:lime});
    const goalRight=`<line x1="306" y1="6" x2="306" y2="174" ${L}/><rect x="306" y="74" width="8" height="32" ${L}/>`;
    // Footer: colour key centred under the drawing, first item on the reading side.
    const legend=(items)=>{const w=items.map(([,s])=>s.length*5.4*K+24),gap=12,total=w.reduce((a,b)=>a+b,0)+gap*(items.length-1);let x=(320-total)/2;const order=ar?items.map((_,i)=>items.length-1-i):items.map((_,i)=>i);return order.map(i=>{const [c,s]=items[i],wi=w[i],dot=ar?x+wi-7:x+7,tx=ar?x+wi-18:x+18,out=`<circle cx="${dot}" cy="13" r="5.5" fill="${c}" stroke="${NAVY}" stroke-width="1.5"/>`+text(tx,17,s,{size:10,anchor:ar?'end':'start',fill:MUTED});x+=wi+gap;return out;}).join('');};
    const note=(s)=>text(160,17,s,{size:10,weight:600,fill:MUTED});
    const teams=[[lime,T('Attackers','المهاجمين')],[blue,T('Defenders','المدافعين')],[amber,T('Goalkeeper','الحارس')]];
    const views={
      offside:{title:T('Offside','التسلل'),h:180,alt:T('Offside: an attacker ahead of the second-last defender when the ball is passed is offside','التسلل: المهاجم المتقدم على ثاني آخر مدافع لحظة التمرير بيكون متسلل'),foot:legend(teams),
        body:`${grass(180)}<line x1="10" y1="6" x2="10" y2="174" ${L}/>${goalRight}<rect x="256" y="40" width="50" height="100" ${L}/><rect x="288" y="68" width="18" height="44" ${L}/>
        <line x1="212" y1="24" x2="212" y2="174" stroke="${amber}" stroke-width="2.4" stroke-dasharray="7 5"/>${tag(212,17,T('Offside line','خط التسلل'),{fill:NAVY,bg:amber})}
        ${path('M84 134Q160 170 228 132')}${man(70,140,lime)}${ball(84,134)}${tag(70,163,T('Passer','الممرر'))}
        ${man(212,76,blue)}${tag(196,80,T('2nd-last defender','ثاني آخر مدافع'),{anchor:'end'})}${man(296,90,amber)}${tag(282,94,T('Keeper','الحارس'),{anchor:'end'})}
        ${man(242,126,lime,{ring:red})}${tag(242,155,T('Offside','متسلل'),{fill:NAVY,bg:red})}
        ${man(172,38,lime,{ring:lime})}${tag(154,42,T('Onside','سليم'),{anchor:'end',fill:NAVY,bg:lime})}`},
      penalty:{title:T('Penalty kick','ركلة الجزاء'),h:180,alt:T('Penalty kick from the spot 11 metres out, keeper on the line, everyone else outside the area','ركلة الجزاء من النقطة على بعد 11 متر، والحارس على الخط، والباقي برا المنطقة'),foot:legend(teams),
        body:`${grass(180)}${goalRight}<rect x="201" y="22" width="105" height="136" ${L}/><rect x="278" y="60" width="28" height="60" ${L}/><path d="M201 43.7A58 58 0 0 0 201 136.3" ${L}/><circle cx="236" cy="90" r="2.4" fill="#fff"/>
        ${measure(236,306,170,T('11 m','11 م'))}${man(219,90,lime)}${ball(236,90)}${tag(214,115,T('Taker','المسدد'))}
        ${man(301,90,amber,{ring:amber})}${tag(292,42,T('Keeper on the line','الحارس على الخط'),{anchor:'end'})}
        ${man(150,52,lime)}${man(132,98,blue)}${man(168,138,blue)}${man(108,138,lime)}${tag(84,26,T('Everyone else outside the area','الباقي برا المنطقة'))}`},
      freekick:{title:T('Free kick','الركلة الحرة'),h:180,alt:T('Free kick: the wall stands 9.15 metres from the ball','الركلة الحرة: الحائط على بعد 9.15 متر من الكرة'),foot:note(T('Direct: shoot at once · Indirect: needs a touch','مباشرة: تسديد فوري · غير مباشرة: بدها لمسة')),
        body:`${grass(180)}${goalRight}<rect x="256" y="40" width="50" height="100" ${L}/><rect x="288" y="68" width="18" height="44" ${L}/>
        <path d="M139 39.8A58 58 0 0 1 139 140.2" fill="none" stroke="${amber}" stroke-width="1.8" stroke-dasharray="5 4"/>
        ${path('M118 84Q200 14 292 82')}${man(92,100,lime)}${ball(110,90)}${tag(88,124,T('Kicker','المسدد'))}
        ${[66,82,98,114].map(y=>man(168,y,blue)).join('')}${tag(168,141,T('Wall','الحائط'))}${man(298,96,amber)}
        ${measure(110,168,160,T('9.15 m','9.15 م'))}`},
      corner:{title:T('Corner kick','الركنية'),h:180,alt:T('Corner kick from the corner arc; a goal can be scored directly and there is no offside','الركنية من قوس الزاوية، وممكن تسجل منها مباشرة وما في تسلل'),foot:legend(teams),
        body:`${grass(180)}<line x1="10" y1="10" x2="306" y2="10" ${L}/>${goalRight}<rect x="256" y="40" width="50" height="110" ${L}/><rect x="288" y="70" width="18" height="50" ${L}/>
        <circle cx="306" cy="10" r="20" fill="${lime}" opacity=".16"/><path d="M294 10A12 12 0 0 0 306 22" fill="none" stroke="${lime}" stroke-width="2.4"/>
        ${man(284,24,lime)}${ball(299,16)}${path('M294 22Q210 44 246 100')}
        ${man(252,110,lime)}${man(226,132,lime)}${man(238,80,blue)}${man(274,130,blue)}${man(298,96,amber)}
        ${tag(262,46,T('Corner arc','قوس الركنية'),{anchor:'end'})}${tag(96,78,T('Can go straight in','ممكن تسجل منها مباشرة'))}${tag(96,106,T('No offside from a corner','ما في تسلل منها'),{fill:NAVY,bg:lime})}`},
      cards:{title:T('Yellow and red cards','الكروت'),h:120,alt:T('Yellow card is a caution; two yellows make a red; a red card is a sending-off','الأصفر إنذار، وإنذارين بيساووا طرد، والأحمر طرد'),foot:note(T('After a red card the team plays with one player fewer','بعد الطرد الفريق بيكمل بلاعب أقل')),
        body:(()=>{const card=(x,y,c,r=0)=>`<g transform="rotate(${r} ${x+15} ${y+21})"><rect x="${x}" y="${y+2}" width="30" height="42" rx="4" fill="#000" opacity=".3"/><rect x="${x}" y="${y}" width="30" height="42" rx="4" fill="${c}"/><rect x="${x+4}" y="${y+4}" width="5" height="34" rx="2" fill="#fff" opacity=".28"/></g>`;
          const col=(i)=>ar?320-(55+i*105):55+i*105;
          return `<rect width="320" height="120" fill="#13233a"/><line x1="107" y1="14" x2="107" y2="106" stroke="#243a57"/><line x1="213" y1="14" x2="213" y2="106" stroke="#243a57"/>
          ${card(col(0)-15,22,amber)}${tag(col(0),92,T('Caution','إنذار'))}
          ${(()=>{const c=col(1),m=(x)=>ar?2*c-x-30:x;return card(m(c-46),24,amber,ar?10:-10)+card(m(c-32),22,amber,ar?-6:6)+text(ar?c-7:c+7,50,'=',{size:16,fill:MUTED})+card(m(c+16),22,red)})()}${tag(col(1),92,T('Two yellows = red','إنذارين = طرد'))}
          ${card(col(2)-15,22,red)}${tag(col(2),92,T('Straight red','طرد مباشر'),{fill:NAVY,bg:red})}`})()},
      length:{title:T('How long a match lasts','مدة المباراة'),h:110,alt:T('90 minutes: two 45-minute halves with a 15-minute break; extra time and penalties in knockout games','90 دقيقة: شوطين 45 دقيقة واستراحة 15، ووقت إضافي وترجيح بالإقصائيات'),foot:note(T('Extra time and penalties only in knockout games','الإضافي والترجيح بالأدوار الإقصائية بس')),
        body:(()=>{const seg=(x0,w,c,top,bottom,o={})=>{const x=ar?320-x0-w:x0;return `<rect x="${x}" y="26" width="${w}" height="34" rx="8" fill="${c}"${o.dash?` fill-opacity=".14" stroke="${amber}" stroke-width="1.8" stroke-dasharray="5 4"`:''}/>`+(top?text(x+w/2,48,top,{fill:o.dash?amber:NAVY,size:12}):ball(x+w/2,43))+text(x+w/2,o.low?96:80,bottom,{size:9.5,fill:MUTED});};
          return `<rect width="320" height="110" fill="#13233a"/>${seg(10,84,lime,T("45'",'45 د'),T('1st half','الشوط الأول'))}${seg(98,30,'#8e9db0',"15'".replace("'",ar?'':"'"),T('Break','استراحة'),{low:1})}${seg(132,84,lime,T("45'",'45 د'),T('2nd half','الشوط الثاني'))}${seg(222,52,amber,'15+15',T('Extra time','وقت إضافي'),{dash:1})}${seg(278,32,amber,'',T('Pens','ترجيح'),{dash:1,low:1})}`})()},
      positions:{title:T('Player positions','مراكز اللاعبين'),h:230,alt:T('Player positions on the pitch in a 4-3-3','مراكز اللاعبين بالملعب بخطة 4-3-3'),foot:note(T('Attacking left to right · 4-3-3','الهجوم باتجاه اليمين · خطة 4-3-3')),
        body:`${grass(230)}<rect x="8" y="8" width="304" height="214" ${L}/><line x1="160" y1="8" x2="160" y2="222" ${L}/><circle cx="160" cy="115" r="24" ${L}/><rect x="8" y="70" width="34" height="90" ${L}/><rect x="278" y="70" width="34" height="90" ${L}/>
        ${man(26,115,amber)}${man(70,84,lime)}${man(70,146,lime)}${man(98,40,lime)}${man(98,190,lime)}${man(128,115,lime)}${man(186,72,lime)}${man(186,158,lime)}${man(246,40,lime)}${man(246,190,lime)}${man(276,115,lime)}
        ${tag(26,143,T('GK','حارس'))}${tag(70,119,T('Centre-backs','قلب دفاع'))}${tag(98,64,T('Full-back','ظهير'))}${tag(136,143,T('Holding mid','وسط دفاعي'))}${tag(186,96,T('Midfield','وسط'))}${tag(246,64,T('Winger','جناح'))}${tag(276,139,T('Striker','مهاجم'))}`},
      formation:{title:T('Common formations','خطط اللعب'),h:200,alt:T('Two common formations: 4-4-2 and 4-3-3','خطتين مشهورات: 4-4-2 و4-3-3'),foot:note(T('Counted from defence to attack, goalkeeper not included','الأرقام من الدفاع للهجوم، بدون الحارس')),
        body:(()=>{const half=(x,rows,name)=>`<g transform="translate(${x},0)"><rect width="148" height="200" fill="#196239"/><rect x="8" y="26" width="132" height="166" ${L}/><rect x="44" y="166" width="60" height="26" ${L}/><path d="M44 26A30 30 0 0 0 104 26" ${L}/>`+text(74,18,name,{size:13,fill:lime})+rows.map((n,r)=>Array.from({length:n},(_,i)=>man(74+(i-(n-1)/2)*(118/Math.max(n,2)),176-r*40,r?lime:amber)).join('')).join('')+`</g>`;
          return `<rect width="320" height="200" fill="#13233a"/>`+half(ar?164:8,[1,4,4,2],'4-4-2')+half(ar?8:164,[1,4,3,3],'4-3-3')})()},
      fivea:{title:T('Five-a-side','الكرة الخماسية'),h:150,alt:T('Five-a-side: four outfield players and a goalkeeper per team','الخماسي: 4 لاعبين وحارس لكل فريق'),foot:note(T('4 players + a goalkeeper per team','4 لاعبين + حارس لكل فريق')),
        body:`${grass(150)}<rect x="8" y="8" width="304" height="134" rx="10" ${L}/><line x1="160" y1="8" x2="160" y2="142" ${L}/><circle cx="160" cy="75" r="18" ${L}/><path d="M8 45A30 30 0 0 1 8 105M312 45A30 30 0 0 0 312 105" ${L}/>
        ${man(24,75,amber)}${man(70,44,lime)}${man(70,106,lime)}${man(108,75,lime)}${man(140,58,lime)}${man(296,75,amber)}${man(250,44,blue)}${man(250,106,blue)}${man(212,75,blue)}${man(180,92,blue)}`},
    };
    const v=views[key];if(!v)return null;
    const H=28+v.h+(v.foot?26:0),fig=el('figure','','ka-diagram');
    const head=`<rect x="${ar?306:10}" y="9" width="4" height="12" rx="2" fill="${lime}"/>`+text(ar?298:22,19.5,v.title,{size:12.5,anchor:ar?'end':'start'});
    fig.innerHTML=`<svg viewBox="0 0 320 ${H}" role="img" aria-label="${v.alt}" xmlns="http://www.w3.org/2000/svg"><defs><marker id="a${uid}" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5.5" markerHeight="5.5" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="${lime}"/></marker><radialGradient id="g${uid}" cx="50%" cy="45%" r="75%"><stop offset="60%" stop-color="#000" stop-opacity="0"/><stop offset="100%" stop-color="#000" stop-opacity=".28"/></radialGradient></defs><rect width="320" height="${H}" fill="${NAVY}"/>${head}<g transform="translate(0,28)">${v.body}</g>${v.foot?`<g transform="translate(0,${28+v.h})">${v.foot}</g>`:''}</svg>`;
    // Size each label plate to its text once the figure is rendered (it may start inside a closed panel).
    const fit=()=>{let done=false;fig.querySelectorAll('.ka-tag').forEach(g=>{const t=g.querySelector('text'),r=g.querySelector('rect'),b=t.getBBox();if(!b.width)return;done=true;r.setAttribute('x',b.x-5);r.setAttribute('y',b.y-1.5);r.setAttribute('width',b.width+10);r.setAttribute('height',b.height+3);});return done;};
    const watch=new ResizeObserver(()=>{if(fit())watch.disconnect();});watch.observe(fig);
    return fig;
  }
  const userError=e=>e?.userFacing===true?e.message:tr('Something went wrong. Please try again.','تعذّر إكمال الطلب. جرّب مرة ثانية.');
  async function post(path,body){const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),45000);if(path==='chat')activeRequest=controller;try{const r=await fetch('/api/assistant/'+path,{method:'POST',headers:{'Content-Type':'application/json',RequestVerificationToken:token()},body:JSON.stringify(body),signal:controller.signal,cache:'no-store'});if(!r.ok){const ar=/[\u0600-\u06ff]/.test(body&&body.message||'')||document.documentElement.lang==='ar';throw Object.assign(Error(r.status===429?(ar?'وصلت رسائل كثيرة خلال دقيقة. استنى دقيقة وجرّب مرة ثانية.':'Too many messages in a minute. Please wait a minute and try again.'):(ar?'تعذّر البحث حاليًا، حاول مرة ثانية.':'Search is unavailable. Please try again.')),{userFacing:true});}return await r.json();}finally{clearTimeout(timer);}}
  // Arabic wording for the status line the server sends in English.
  function localStatus(text,ar){if(!ar)return text;return text.replaceAll('Registration Open','التسجيل مفتوح').replaceAll('Registration Full','التسجيل ممتلئ').replaceAll('Registration Closed','التسجيل مغلق').replaceAll('Registration Not Open','التسجيل لم يبدأ').replaceAll('In Progress','جارية').replaceAll('Completed','منتهية').replaceAll('Scheduled','مجدولة').replaceAll('Awaiting payment','بانتظار الدفع').replaceAll('Accepted','مقبول').replaceAll('Pending','بانتظار الرد').replaceAll('Rejected','مرفوض').replaceAll('Expired','منتهي').replaceAll('Cancelled','ملغي').replaceAll('Confirmed','مؤكد').replaceAll('Recruiting','يستقبل لاعبين').replaceAll('Closed','مغلق').replaceAll('Withdrawn','منسحب').replaceAll('Declined','مرفوض').replaceAll('Paid','مدفوع').replaceAll('Payment:','الدفع:').replaceAll('incoming','وارد').replaceAll('outgoing','صادر').replaceAll('price not set','السعر غير محدد').replaceAll('registered','فريق مسجل').replaceAll('remaining','متبقي').replaceAll('held','حجز دفع مؤقت').replaceAll('registration closes','يغلق التسجيل').replaceAll('places · free','أماكن · مجانًا').replaceAll('min','دقيقة').replaceAll('Check live schedule','راجع المواعيد المتاحة');}
  // Results render as a swipeable row of cards under the reply text, each with one clear next step.
  function cards(data,host,usedFilters,usedPosition,ar){if(!data.items.length)return;const t=(en,arab)=>ar?arab:en;const place=host.closest?.('.ka-message-wrap')||host;const when=v=>new Date(v).toLocaleString(ar?'ar-JO':'en-GB',{timeZone:'Asia/Amman',dateStyle:'medium',timeStyle:'short'});
    const kinds={fields:[t('Pitch','ملعب'),t('hour','ساعة'),t('Book now','احجز الآن')],games:[t('Open game','مباراة مفتوحة'),t('player','لاعب'),t('Join match','انضم للمباراة')],tournaments:[t('Tournament','بطولة'),t('team','فريق'),t('View & register','التفاصيل والتسجيل')],teams:[t('Team','فريق'),'',t('View team','عرض الفريق')],bookings:[t('Booking','حجز'),t('booking','حجز'),t('Open booking','عرض الحجز')],payments:[t('Payment','دفعة'),t('payment','دفعة'),t('View payment','عرض الدفعة')],challenges:[t('Challenge','تحدي'),t('reservation','حجز'),t('View challenge','عرض التحدي')]};
    const rail=el('div',null,'ka-rail'),box=el('div',null,'ka-results');rail.append(box);
    for(const row of data.items){const [kindName,unit,action]=kinds[row.kind]||[t('Result','نتيجة'),'',t('View details','عرض التفاصيل')];const card=el('article',null,'ka-result');
      if(row.image){const media=el('div',null,'ka-result-media');const image=el('img');image.src=row.image;image.alt='';image.loading='lazy';image.onerror=()=>image.remove();media.append(image,el('span',kindName,'ka-kind'));card.append(media);}
      const body=el('div',null,'ka-result-body'),top=el('div',null,'ka-result-top');top.append(el('h3',row.name));
      if(row.kind!=='teams'&&row.priceKnown!==false){const price=el('p',null,'ka-price');if(Number(row.price)===0)price.append(el('b',t('Free','مجاناً')));else price.append(el('b',String(row.price)),document.createTextNode(t('JOD','دينار')+(unit?' / '+unit:'')));top.append(price);}
      body.append(top);const AREA_AR={'Residential district':'حي سكني','Town centre':'وسط البلد','University district':'منطقة الجامعة','City centre':'وسط المدينة','Sports city':'المدينة الرياضية'},CITY_AR={Amman:'عمّان',Irbid:'إربد',Zarqa:'الزرقاء',Aqaba:'العقبة',Salt:'السلط',Jerash:'جرش',Karak:'الكرك',Madaba:'مادبا',Mafraq:'المفرق',Ajloun:'عجلون',Maan:'معان',"Ma'an":'معان',Tafilah:'الطفيلة',Ramtha:'الرمثا'};const where=[ar?AREA_AR[row.area]||row.area:row.area,ar?CITY_AR[row.city]||row.city:row.city].filter(Boolean).join(t(', ','، '));if(where){const loc=el('p',null,'ka-loc');loc.innerHTML=ic.pin;loc.append(el('span',where));body.append(loc);}
      const chips=el('div',null,'ka-chips'),chip=(svg,text)=>{const c=el('span',null,'ka-chip');c.innerHTML=svg;c.append(el('span',text));chips.append(c);};
      if(row.format)chip(ic.pitch,row.format);if(row.startsAt)chip(ic.clock,when(row.startsAt));if(row.distanceKm!=null){const badge=window.KicksLocation?.distanceBadge(row.distanceKm,'ka-chip ka-distance');if(badge)chips.insertAdjacentHTML('beforeend',badge)}if(!row.image)chips.prepend(el('span',kindName,'ka-chip'));if(chips.children.length)body.append(chips);
      if(row.availability)body.append(el('p',localStatus(row.availability.replace(/\d{4}-\d\d-\d\dT[\d:.+-]+/g,when),ar),'ka-meta'));
      const link=el('a',null,'ka-book');link.href=row.url;link.setAttribute('aria-label',action+': '+row.name);link.append(el('span',action));link.insertAdjacentHTML('beforeend',ic.arrow);body.append(link);card.append(body);box.append(card);}
    place.append(rail);
    if(data.items.length>1){const prev=el('button',null,'ka-rail-btn'),next=el('button',null,'ka-rail-btn');prev.type=next.type='button';prev.dataset.dir='prev';next.dataset.dir='next';prev.innerHTML=ic.chevBack;next.innerHTML=ic.chev;prev.setAttribute('aria-label',t('Previous results','النتائج السابقة'));next.setAttribute('aria-label',t('More cards','بطاقات أخرى'));const dots=el('div',null,'ka-dots');dots.setAttribute('aria-hidden','true');for(let i=0;i<data.items.length;i++)dots.append(el('i'));rail.append(prev,next,dots);
      const rtl=()=>getComputedStyle(box).direction==='rtl',step=()=>(box.firstElementChild?.offsetWidth||240)+12;
      const sync=()=>{const max=box.scrollWidth-box.clientWidth,pos=Math.abs(box.scrollLeft);prev.hidden=pos<4;next.hidden=max-pos<4;const index=Math.min(data.items.length-1,Math.round(pos/step()));[...dots.children].forEach((d,i)=>d.classList.toggle('on',i===index));dots.hidden=max<4;};
      prev.onclick=()=>box.scrollBy({left:(rtl()?1:-1)*step()});next.onclick=()=>box.scrollBy({left:(rtl()?-1:1)*step()});box.addEventListener('scroll',sync,{passive:true});if(window.ResizeObserver)new ResizeObserver(sync).observe(box);requestAnimationFrame(sync);setTimeout(sync,450);}
    if((!usedFilters.limit&&data.page*6<data.total)&&data.items.every(x=>["fields","games","tournaments"].includes(x.kind))){const more=el('button',t('More results','المزيد من النتائج'),'ka-more');more.type='button';more.onclick=async()=>{more.disabled=true;try{const next=await post('search',{filters:usedFilters,location:usedPosition,page:data.page+1});more.remove();cards(next,host,usedFilters,usedPosition,ar);}catch(e){more.disabled=false;bubble(userError(e));}};place.append(more);}}
  async function ask(message,voice=false){if(busy||!message.trim())return;
    if(!quick.hidden){showQuestions(false);input.focus();}
    const ar=/[\u0600-\u06ff]/.test(message);
    guide?.silence();
    if(guide?.command(message,ar)){
      input.value='';input.style.height='auto';syncSend();return;
    }
    busy=true;panel.querySelector('.ka-ready').textContent=tr('Thinking…','لحظة…');panel.querySelector('.ka-reset').disabled=true;dock.classList.add('ka-thinking');send.disabled=true;panel.setAttribute('aria-busy','true');panel.querySelector('.ka-welcome')?.remove();suggestions.remove();bubble(message,true,ar);turns.push({message,user:true,ar});save();cancelled=false;const wait=thinking();setMood('thinking');input.value='';input.style.height='auto';syncSend();try{const data=await post('chat',{message,context:filters,location:position,topic,resultsToken,conversationToken,history:questions.slice(-4)});wait.stop();filters=data.filters;topic=data.topic;resultsToken=data.resultsToken||null;conversationToken=data.conversationToken||conversationToken;questions.push(message);if(data.intent==='private'){turns.pop();questions.pop();}else{turns.push({message:data.message,user:false,ar,data});}save();const reply=bubble(data.message,false,ar);if(voice&&panel.classList.contains("ka-open"))guide?.speak(data.message,ar);const art=diagram(data.visual,ar);if(art)reply.append(art);cards(data.results,reply,{...filters},position?{...position}:null,ar);for(const source of data.sources||[]){if(source.url?.startsWith("/")&&!source.url.startsWith("//")){const link=el("a",source.title,"ka-details");link.href=source.url;reply.append(link);}}if(data.requiresLocation)note.textContent=tr('Tap Near me to use your location, or tell me your city.','اضغط قريب مني أو احكيلي بأي مدينة.');setMood('happy',1900);}catch(e){wait.stop();setMood('idle');bubble(e.name==='AbortError'?(cancelled?tr('Request cancelled. Ask again whenever you like.','تم إلغاء الطلب. اسأل من جديد متى ما بدك.'):tr('That took too long. Please try again.','الطلب أخذ وقت طويل، حاول مرة ثانية.')):userError(e));}finally{wait.stop();activeRequest=null;cancelled=false;busy=false;panel.querySelector('.ka-ready').textContent=tr('Ready','جاهز');panel.querySelector('.ka-reset').disabled=false;dock.classList.remove('ka-thinking');send.disabled=false;panel.removeAttribute('aria-busy');history.scrollTop=history.scrollHeight;if(!panel.hidden)input.focus();}}
  panel.querySelector('form').onsubmit=e=>{e.preventDefault();ask(input.value);};input.onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();panel.querySelector('form').requestSubmit();}};input.oninput=()=>{input.style.height='auto';input.style.height=Math.min(input.scrollHeight,112)+'px';syncSend();if(!busy)setMood(input.value.trim()?'listening':'idle');};input.addEventListener('blur',()=>{if(!busy)setMood('idle');});
  panel.querySelector('[data-near]').onclick=()=>{if(busy)return;window.KicksLocation?.request(window.KicksLocation.radiusKm,note,loc=>{position=loc;panel.querySelector('[data-clear]').hidden=false;note.textContent=tr('Within 40 km · Distances are approximate, not driving distances.','ضمن ٤٠ كم · المسافات تقريبية وليست مسافة الطريق.');ask(tr('Find nearby fields','بدي ملاعب قريبة'));});};panel.querySelector('[data-clear]').onclick=()=>{position=null;note.textContent='';panel.querySelector('[data-clear]').hidden=true;};
  window.KicksAssistant={open:()=>open(true),ask,panel,search:async(f,loc)=>{open(true);filters=f;position=loc;const host=bubble(tr('Here are your matches.','هاي النتائج المناسبة.'));cards(await post('search',{filters,location:position,page:1}),host,{...filters},position,arabic);}};
})();
