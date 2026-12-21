// Page guidance stays local. Only ordinary chat questions use the existing chat service.
window.KicksGuide = function ({panel, dock, profile, ask, open, bubble, busy, tr, icon}) {
  const form=panel.querySelector('form');
  const tools=document.createElement('div');
  tools.className='ka-guide';
  form.prepend(tools);
  const status=document.createElement('div');
  status.className='ka-guide-status';
  status.setAttribute('role','status');
  tools.after(status);
  function button(name, path){
    const b=document.createElement('button');
    b.className='ka-guide-'+name;
    b.type='button';
    b.innerHTML=icon('<path d="'+path+'"/>')+'<span></span>';
    tools.append(b);
    return b;
  }
  const wand=button('wand','M3 18 15 6l3 3L6 21zM12 9l3 3M5 3v5M2.5 5.5h5M19 14v6m-3-3h6M19 2v3m-1.5-1.5h3');
  const page=button('page','M5 3h14v18H5zM9 8h6m-6 4h6m-6 4h3');
  const lang=button('lang','M3 5h11M8 2v3m4 0Q10 14 3 16M5 9l6 6m2 6 4-11 4 11m-6-4h4');
  const mic=button('mic','M9 5a3 3 0 0 1 6 0v6a3 3 0 0 1-6 0zM5 10a7 7 0 0 0 14 0M12 17v5m-4 0h8');
  const stop=button('stop','M6 6h12v12H6z');
  const speech=window.speechSynthesis;
  const reading=document.createElement('button');
  reading.type='button';
  reading.className='ka-pick-cancel ka-reading';
  reading.hidden=true;
  reading.onclick=silence;
  document.body.append(reading);
  const Recognizer=window.SpeechRecognition||window.webkitSpeechRecognition;
  let ar=false,rec=null,utterance=null,selecting=false,marked=null;
  function label(b,text,title=text){
    b.lastElementChild.textContent=text;
    b.title=title;
    b.setAttribute('aria-label',title);
  }
  function labels(){
    label(wand,tr('Explain item','اشرح عنصر'),tr('Pick anything on the page to explain','حدّد أي عنصر لشرحه'));
    label(page,tr('This page','هاي الصفحة'),tr('Explain this page','اشرح الصفحة الحالية'));
    label(lang,ar?'AR':'EN',tr('Voice language','لغة الصوت')+' · '+(ar?'العربية':'English'));
    label(mic,rec?tr('Finish','إنهاء'):tr('Speak','احكي'),rec?tr('Finish speaking','إنهاء الكلام'):tr('Speak to KICKS','احكي مع كيكس'));
    label(stop,tr('Stop','إيقاف'),tr('Stop reading','أوقف القراءة'));
    mic.setAttribute('aria-pressed',String(!!rec));
    stop.hidden=!utterance&&!cancelVoiceWait;
    mic.hidden=!!utterance||!!cancelVoiceWait;
  }
  let activeButton=null, cancelVoiceWait=null;
  function setReader(button){
    activeButton?.setAttribute('aria-pressed','false');
    activeButton=button;
    activeButton?.setAttribute('aria-pressed','true');
  }
  function silence(){
    cancelVoiceWait?.();
    setReader(null);
    reading.hidden=true;
    if(utterance){utterance=null;speech.cancel();}
    if(rec){const r=rec;rec=null;r.abort();}
    status.textContent='';
    labels();
  }
  // Web Speech has no standard gender field. Match complete voice names, never the device default.
  function maleVoice(v){
    const name=(v.name+' '+(v.voiceURI||'')).replace(/[_-]/g,' ').replace(/Neural\b/gi,'');
    if(/\bfemale\b/i.test(name))return false;
    if(/\bmale\b/i.test(name))return true;
    return /^ar/i.test(v.lang)
      ? /\b(Taim|Taym|Naayf|Nayef|Hamed|Shakir|Rami|Laith|Hamdan|Salman|Omar|Fahed|Jamal|Bassel|Moaz|Ali|Abdullah|Kareem|Tarik|Maged|Majed|Majid)\b|(?:^|\s)(?:تيم|نايف|طارق|ماجد)(?=$|\s)/i.test(name)
      : /\b(Andrew|Brian|Guy|Christopher|Eric|Roger|Steffan|Ryan|Thomas|William|James|Liam|David|Mark|George|Richard|Ravi|Alex|Daniel|Fred|Aaron|Oliver|Arthur|Evan|Tom|Nathan|Lee|Gordon|Reed|Rocko|Grandpa|Eddy)\b/i.test(name);
  }
  function voiceOptions(arabic){
    const locales=arabic?['ar-jo','ar-ps','ar-lb','ar-sy','ar-sa','ar-eg']:['en-us','en-gb','en-au','en-ca'];
    const lang=v=>v.lang.toLowerCase().replace('_','-');
    function score(v){
      const index=locales.indexOf(lang(v));
      const quality=/natural|neural|premium|enhanced/i.test(v.name)?100:/google/i.test(v.name)?40:0;
      return quality+(index<0?0:30-index*4)+(v.default?1:0);
    }
    return speech.getVoices().filter(v=>lang(v).split('-')[0]===(arabic?'ar':'en')&&maleVoice(v))
      .sort((a,b)=>score(b)-score(a));
  }
  function narration(text,arabic){
    const clean=text.replace(/\[([^\]]+)\]\([^)]+\)/g,'$1').replace(/https?:\/\/\S+/gi,'')
      .replace(/[*_#`]/g,' ').replace(/\p{Extended_Pictographic}|\uFE0F/gu,'')
      .replace(/[٠-٩]/g,d=>String(d.charCodeAt(0)-1632))
      .replace(/\bKICKS\b/gi,arabic?'كِيكس':'Kicks')
      .replace(/\bJOD\b/gi,arabic?'دينار أردني':'Jordanian dinars')
      .replace(/(\d+)\s*[vV×]\s*(\d+)/g,arabic?'$1 ضد $2':'$1 versus $2')
      .replace(/\s*[·|•\n]+\s*/g,'. ').replace(/\s+/g,' ').trim();
    if(!arabic)return clean;
    return clean.replace(/\b([01]?\d|2[0-3]):([0-5]\d)\b(?!\s*[ap]m)/gi,(_,h,m)=>
      (+h%12||12)+(+m?' و'+Number(m)+' دقيقة':'')+(+h<12?' صباحاً':' مساءً'))
      .replace(/\bAmman\b/gi,'عَمّان').replace(/\bIrbid\b/gi,'إربد')
      .replace(/\bOpen games\b/gi,'المباريات المفتوحة').replace(/\bNear me\b/gi,'قريب منّي')
      .replace(/\bFields\b/gi,'الملاعب').replace(/\bTeams\b/gi,'الفِرَق')
      .replace(/\bTournaments\b/gi,'البُطولات').replace(/\bAI\b/gi,'الذكاء الاصطناعي');
  }
  // Keep long answers short enough for mobile engines, breaking at punctuation first.
  function phrases(text){
    const chunks=[];
    while(text.length>160){
      const head=text.slice(0,160);
      const boundary=Math.max(head.lastIndexOf('. '),head.lastIndexOf('، '),head.lastIndexOf('؟ '),head.lastIndexOf('! '));
      const end=boundary>50?boundary+1:head.lastIndexOf(' ')>0?head.lastIndexOf(' '):160;
      chunks.push(text.slice(0,end));
      text=text.slice(end).trimStart();
    }
    if(text)chunks.push(text);
    return chunks;
  }
  function speak(text,arabic,onPage=false,button=null){
    if(button&&button===activeButton){silence();return;}
    silence();
    const missing=()=>{
      if(onPage){
        reading.textContent=text+'  ×';
        reading.hidden=false;
      }else status.textContent=tr('Voice unavailable. You can read the answer above.','الصوت مش متاح. بتقدر تقرأ الجواب فوق.');
    };
    if(!speech||!window.SpeechSynthesisUtterance)return missing();
    const parts=phrases(narration(text,arabic));
    if(!parts.length)return missing();
    let voice=voiceOptions(arabic)[0];
    setReader(button);
    if(onPage){
      reading.textContent=arabic?'■  إيقاف الصوت':'■  Stop reading';
      reading.hidden=false;
    }
    function read(index,retry=true){
      const u=new window.SpeechSynthesisUtterance(parts[index]);
      u.lang=voice.lang;
      u.voice=voice;
      u.rate=arabic?0.93:0.96;
      u.onend=()=>{
        if(utterance!==u)return;
        if(index+1<parts.length)return read(index+1);
        utterance=null;
        setReader(null);
        reading.hidden=true;
        labels();
      };
      u.onerror=event=>{
        if(utterance!==u)return;
        if(retry&&!['canceled','interrupted','not-allowed'].includes(event.error)){
          const available=voiceOptions(arabic).filter(v=>v.voiceURI!==voice?.voiceURI||v.name!==voice?.name);
          voice=available.find(v=>v.localService)||available[0];
          if(voice)return read(index,false);
        }
        utterance=null;
        setReader(null);
        labels();
        missing();
      };
      utterance=u;
      labels();
      try{speech.speak(u);}catch{u.onerror({});}
    }
    if(voice)return read(0);

    // Some browsers publish installed and online voices in separate batches.
    function loaded(){
      voice=voiceOptions(arabic)[0];
      if(!voice)return;
      cancelVoiceWait();
      read(0);
    }
    const timeout=window.setTimeout(()=>{
      cancelVoiceWait();
      setReader(null);
      labels();
      missing();
    },2200);
    cancelVoiceWait=()=>{
      window.clearTimeout(timeout);
      speech.removeEventListener('voiceschanged',loaded);
      cancelVoiceWait=null;
    };
    speech.addEventListener('voiceschanged',loaded);
    labels();
  }
  speech?.getVoices();
  stop.onclick=silence;
  lang.onclick=()=>{silence();ar=!ar;labels();status.textContent=ar?'الصوت بالعربي':'Voice in English';};
  mic.onclick=()=>{
    if(rec){rec.stop();return;}
    if(busy())return;
    silence();
    if(!Recognizer){status.textContent=tr('Voice input is unavailable here. Try Chrome or type your request.','الإدخال الصوتي مش متاح هون. جرّب كروم أو اكتب طلبك.');return;}
    const r=new Recognizer();
    rec=r;
    r.lang=ar?'ar-JO':'en-US';
    r.interimResults=true;
    r.continuous=false;
    labels();
    status.textContent=tr('Listening…','بسمعك…');
    const failed=error=>{
      if(rec!==r)return;
      rec=null;
      labels();
      status.textContent=['not-allowed','service-not-allowed'].includes(error)?
        tr('Allow microphone access and try again.','اسمح للمتصفح باستخدام المايك وجرّب من جديد.'):
        tr('Couldn’t hear you. Try again or type your request.','ما قدرت أسمعك. جرّب مرة ثانية أو اكتب طلبك.');
    };
    r.onerror=e=>failed(e.error);
    r.onend=()=>failed('no-speech');
    r.onresult=e=>{
      if(rec!==r)return;
      const result=e.results[e.resultIndex], text=result[0].transcript.trim();
      status.textContent=text;
      if(!result.isFinal||!text)return;
      rec=null;
      r.stop();
      status.textContent='';
      labels();
      ask(text.slice(0,500),true);
    };
    try{r.start();}catch{failed('unavailable');}
  };

  const role=['player','owner','admin'].includes(profile?.role)?profile.role:null;
  const dashboard=role?'/Pages/Dashboard/'+role+'.html':'';
  // Only these destinations can be opened. Spoken input never becomes a URL.
  const routes=[
    ['/index.html','home|home page|main|الرئيسية|الرئيسيه|الصفحة الرئيسية|هوم','Home','الرئيسية','Find a pitch to book or join an open game.','هنا يمكنك حجز ملعب أو الانضمام لمباراة مفتوحة.'],
    ['/Pages/Fields/fields.html','fields?|pitches|pitch|venues|ملاعب|الملاعب|الفيلدز|حجز ملعب','Fields','الملاعب','Find a nearby pitch, compare prices and choose a time to play.','هنا يمكنك البحث عن ملعب قريب، ومقارنة الأسعار، واختيار موعد الحجز.'],
    ['/Pages/OpenGames/open-games.html','open games?|games|المباريات المفتوحة|مباريات مفتوحة|المباريات|اوبن جيمز','Open games','المباريات المفتوحة','Choose a match and join as an individual player.','اختر مباراة فيها أماكن متاحة، وانضم إليها حتى لو لم يكن لديك فريق.'],
    ['/Pages/Teams/teams.html','teams?|الفرق|فرق|التيمز','Teams','الفرق','Browse squads, request to join one or create your own team.','تصفح الفرق واطلب الانضمام لفريق أو أنشئ فريقك.'],
    ['/Pages/Challenges/challenges.html','challenges?|التحديات|تحديات','Challenges','التحديات','Find opponents and review match proposals. Captains manage requests.','دور على فريق منافس وشوف عروض المباريات. الكابتن بيدير طلبات التحدي.'],
    ['/Pages/Tournaments/tournaments.html','tournaments?|cups|البطولات|بطولات','Tournaments','البطولات','Check registration, participating teams, fixtures and knockout results.','شوف مواعيد التسجيل والفرق المشاركة وجدول المباريات ونتائج الأدوار.'],
    ['/Pages/World/world.html','world football|world|standings|كرة العالم|كره العالم|الكرة العالمية|ترتيب الانديه|ترتيب الأندية','World Football','كرة العالم','Select a competition to follow fixtures, results and club standings.','اختار الدوري لتتابع مواعيد المباريات والنتائج وترتيب الأندية.'],
    ['/Pages/About/about.html','about|about kicks|من نحن|عن كيكس','About','عن كيكس','See how players, captains and pitch owners use KICKS. Play the move to watch two passes and a goal.','هون بتعرف كيف كيكس بتجمع اللاعبين والكباتن وأصحاب الملاعب. اضغط على شغّل الهجمة، وشوف كيف تمريرتين بصنعوا هدف.'],
    ['/Pages/Contact/contact.html','contact|contact us|تواصل معنا|التواصل','Contact','تواصل معنا','Send feedback or a question to the KICKS team.','ابعث سؤالك أو ملاحظتك لفريق كيكس.'],
    ['/Pages/Auth/login.html','log in|login|sign in|تسجيل الدخول|الدخول','Log in','تسجيل الدخول','Sign in to access your account.','سجّل دخولك للوصول لحسابك.'],
    ['/Pages/Auth/register.html','sign up|register|التسجيل|إنشاء حساب','Sign up','إنشاء حساب','Create a player or pitch owner account.','أنشئ حساب لاعب أو صاحب ملعب.'],
    ['/Pages/Notifications/notifications.html','notifications|الإشعارات|إشعارات','Notifications','الإشعارات','Read your updates and open related items.','تابع آخر المستجدات وافتح التفاصيل من كل إشعار.',true],
    ...[
      ['overview','dashboard|my dashboard|لوحة التحكم|الداشبورد|حسابي','Dashboard','لوحة التحكم'],
      ['profile','my profile|profile|ملفي الشخصي|الملف الشخصي','Profile','الملف الشخصي'],
      ['bookings','my bookings|bookings|reservations|حجوزاتي|الحجوزات','Bookings','الحجوزات'],
      ['messages','messages|my messages|رسائلي|الرسائل','Messages','الرسائل'],
      ['ai-tools','ai tools|pitch planner|أدوات الذكاء الاصطناعي|مخطط الملعب','AI Tools','أدوات الذكاء الاصطناعي','owner'],
      ['teams','my team|فريقي','My team','فريقي','player'],
      ['memberships','my games|مبارياتي','My games','مبارياتي','player'],
      ['registrations','my tournaments|بطولاتي','My tournaments','بطولاتي','player'],
      ['challenges','my challenges|تحدياتي','My challenges','تحدياتي','player'],
      ['fields','my fields|ملاعبي','My fields','ملاعبي','owner'],
      ['games','manage games|إدارة المباريات','Manage games','إدارة المباريات','owner'],
      ['tournaments','manage tournaments|إدارة البطولات','Manage tournaments','إدارة البطولات','owner'],
      ['users','users|المستخدمين|الحسابات','Users','المستخدمين','admin'],
      ['revenue','revenue|الإيرادات','Revenue','الإيرادات','admin'],
      ['feedback','feedback|الملاحظات','Feedback','الملاحظات','admin'],
      ['settings','settings|الإعدادات','Settings','الإعدادات','admin']
    ].map(([hash,words,en,arabic,required])=>[dashboard+'#'+hash,words,en,arabic,'Open '+en+' in your dashboard.','افتح '+arabic+' من لوحة التحكم.',required||true])
  ];

  const normalize=s=>s.toLowerCase().replace(/[أإآ]/g,'ا').replace(/ة/g,'ه').replace(/[\u064b-\u065f]/g,'').replace(/[.?!؟،,]/g,'').replace(/\s+/g,' ').trim();
  const nameOf=(r,a)=>r[a?3:2], description=(r,a)=>r[a?5:4];
  const byPath=path=>routes.find(r=>r[0].toLowerCase()===path.toLowerCase());
  function pageSummary(a){
    const path=location.pathname;
    if(role && path.toLowerCase()===dashboard.toLowerCase()){
      const tabs={
        overview:['Your dashboard shows recent activity. Use the side menu to manage your account.','هون بتشوف ملخص نشاطك وبتقدر تدير حسابك من القائمة الجانبية.'],
        bookings:['Review upcoming and previous reservations. Open a booking for its time and status.','راجع الحجوزات القادمة والسابقة. افتح الحجز لتشوف وقته وحالته.'],
        profile:['Review and update your personal details and profile photo.','هون بتراجع معلومات حسابك وبتقدر تعدّل بياناتك وصورتك.'],
        fields:['Review your field listings, prices and locations.','هون بتراجع الملاعب وأسعارها ومواقعها.'],
        games:['Review open matches and registered players.','هون بتراجع المباريات المفتوحة واللاعبين المسجلين.'],
        tournaments:['Review participating teams, the draw and match results.','هون بتراجع الفرق المشاركة والقرعة ونتائج المباريات.'],
        messages:['Select a conversation to read messages and reply.','اختار محادثة عشان تقرأ الرسائل وترد عليها.'],
        'ai-tools':['Enter the pitch dimensions and any notes to generate a layout. You can move equipment on the plan.','أدخل أبعاد الملعب وأي ملاحظات لتوليد مخطط. بتقدر تحرّك المعدات على المخطط.'],
        teams:['Review your team and its members. Captains can manage join requests.','راجع فريقك وأعضاءه. الكابتن بقدر يدير طلبات الانضمام.'],
        challenges:['Track your team’s challenges and requests.','تابع تحديات فريقك وطلبات المشاركة.'],
        memberships:['Check the open games you joined.','تابع المباريات المفتوحة اللي انضمّيت إلها.'],
        registrations:['Review your tournament registrations.','تابع تسجيلات البطولات.'],
        users:['Review user accounts and applications from pitch owners.','راجع الحسابات وطلبات أصحاب الملاعب.'],
        revenue:['Review payments and revenue.','راجع الدفعات والإيرادات.'],
        settings:['Manage site preferences.','عدّل إعدادات الموقع.'],
        feedback:['Read ratings and feedback sent by visitors.','راجع التقييمات والملاحظات المرسلة من الزوار.']
      };
      return (tabs[location.hash.slice(1)]||tabs.overview)[a?1:0];
    }
    const route=byPath(path==='/'?'/index.html':path);
    if(route)return nameOf(route,a)+'. '+description(route,a);
    const heading=document.querySelector('main h1,#viewTitle')?.innerText.trim().replace(/\s+/g,' ').slice(0,85);
    const title=heading||document.title.split('|')[0];
    const details=[
      ['/Fields/','Review this pitch, choose a day and a free slot, then review the booking.','راجع تفاصيل الملعب، اختار اليوم والوقت المتاح ثم راجع الحجز.'],
      ['/OpenGames/','Check the location, time, fee and remaining places before joining.','راجع الموقع والموعد والرسوم والأماكن المتبقية قبل الانضمام.'],
      ['/Tournaments/','Check the teams, draw and match results for this tournament.','تابع الفرق والقرعة ونتائج مباريات البطولة.'],
      ['/Teams/','Check the squad and available positions before requesting to join.','شوف أعضاء الفريق والمراكز المتاحة قبل تقديم طلب الانضمام.'],
      ['/World/','Follow the match or club details and results.','تابع تفاصيل المباراة أو النادي والنتائج.'],
      ['/Challenges/','Review the proposed game and the opposing team.','شوف تفاصيل المباراة المقترحة والفريق المنافس.']
    ].find(d=>path.toLowerCase().includes(d[0].toLowerCase()));
    const section=document.querySelector('main h2,main p')?.innerText.trim().slice(0,140);
    return title+'. '+(details?details[a?2:1]:section||'');
  }
  function explain(node,a){
    const say=(en,arabic)=>a?arabic:en;
    const clean=s=>(s||'').replace(/\s+/g,' ').trim().slice(0,165);
    if(node.closest('input,textarea,select,[contenteditable=true]')){
      const label=clean(node.labels?.[0]?.innerText||node.getAttribute('aria-label')||node.placeholder);
      return (node.type==='password'?say('Password','كلمة المرور'):label)+' '+say('Enter or select the requested information here.','هون بتدخل أو بتختار المعلومة المطلوبة.');
    }
    const localized=node.getAttribute(a?'data-shell-ar':'data-shell-en')||node.getAttribute(a?'data-ui-ar':'data-ui-en');
    const text=clean(localized||node.getAttribute('aria-label')||node.alt||node.title||node.innerText||node.textContent);
    const match=normalize(text);
    const meanings=[
      [/play move|^replay$|شغل الهجمه|اعاده الهجمه/,'Watch two passes and a shot into the goal.','اضغط هون لتشوف الهجمة على لوحة الملعب، من أول تمريرة لحدّ الهدف.'],
      [/near me|قريب مني|بالقرب مني/,'Find places within forty kilometres of you, starting with the nearest.','يعرض هذا الزر النتائج ضمن أربعين كيلومترًا من موقعك، بدءًا من الأقرب.'],
      [/dark mode|light mode|theme|الوضع الداكن|الوضع الفاتح|المظهر/,'Switch between light and dark colours.','بتبدّل بين المظهر الفاتح والغامق.'],
      [/language|العربيه|english|^en$/,'Switch the website between Arabic and English.','بتغيّر لغة الموقع بين العربي والإنجليزي.'],
      [/account options|خيارات الحساب/,'Open your profile, dashboard or sign out.','من هون بتفتح ملفك ولوحة التحكم أو بتسجّل خروج.'],
      [/notification|اشعار/,'Read recent updates or mark them as read.','شوف آخر الإشعارات أو علّمها كمقروءة.'],
      [/search|بحث/,'Apply the search terms and filters to update the results.','بعرض النتائج حسب كلمات البحث والفلاتر اللي اخترتها.'],
      [/filter|تصفيه|فلتر/,'Narrow down the results using your preferences.','حدّد تفضيلاتك لتقلّل النتائج وتلاقي الأنسب.'],
      [/join game|انضم للمباراه|انضمام للمباراه/,'Request a place in this game. Check the fee before confirming.','اطلب مكان بالمباراة وراجع الرسوم قبل التأكيد.'],
      [/spots left|مقاعد متبقيه|اماكن متبقيه/,'This is the number of players still needed to fill the game.','هذا عدد اللاعبين المطلوبين لاكتمال المباراة.'],
      [/book now|احجز|حجز الان/,'Choose an available time and review the booking before paying.','اختار وقت متاح وراجع تفاصيل الحجز قبل الدفع.'],
      [/price|jod|دينار|السعر/,'Check whether the amount is per player or per hour.','انتبه إذا السعر لكل لاعب أو لكل ساعة.'],
      [/view details|عرض التفاصيل/,'See more information about this item before deciding.','افتح التفاصيل لتشوف معلومات أكثر قبل ما تقرر.'],
      [/favorite|favourite|المفضله/,'Add or remove this item from your favourites.','بتضيف العنصر للمفضلة أو بتشيله منها.']
    ];
    const href=node.getAttribute('href');
    if(href&&node.origin===location.origin){
      if(href.startsWith('#')&&node.closest('#dashNav'))return say('Open the dashboard section: ','افتح قسم ')+text;
      const route=byPath(node.pathname);
      if(route)return nameOf(route,a)+'. '+description(route,a);
    }
    const meaning=meanings.find(([re])=>re.test(match));
    if(meaning)return meaning[a?2:1];
    const section=node.closest('article,section,form,nav,footer,header');
    const heading=clean(section?.querySelector('h1,h2,h3,legend')?.innerText);
    const context=heading&&heading!==text?heading+'. ':'';
    if(node.matches('a,button,[role=button],summary')){
      const state=node.getAttribute('aria-expanded');
      const action=node.matches(':disabled,[aria-disabled=true]')?say('Currently unavailable','الخيار غير متاح حالياً'):
        state!==null?(state==='true'?say('Collapse','إخفاء'):say('Expand','إظهار')):
        node.matches('a')?say('Open','افتح'):say('Choose','اختار');
      return context+action+' '+(text||heading||say('this option','هذا الخيار'))+'.';
    }
    if(node.matches('img,video,canvas,svg'))return say('Visual showing ','عرض مرئي عن ')+(text||heading||pageSummary(a));
    const intro=clean(section?.querySelector('p')?.innerText);
    return context+(text||heading||pageSummary(a))+(intro&&intro!==text&&text.length<65?'. '+intro:'');
  }
  function answer(text,a){
    panel.querySelector('.ka-welcome')?.remove();
    panel.querySelector('.ka-suggestions')?.remove();
    const reply=bubble(text,false,a);
    speak(text,a,false,reply?.querySelector('.ka-listen'));
  }
  const cancel=document.createElement('button');
  cancel.className='ka-pick-cancel';
  cancel.type='button';
  cancel.hidden=true;
  document.body.append(cancel);
  const target=node=>node.closest('a,button,summary,input,textarea,select,[role=button],[contenteditable=true],img,video,canvas,svg,h1,h2,h3,h4,p,li,th,td,label')||node;
  function highlight(e){
    if(!(e.target instanceof Element)||cancel.contains(e.target))return;
    const next=target(e.target);
    if(marked===next)return;
    marked?.classList.remove('ka-outlined');
    marked=next;
    marked.classList.add('ka-outlined');
  }
  function finish(node){
    if(!selecting)return;
    selecting=false;
    marked?.classList.remove('ka-outlined');
    marked=null;
    cancel.hidden=true;
    dock.hidden=false;
    document.documentElement.classList.remove('ka-picking');
    for(const [event,fn] of capture)window.removeEventListener(event,fn,true);
    if(node)speak(explain(node,ar),ar,true);
    else open(true,false);
  }
  function intercept(e){
    if(!selecting)return;
    if(e.type==='keydown'){
      if(e.key==='Tab')return;
      if(!['Escape','Enter',' '].includes(e.key))return;
    }
    e.stopImmediatePropagation();
    if(e.type==='pointerdown'||e.type==='pointerup')return;
    e.preventDefault();
    finish(e.key==='Escape'||cancel.contains(e.target)?null:target(e.target));
  }
  const capture=[['pointerover',highlight],['focusin',highlight],['pointerdown',intercept],['pointerup',intercept],['click',intercept],['auxclick',intercept],['keydown',intercept]];
  wand.onclick=()=>{
    if(busy())return;
    open(false);
    selecting=true;
    panel.hidden=true;
    dock.hidden=true;
    document.documentElement.classList.add('ka-picking');
    cancel.textContent=tr('Pick an item · Cancel ×','حدّد عنصر · إلغاء ×');
    document.body.append(cancel);
    cancel.hidden=false;
    cancel.focus({preventScroll:true});
    for(const [event,fn] of capture)window.addEventListener(event,fn,true);
  };
  page.onclick=()=>{if(!busy())answer(pageSummary(ar),ar);};
  function command(message,a){
    const q=normalize(message).replace(/^(?:(?:please|can you|could you|لو سمحت|ممكن|بدي منك|بدي|باختصار|briefly) )+/,'');
    if(/^(explain|describe|summari[sz]e|walk me through|tell me about|where am i|what is this page|اشرح|تشرح|لخص|فهمني|عرفني|احكيلي|احكي لي|وين انا|شو هاي|شو وظيفه)/.test(q)&&
       /this page|current page|page i['’]?m on|page i am on|where am i|الصفحه|هالصفحه|وين انا/.test(q)){
      answer(pageSummary(a),a);
      return true;
    }
    const verb=/^(?:go to|navigate to|take me to|open|show me|وديني|خذني|انقلني|روح|افتحلي|افتح|انتقل|حولني|وصلني|ودني|رجعني)\s+/;
    if(!verb.test(q))return false;
    const dest=q.replace(verb,'').replace(/^(?:لي )?(?:علي |على |ع |الى |الي )?/,'')
      .replace(/^(?:لل|عال)/,'ال').replace(/^(?:the |ل?صفحه |قسم |الصفحه |صفحات )/,'')
      .replace(/(?: please| page| لو سمحت)$/,'');
    const route=routes.find(r=>r[1].split('|').some(alias=>new RegExp('^(?:ل)?(?:'+normalize(alias)+')$').test(dest)));
    if(!route)return false;
    const required=route[6];
    if(required&&!role){
      answer(a?'سجّل دخولك أولاً عشان تفتح هالصفحة.':'Sign in first to open this page.',a);
      return true;
    }
    if(required&&required!==true&&required!==role){
      answer(a?'هالصفحة مش متاحة لنوع حسابك.':'This page is unavailable for your account.',a);
      return true;
    }
    if(route[0]===location.pathname+location.hash){answer(pageSummary(a),a);return true;}
    open(false);
    location.assign(route[0]);
    return true;
  }
  addEventListener('pagehide',silence);
  return {command,silence,speak,language(){ar=document.documentElement.lang.startsWith('ar');silence();}};
};
