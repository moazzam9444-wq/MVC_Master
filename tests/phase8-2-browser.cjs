'use strict';
// Actual Microsoft Edge; every mutation is gated to a verified restored database.
require('./test-database.cjs')();
require('./test-database.cjs').assertFreePort(5613);
const fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process'),crypto=require('node:crypto');
const {chromium}=require(process.env.KICKS_PLAYWRIGHT_PATH||'C:/Users/USER/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const root=path.resolve(__dirname,'..'),stage=process.env.KICKS_PHASE82_STAGE==='before'?'before':'after';
const base=process.env.KICKS_TEST_URL||'http://127.0.0.1:5630';
if(base!==(stage==='before'?'http://127.0.0.1:5632':'http://127.0.0.1:5630'))throw Error('Only the dedicated isolated capture host is permitted.');
const sourceRoot=stage==='before'?path.resolve(root,'../KicksMvc-safety/phase8-2-baseline'):root;
const dir=path.join(root,'.local/phase8-2',stage+'-premium');fs.mkdirSync(dir,{recursive:true});
const marker='tournament-browser-'+crypto.randomUUID().replaceAll('-',''),reviewToken=crypto.randomBytes(32).toString('hex');
const results=[],errors=[],performance=[],screenshots=[];let browser,bridge,fixtureCreated=false;
function check(ok,name){results.push({passed:!!ok,name});console.log((ok?'PASS: ':'FAIL: ')+name);if(!ok)throw Error(name);}
function fixture(action){const r=cp.spawnSync('dotnet',['tests/Auth.Integration/bin/Release/net10.0/Auth.Integration.dll','--tournament-browser-'+action,marker],{cwd:sourceRoot,encoding:'utf8',windowsHide:true});if(r.status!==0)throw Error('Isolated tournament fixture '+action+' failed.');return action==='setup'?JSON.parse(r.stdout.trim()):null;}
async function ready(url){for(let i=0;i<100;i++){try{if((await fetch(url)).ok)return;}catch{}await new Promise(r=>setTimeout(r,100));}throw Error('Dedicated capture host unavailable.');}
async function pageFor(context){const p=await context.newPage();p.setDefaultTimeout(15000);p.on('pageerror',e=>errors.push({url:p.url(),message:e.message}));return p;}
async function theme(p,value){await p.evaluate(v=>window.KicksTheme?KicksTheme.set(v):document.documentElement.dataset.theme=v,value);}
async function load(p,url){await p.goto(url,{waitUntil:'domcontentloaded'});await p.evaluate(()=>document.fonts.ready);await p.waitForTimeout(180);}
async function capture(p,name,fullPage=true){
 await p.evaluate(async()=>{for(const i of document.images)i.loading='eager';await Promise.all([...document.images].map(i=>i.decode().catch(()=>{})));});
 const file=name+'.png';await p.screenshot({path:path.join(dir,file),fullPage,animations:'disabled'});screenshots.push(file);
}
async function contained(p,name){check(await p.evaluate(()=>{
 if(document.documentElement.scrollWidth>innerWidth+1)return false;
 for(const card of document.querySelectorAll('#sqlTournaments .cup-card')){const image=card.querySelector('.cup-card-image');if(image&&image.getBoundingClientRect().width<card.getBoundingClientRect().width*.9)return false;}
 const sort=document.querySelector('#sortFields');if(sort&&sort.getBoundingClientRect().width<140)return false;
 return true;
}),name+' fits the viewport with readable controls and cards');}
async function inspect(p,name,url,width,mode,shot=true){
 await p.setViewportSize({width,height:width===1440?900:width===768?1024:844});await load(p,url);await theme(p,mode);
 if(name.includes('overview'))await p.locator('#sqlOverview').waitFor();
 check(!/\b(500|Internal Server Error)\b/.test(await p.title()),name+' renders '+width+' '+mode);
 await contained(p,name+' '+width+' '+mode);
 if(shot&&(width===1440||width===390))await capture(p,name+'-'+width+'-'+mode);
 if(name==='home'&&shot)await capture(p,'home-viewport-'+width+'-'+mode,false);
}
async function login(p,origin,role){await load(p,origin+'/Pages/Auth/login.html');await p.locator('#email').fill(marker+'-'+role+'@example.test');await p.locator('#password').fill('TemporaryTournament2026!');await Promise.all([p.waitForNavigation({waitUntil:'domcontentloaded'}),p.locator('#submitAuth').click()]);}
async function post(p,url,data={}){
 const token=await p.evaluate(()=>JSON.parse(document.getElementById('kicks-auth-state').textContent).token);
 const response=await p.request.post(new URL(url,p.url()).href,{form:{...data,__RequestVerificationToken:token}});
 if(!response.ok())throw Error('Isolated fixture request '+url+' returned '+response.status()+': '+(await response.text()).slice(0,160));
 return response.json();
}
async function contrast(p,selector){return p.locator(selector).first().evaluate(el=>{
 const rgb=s=>(s.match(/[\d.]+/g)||[]).map(Number),lum=a=>a.slice(0,3).map(c=>{c/=255;return c<=.04045?c/12.92:((c+.055)/1.055)**2.4}).reduce((n,c,i)=>n+c*[.2126,.7152,.0722][i],0);
 let node=el,bg;while(node){const c=rgb(getComputedStyle(node).backgroundColor);if(c.length===3||c[3]===1){bg=c;break;}node=node.parentElement;}
 const fg=rgb(getComputedStyle(el).color);return bg?(Math.max(lum(fg),lum(bg))+.05)/(Math.min(lum(fg),lum(bg))+.05):null;
});}
(async()=>{
 await ready(base+'/index.html');browser=await chromium.launch({channel:'msedge',headless:true});
 const guest=await browser.newContext({reducedMotion:'reduce'}),p=await pageFor(guest);
 const pages=[['home','/index.html'],['fields','/Pages/Fields/fields.html'],['games','/Pages/OpenGames/open-games.html'],['teams-guest','/Pages/Teams/explore.html'],['challenges-guest','/Pages/Challenges/challenges.html'],['tournaments','/Pages/Tournaments/tournaments.html'],['login','/Pages/Auth/login.html'],['register','/Pages/Auth/register.html?role=owner'],['about','/Pages/About/about.html'],['contact','/Pages/Contact/contact.html'],['denied','/Pages/Auth/access-denied.html'],['missing','/phase82-missing-page']];
 for(const width of [1440,768,390,320])for(const mode of ['light','dark'])for(const [name,url]of pages)await inspect(p,name,base+url,width,mode);
 await p.goto(base+'/index.html');await p.locator('#home-fields-grid[aria-busy=false]').waitFor();
 check(await p.locator('#home-fields-grid .empty-fields-copy').isVisible(),'real empty field directory retains useful next action');
 if(stage==='after'){
  await p.setViewportSize({width:390,height:844});await theme(p,'light');
  await p.locator('#menu-toggle').click();check(await p.locator('#menu-toggle').getAttribute('aria-expanded')==='true','mobile navigation opens with an accessible expanded state');
  check(await p.locator('.premium-links a').filter({hasText:'Teams'}).isVisible()&&await p.locator('.premium-links a').filter({hasText:'Challenges'}).isVisible(),'guest menu retains Teams and Challenges');
  await capture(p,'guest-mobile-menu-390-light',false);await p.keyboard.press('Escape');check(await p.locator('#menu-toggle').getAttribute('aria-expanded')==='false'&&await p.locator('#menu-toggle').evaluate(e=>document.activeElement===e),'Escape closes navigation and restores focus');
  await p.locator('#homeDate').fill('2020-01-01');await p.locator('#homeTime').selectOption('13:00');await p.locator('#homeSearch button[type=submit]').click();check(await p.locator('#homeDate').evaluate(e=>!e.validity.valid),'search retains native date validation');
  for(const fallback of ['no-javascript','no-observer','animation-error']){
   const c=await browser.newContext({javaScriptEnabled:fallback!=='no-javascript',viewport:{width:320,height:844}});
   if(fallback==='no-observer')await c.addInitScript(()=>{delete window.IntersectionObserver;});
   if(fallback==='animation-error')await c.addInitScript(()=>{Element.prototype.animate=()=>{throw Error('Deliberate animation API failure');};});
   const q=await pageFor(c);await load(q,base+'/index.html');check(await q.locator('#homeTitle').isVisible()&&await q.locator('.hero-actions a').first().isVisible(),'hero and primary action survive '+fallback);await contained(q,'fallback '+fallback);await capture(q,'fallback-'+fallback+'-320',false);await c.close();
  }
  const c=await browser.newContext({viewport:{width:1440,height:900},reducedMotion:'no-preference'});
  await c.addInitScript(()=>{window.phase82Metrics={cls:0,longTasks:[]};try{new PerformanceObserver(l=>{for(const e of l.getEntries())if(!e.hadRecentInput)phase82Metrics.cls+=e.value;}).observe({type:'layout-shift',buffered:true});new PerformanceObserver(l=>{for(const e of l.getEntries())phase82Metrics.longTasks.push(e.duration);}).observe({type:'longtask',buffered:true});}catch{}});
  const q=await pageFor(c);await q.goto(base+'/index.html',{waitUntil:'domcontentloaded'});await q.waitForFunction(()=>document.body.dataset.homeMotion==='ready');check(await q.evaluate(()=>document.getAnimations().some(a=>a.playState==='running')),'homepage entrance runs with normal motion');
  await q.emulateMedia({reducedMotion:'reduce'});await q.waitForTimeout(80);check(await q.evaluate(()=>document.getAnimations().filter(a=>a.playState==='running').length===0),'changing reduced motion cancels spatial animation immediately');
  await q.waitForTimeout(700);performance.push(await q.evaluate(()=>({...phase82Metrics,scriptRequests:performance.getEntriesByType('resource').filter(e=>e.initiatorType==='script').length,scriptBytes:performance.getEntriesByType('resource').filter(e=>e.initiatorType==='script').reduce((n,e)=>n+e.encodedBodySize,0),transferBytes:performance.getEntriesByType('resource').reduce((n,e)=>n+e.transferSize,0)})));
  check(performance[0].cls<=.1,'local initial layout shift remains below 0.1');await c.close();
 }
 await guest.close();

 const data=fixture('setup');fixtureCreated=true;
 const ownerContext=await browser.newContext({reducedMotion:'reduce'}),owner=await pageFor(ownerContext);await login(owner,base,'owner');
 // Use the real owner form, not mocked responses or database inserts, for photographic venue states.
 await owner.goto(base+'/Pages/Dashboard/owner.html#fields');await owner.locator('[data-field-edit="'+data.fieldId+'"]').waitFor();await owner.locator('[data-field-edit="'+data.fieldId+'"]').click();
 await owner.locator('#field-Name').fill('Khalda Football Ground');await owner.locator('#field-Area').fill('Khalda');await owner.locator('#field-Description').fill('A local football pitch for five-a-side matches and community games.');
 await owner.locator('#field-Photo').setInputFiles(path.join(root,'wwwroot/assets/opendesign-football/assets/stock/venue-lead.jpg'));
 await owner.locator('#sqlFieldForm button[type=submit]').click();await owner.locator('#sqlFieldDialog').waitFor({state:'hidden'});
 await owner.locator('[data-field-add]').click();
 for(const [name,value]of Object.entries({Name:'Sports City Five-a-side',City:'Amman',Area:'Sports City',HourlyPrice:'0',Description:'Football with friends on a local community pitch.'}))await owner.locator('#field-'+name).fill(value);
 await owner.locator('#field-Format').selectOption('5v5');await owner.locator('[name=AmenityIds]').first().check();
 await owner.locator('#field-Photo').setInputFiles(path.join(root,'wwwroot/assets/opendesign-football/assets/stock/venue-small-2.jpg'));
 await owner.locator('#sqlFieldForm button[type=submit]').click();await owner.locator('#sqlFieldDialog').waitFor({state:'hidden'});
 const otherContext=await browser.newContext({reducedMotion:'reduce'}),other=await pageFor(otherContext);await login(other,base,'other-owner');await other.goto(base+'/Pages/Dashboard/owner.html#fields');await other.locator('[data-field-edit="'+data.otherFieldId+'"]').click();
 await other.locator('#field-Name').fill('Jubaiha Community Pitch');await other.locator('#field-Area').fill('Jubaiha');await other.locator('#field-Description').fill('Space for your squad and your next friendly match.');
 await other.locator('#field-Photo').setInputFiles(path.join(root,'wwwroot/assets/opendesign-football/assets/stock/venue-small-1.jpg'));await other.locator('#sqlFieldForm button[type=submit]').click();await other.locator('#sqlFieldDialog').waitFor({state:'hidden'});await otherContext.close();
 check(true,'isolated populated venue uses the existing owner form and photo upload');
 const day=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Amman'}).format(new Date(Date.now()+7*86400000));
 const gameQuote=await post(owner,'/games/quote',{FieldId:String(data.fieldId),Date:day,Hour:'17',DurationMinutes:'60',Capacity:'12',Title:'Thursday football at Khalda'});
 const game=await post(owner,'/games',{Token:gameQuote.token});
 const tournamentQuote=await post(owner,'/tournaments/quote',{FieldId:String(data.fieldId),Name:'KICKS Community Cup',Description:'A knockout tournament for local teams.',RegistrationOpensLocal:new Date(Date.now()-3600000+10800000).toISOString().slice(0,16),RegistrationClosesLocal:day+'T12:00',StartsLocal:day+'T13:00',EndsLocal:new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Amman'}).format(new Date(Date.now()+40*86400000))+'T23:00',MatchDurationMinutes:'60',Capacity:'8',EntryFee:'0',Prize:'Community trophy',Level:'All levels',System:'Single elimination'});
 const tournament=await post(owner,'/tournaments',{Token:tournamentQuote.token});
 check(game.id>0&&tournament.id>0,'populated games and tournament come from real server workflows');
 const playerContext=await browser.newContext({reducedMotion:'reduce'}),player=await pageFor(playerContext);await login(player,base,'captain1');
 await post(player,'/games/'+game.id+'/join');
 const challenge=await post(player,'/challenges',{FieldId:String(data.fieldId),TargetTeamId:String(data.teamIds[1]),Date:day,Hour:'19',DurationMinutes:'60',Capacity:'10',Title:'Community friendly',Note:'A friendly match between local squads.'});
 const quoteResponse=await player.request.get(base+'/bookings/quote?FieldId='+data.fieldId+'&Date='+day+'&Hour=13&DurationMinutes=60');if(!quoteResponse.ok())throw Error('Booking fixture quote failed');
 const quote=await quoteResponse.json();await post(player,'/bookings',{QuoteToken:quote.quoteToken});
 check(challenge.id>0,'isolated player has real booking, team, game and challenge records');
 for(const width of [1440,768,390,320])for(const mode of ['light','dark']){
  for(const [name,url]of [['home-populated','/index.html'],['fields-populated','/Pages/Fields/fields.html'],['field-details','/Pages/Fields/field-details.html?id='+data.fieldId],['games-populated','/Pages/OpenGames/open-games.html'],['game-details','/Pages/OpenGames/game-details.html?id='+game.id],['teams-player','/Pages/Teams/teams.html'],['challenges-player','/Pages/Challenges/challenges.html'],['tournaments-populated','/Pages/Tournaments/tournaments.html'],['tournament-details','/Pages/Tournaments/tournament-details.html?id='+tournament.id]])await inspect(player,name,base+url,width,mode);
  for(const section of ['overview','bookings','messages','profile'])await inspect(player,'player-'+section,base+'/Pages/Dashboard/player.html#'+section,width,mode);
  for(const section of ['overview','fields','bookings','messages','profile'])await inspect(owner,'owner-'+section,base+'/Pages/Dashboard/owner.html#'+section,width,mode);
 }
 if(stage==='after'){
  for(const q of [player,owner]){
   await q.setViewportSize({width:1440,height:900});check(await q.locator('.premium-links a').filter({hasText:'Teams'}).count()===1&&await q.locator('.premium-links a').filter({hasText:'Challenges'}).count()===1,'authenticated global navigation preserves Teams and Challenges');
  }
  await player.goto(base+'/Pages/Dashboard/player.html#overview');await player.locator('#sqlOverview').waitFor();
  for(const mode of ['light','dark']){await theme(player,mode);check(await contrast(player,'#dashNav a[aria-current] .sidebar-link-label')>=4.5,'active workspace navigation has readable '+mode+' contrast');check(await contrast(player,'.stat-card .stat-top')>=4.5,'metric labels have readable '+mode+' contrast');}
  await player.locator('.stat-card').first().focus();await player.keyboard.press('Enter');await player.waitForFunction(()=>document.activeElement.id==='viewTitle');check(true,'dashboard metric navigation keeps keyboard focus at the destination');
 }
 for(const width of [1440,768,390,320])for(const mode of ['light','dark']){
  await owner.setViewportSize({width,height:844});await owner.goto(base+'/Pages/Dashboard/owner.html#fields');await owner.locator('[data-field-add]').click();await owner.locator('#sqlFieldDialog[open]').waitFor();await theme(owner,mode);await contained(owner,'field dialog '+width+' '+mode);
  check(await owner.locator('#sqlFieldDialog').evaluate(e=>e.scrollWidth<=e.clientWidth+1),'field dialog controls are not clipped '+width+' '+mode);
  if(width===1440||width===390)await capture(owner,'owner-field-dialog-'+width+'-'+mode,false);
  await owner.locator('#sqlFieldForm [type=submit]').click();await owner.locator('.p81-error-summary').waitFor();check(await owner.evaluate(()=>document.activeElement.classList.contains('p81-error-summary')),'invalid field form focuses its summary '+width+' '+mode);await owner.keyboard.press('Escape');
 }
 const log=fs.openSync(path.join(dir,'admin-bridge.log'),'w');bridge=cp.spawn('dotnet',['tests/Auth.Integration/bin/Release/net10.0/Auth.Integration.dll','--browser-bridge'],{cwd:sourceRoot,env:{...process.env,KICKS_BROWSER_MARKER:'auth-browser-'+crypto.randomUUID().replaceAll('-',''),KICKS_REVIEW_TOKEN:reviewToken},stdio:['ignore',log,log],windowsHide:true});await ready('http://127.0.0.1:5613/Pages/Auth/login.html');
 const adminContext=await browser.newContext({reducedMotion:'reduce'});await adminContext.addCookies([{name:'Kicks.TestReviewer',value:reviewToken,url:'http://127.0.0.1:5613',httpOnly:true,sameSite:'Strict'}]);const admin=await pageFor(adminContext);
 for(const width of [1440,768,390,320])for(const mode of ['light','dark'])for(const section of ['overview','users','fields','bookings','revenue','settings','messages','profile'])await inspect(admin,'admin-'+section,'http://127.0.0.1:5613/Pages/Dashboard/admin.html#'+section,width,mode);
 if(stage==='after'){
  await admin.setViewportSize({width:1440,height:900});check(await admin.locator('.premium-links a').filter({hasText:'Teams'}).count()===1&&await admin.locator('.premium-links a').filter({hasText:'Challenges'}).count()===1,'administrator retains both community links');
  check(await admin.locator('#dashNav a[href="#users"]').count()===1,'administrator management navigation remains available');
 }
 check(errors.length===0,'no JavaScript runtime errors across the captured journeys');
 await adminContext.close();await ownerContext.close();await playerContext.close();
})().catch(e=>{if(results.at(-1)?.passed!==false)results.push({passed:false,name:e.message});console.error(e.stack);process.exitCode=1;}).finally(async()=>{
 if(browser)await browser.close();if(bridge){bridge.kill();await new Promise(r=>setTimeout(r,250));}if(fixtureCreated)fixture('cleanup');
 const report={stage,passed:results.filter(r=>r.passed).length,failed:results.filter(r=>!r.passed).length,skipped:0,results,errors,performance,screenshots};fs.writeFileSync(path.join(dir,'result.json'),JSON.stringify(report,null,2));console.log(JSON.stringify({stage,passed:report.passed,failed:report.failed,skipped:0,screenshots:screenshots.length}));
});
