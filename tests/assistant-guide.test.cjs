const test=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const source=require('node:fs').readFileSync('wwwroot/js/assistant-guide.js','utf8');

function setup(role,language='en',voices=[{name:'Taim',lang:'ar-JO'},{name:'Andrew',lang:'en-US'}]){
  const buttons={},requests=[],routes=[],spoken=[],events={},opens=[];
  let recognition;
  function element(){
    return {lastElementChild:{},setAttribute(){},contains(){return false},append(b){buttons[b.className]=b},prepend(){},
      after(node){buttons.status=node},focus(){},classList:{add(){},remove(){}}};
  }
  const document={body:element(),createElement:element,documentElement:{...element(),lang:language},querySelector:()=>null};
  const window={setTimeout:fn=>{events.timeout=fn;return 1},clearTimeout:()=>delete events.timeout,addEventListener:(k,v)=>events[k]=v,removeEventListener:k=>delete events[k],
    SpeechRecognition:class{start(){recognition=this}stop(){}abort(){}},
    SpeechSynthesisUtterance:class{constructor(text){this.text=text}},
    speechSynthesis:{addEventListener:(k,v)=>events[k]=v,removeEventListener:k=>delete events[k],getVoices:()=>voices.slice(),cancel(){},speak:u=>spoken.push(u)}};
  const location={pathname:'/Pages/Fields/fields.html',hash:'',assign:url=>routes.push(url)};
  vm.runInNewContext(source,{window,location,document,addEventListener:window.addEventListener});
  const guide=window.KicksGuide({panel:{querySelector:s=>s==='form'?element():null},dock:{},profile:{role},
    tr:(en,ar)=>language==='ar'?ar:en,open(value){opens.push(value)},bubble(){},busy:()=>false,ask:(...args)=>requests.push(args),icon:()=>''});
  guide.language();
  return {buttons,guide,requests,routes,spoken,events,opens,recognition:()=>recognition};
}

test('picking reads in place without activation or reopening the chat',()=>{
  const {buttons,events,spoken,opens}=setup(null,'ar');
  buttons['ka-guide-wand'].onclick();
  let prevented=false;
  const target={closest:selector=>selector.startsWith('a,button')?target:null,
    getAttribute:()=>null,innerText:'Near me'};
  events.click({type:'click',target,preventDefault(){prevented=true},stopImmediatePropagation(){}});
  assert.ok(prevented);
  assert.deepEqual(opens,[false]);
  assert.match(spoken[0].text,/أربعين/);
  assert.equal(events.click,undefined);
  const stop=buttons['ka-pick-cancel ka-reading'];
  assert.equal(stop.hidden,false);
  stop.onclick();
  assert.equal(stop.hidden,true);
});

test('navigation is explicit, local and role-aware',()=>{
  const {guide,routes}=setup('player');
  for(const q of ['وديني على صفحة البطولات','انقلني لحجوزاتي','take me to my bookings','open world football'])guide.command(q,false);
  assert.deepEqual(routes,['/Pages/Tournaments/tournaments.html','/Pages/Dashboard/player.html#bookings','/Pages/Dashboard/player.html#bookings','/Pages/World/world.html']);
  for(const q of ['open https://example.org','open //example.org','open AI Tools','open settings','cancel my booking','where are my bookings?'])guide.command(q,false);
  assert.equal(routes.length,4);
  guide.command('وديني عالصفحة الرئيسية',true);
  assert.equal(routes.at(-1),'/index.html');
  const guest=setup(null);
  guest.guide.command('افتح حجوزاتي',true);
  assert.equal(guest.routes.length,0);
  assert.match(guest.spoken[0].text,/دخولك/);
});
test('Arabic and English page requests read the actual route',()=>{
  const {guide,spoken}=setup(null);
  guide.command('اشرحلي عن الصفحة الي انا فيها الان',true);
  guide.command('Explain the page I am on',false);
  assert.match(spoken[0].text,/الملاعب/);
  assert.match(spoken[1].text,/Fields/);
  assert.deepEqual(spoken.map(u=>u.lang),['ar-JO','en-US']);
});
test('only final speech is submitted, interrupted or denied capture sends nothing',()=>{
  const {buttons,recognition,requests,guide}=setup(null,'ar');
  const mic=buttons['ka-guide-mic'];
  mic.onclick();
  const r=recognition();
  assert.equal(r.lang,'ar-JO');
  const result=isFinal=>({resultIndex:0,results:[{0:{transcript:'ابحث عن ملعب'},isFinal}]});
  r.onresult(result(false));
  assert.equal(requests.length,0);
  r.onresult(result(true));
  r.onresult(result(true));
  mic.onclick();
  recognition().onerror({error:'not-allowed'});
  assert.match(buttons.status.textContent,/المايك/);
  mic.onclick();
  guide.silence();
  recognition().onresult(result(true));
  assert.deepEqual(requests,[['ابحث عن ملعب',true]]);
});

test('voice prefers natural Jordanian and American English and retries locally',()=>{
  const local={name:'Microsoft Naayf',lang:'ar-SA',localService:true};
  const jordan={name:'Microsoft Taim Online (Natural)',lang:'ar-JO',localService:false};
  const us={name:'Andrew Natural',lang:'en-US',localService:false};
  const {guide,spoken}=setup(null,'en',[{name:'Microsoft Sana Online (Natural)',lang:'ar-JO',default:true},{name:'Ava Natural',lang:'en-US',default:true},local,us,{name:'Hamed Natural',lang:'ar-EG'},jordan]);
  guide.speak('KICKS • ٥v٥ في Amman الساعة ١٩:٣٠، 3 JOD',true);
  assert.equal(spoken[0].voice,jordan);
  assert.match(spoken[0].text,/5 ضد 5 في عَمّان الساعة 7 و30 دقيقة مساءً، 3 دينار أردني/);
  spoken[0].onerror({error:'network'});
  assert.equal(spoken[1].voice,local);
  guide.speak('KICKS • 5v5',false);
  assert.equal(spoken[2].voice,us);
  assert.equal(spoken[2].text,'Kicks. 5 versus 5');
});

test('long answers stop immediately, replay and ignore old callbacks',()=>{
  const {guide,spoken}=setup(null);
  const button={setAttribute(name,value){this[name]=value}};
  const text='Find a pitch in Amman. '.repeat(13).trim();
  guide.speak(text,false,false,button);
  assert.equal(button['aria-pressed'],'true');
  guide.speak(text,false,false,button);
  assert.equal(button['aria-pressed'],'false');
  guide.speak(text,false,false,button);
  spoken[0].onend();
  assert.equal(spoken.length,2);
  for(let i=1;i<spoken.length;i++)spoken[i].onend();
  assert.equal(spoken.slice(1).map(u=>u.text).join(' '),text);
  assert.equal(button['aria-pressed'],'false');
});

test('waits for a male voice, never speaks with a female or unknown default',()=>{
  const voices=[{name:'Google UK English Female',lang:'en-GB'}, {name:'Zira',lang:'en-US'}, {name:'Default',lang:'en-US'}];
  const {guide,events,spoken}=setup(null,'en',voices);
  guide.speak('Hello',false);
  assert.equal(spoken.length,0);
  voices.push({name:'Google UK English Male',lang:'en-GB'});
  events.voiceschanged();
  assert.equal(spoken[0].voice,voices.at(-1));
  assert.equal(events.timeout,undefined);
  spoken[0].onerror({error:'network'});
  assert.equal(spoken.length,1);
  guide.speak('مرحبا',true);
  guide.silence();
  assert.equal(events.voiceschanged,undefined);
  assert.equal(events.timeout,undefined);
});
