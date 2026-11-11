'use strict';
require('./test-database.cjs')();
require('./test-database.cjs').assertFreePort(5613);
const fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process'),crypto=require('node:crypto');
const {chromium}=require(process.env.KICKS_PLAYWRIGHT_PATH||'C:/Users/USER/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const root=path.resolve(__dirname,'..'),base=process.env.KICKS_TEST_URL,dir=path.join(root,'.local/phase8-1/targeted');
if(base!=='http://127.0.0.1:5630')throw Error('Use the isolated Phase 8.1 host on 5630.');
fs.mkdirSync(dir,{recursive:true});
const marker='booking-browser-'+crypto.randomUUID().replaceAll('-',''),reviewToken=crypto.randomBytes(32).toString('hex');
let browser,bridge,created=false;const results=[],errors=[],performance=[];
function check(ok,name){results.push({passed:!!ok,name});console.log((ok?'PASS: ':'FAIL: ')+name);if(!ok)throw Error(name);}
function fixture(action){const r=cp.spawnSync('dotnet',['tests/Auth.Integration/bin/Release/net10.0/Auth.Integration.dll','--booking-browser-'+action,marker],{cwd:root,encoding:'utf8',windowsHide:true});if(r.status!==0)throw Error('Scoped booking fixture '+action+' failed.');return action==='setup'?JSON.parse(r.stdout.trim()):null;}
async function ready(url){for(let i=0;i<100;i++){try{if((await fetch(url)).ok)return;}catch{}await new Promise(r=>setTimeout(r,100));}throw Error('Isolated review host unavailable.');}
async function pageFor(context){const p=await context.newPage();p.on('pageerror',e=>errors.push(e.message));return p;}
async function theme(p,value){await p.evaluate(value=>{if(window.KicksTheme)window.KicksTheme.set(value);else document.documentElement.dataset.theme=value;},value);await p.waitForTimeout(100);}
async function contained(p,label){check(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),label+' has no page overflow');}
async function capture(p,name){await p.screenshot({path:path.join(dir,name+'.png'),fullPage:true});}
async function contrast(p,selector){return p.locator(selector).first().evaluate(el=>{
 const rgb=s=>(s.match(/[\d.]+/g)||[]).map(Number),lum=a=>a.slice(0,3).map(c=>{c/=255;return c<=.04045?c/12.92:((c+.055)/1.055)**2.4}).reduce((sum,c,i)=>sum+c*[.2126,.7152,.0722][i],0);
 let n=el,bg;while(n){const color=rgb(getComputedStyle(n).backgroundColor);if(color.length===3||color[3]===1){bg=color;break;}n=n.parentElement;}
 const fg=rgb(getComputedStyle(el).color);return bg?(Math.max(lum(fg),lum(bg))+.05)/(Math.min(lum(fg),lum(bg))+.05):null;
 });}
(async()=>{
 browser=await chromium.launch({channel:'msedge',headless:true});
 const publicContext=await browser.newContext({reducedMotion:'reduce'}),p=await pageFor(publicContext);
 for(const width of [1440,768,390,320])for(const mode of ['light','dark']){
  await p.setViewportSize({width,height:1000});await p.goto(base+'/index.html');await p.locator('#home-tournaments-grid[aria-busy=false]').waitFor();await theme(p,mode);
  await contained(p,'home '+width+' '+mode);
  check(await p.locator('script[src*="vendor/gsap"],script[src*="ScrollTrigger"],script[src*="SplitText"],script[src*="lenis"]').count()===0,'home loads no animation framework '+width+' '+mode);
  check(await p.evaluate(()=>document.body.dataset.homeMotion==='reduced'&&document.getAnimations().filter(a=>a.playState==='running').length===0),'home reduced motion settles '+width+' '+mode);
  if(await p.locator('.tour-caption .home-empty').count()){
   check(await contrast(p,'.tour-caption .home-empty')>=4.5,'tournament empty text contrast '+width+' '+mode);
   check(await p.locator('.tour-caption .home-empty').evaluate(e=>parseFloat(getComputedStyle(e).fontSize)>=14),'tournament empty text readable '+width+' '+mode);
  }
  if(width===1440||width===390)await capture(p,'home-'+width+'-'+mode);
 }
 for(const width of [1440,768,390,320])for(const mode of ['light','dark'])for(const [name,url]of [['fields','/Pages/Fields/fields.html'],['games','/Pages/OpenGames/open-games.html'],['tournaments','/Pages/Tournaments/tournaments.html'],['login','/Pages/Auth/login.html'],['register','/Pages/Auth/register.html?role=owner'],['about','/Pages/About/about.html'],['contact','/Pages/Contact/contact.html'],['denied','/Pages/Auth/access-denied.html'],['404','/phase81-missing']]){
  await p.setViewportSize({width,height:1000});await p.goto(base+url);await theme(p,mode);await contained(p,name+' '+width+' '+mode);
 }
 await p.goto(base+'/index.html');await p.locator('#home-fields-grid[aria-busy=false]').waitFor();
 const ownerLink=p.getByRole('link',{name:'List your field',exact:false});
 check(await ownerLink.count()===1,'empty SQL catalogue exposes owner onboarding');await ownerLink.click();
 check(await p.locator('[name=role]:checked').inputValue()==='owner','List your field selects owner registration');
 for(const fallback of ['no-javascript','no-observer','animation-error']){
  const c=await browser.newContext({javaScriptEnabled:fallback!=='no-javascript',viewport:{width:390,height:1000}});
  if(fallback==='no-observer')await c.addInitScript(()=>{delete window.IntersectionObserver;});
  if(fallback==='animation-error')await c.addInitScript(()=>{Element.prototype.animate=()=>{throw Error('Deliberate animation API failure');};});
  const q=await pageFor(c);await q.goto(base+'/index.html');await q.waitForTimeout(200);
  check(await q.locator('#homeTitle').isVisible(),'hero visible with '+fallback);
  check(await q.locator('.hero-actions a').first().isVisible(),'hero CTA usable with '+fallback);
  await contained(q,'home '+fallback);if(fallback==='no-javascript')check(await q.locator('.home-noscript').isVisible(),'no-JavaScript guidance is visible');
  await capture(q,'home-'+fallback);await c.close();
 }
 const motionContext=await browser.newContext({viewport:{width:1440,height:1000},reducedMotion:'no-preference'});
 await motionContext.addInitScript(()=>{window.p81CLS=0;try{new PerformanceObserver(list=>{for(const e of list.getEntries())if(!e.hadRecentInput)window.p81CLS+=e.value;}).observe({type:'layout-shift',buffered:true});}catch{}});
 const motion=await pageFor(motionContext);await motion.goto(base+'/index.html');await motion.waitForFunction(()=>document.body.dataset.homeMotion==='ready');
 check(await motion.evaluate(()=>document.getAnimations().some(a=>a.playState==='running')),'hero entrance initializes using browser animation');
 await motion.emulateMedia({reducedMotion:'reduce'});await motion.waitForTimeout(80);
 check(await motion.evaluate(()=>document.getAnimations().filter(a=>a.playState==='running').length===0),'changing motion preference cancels running effects');
 await motion.waitForTimeout(1000);performance.push(await motion.evaluate(()=>({width:innerWidth,cls:window.p81CLS,scriptBytes:performance.getEntriesByType('resource').filter(e=>e.initiatorType==='script').reduce((n,e)=>n+e.encodedBodySize,0),scriptRequests:performance.getEntriesByType('resource').filter(e=>e.initiatorType==='script').length})));
 await motionContext.close();await publicContext.close();

 const data=fixture('setup');created=true;
 const log=fs.openSync(path.join(dir,'bridge.log'),'w');
 bridge=cp.spawn('dotnet',['tests/Auth.Integration/bin/Release/net10.0/Auth.Integration.dll','--browser-bridge'],{cwd:root,env:{...process.env,KICKS_BROWSER_MARKER:'auth-browser-'+crypto.randomUUID().replaceAll('-',''),KICKS_REVIEW_TOKEN:reviewToken},stdio:['ignore',log,log],windowsHide:true});await ready('http://127.0.0.1:5613/Pages/Auth/login.html');
 for(const role of ['player','owner','admin']){
  const c=await browser.newContext({reducedMotion:'reduce'}),q=await pageFor(c),origin=role==='admin'?'http://127.0.0.1:5613':base;
  if(role==='admin')await c.addCookies([{name:'Kicks.TestReviewer',value:reviewToken,url:origin,httpOnly:true,sameSite:'Strict'}]);
  else{await q.goto(origin+'/Pages/Auth/login.html');await q.locator('#email').fill(marker+'-'+role+'@example.test');await q.locator('#password').fill('TemporaryBooking2026!');await Promise.all([q.waitForNavigation(),q.locator('#submitAuth').click()]);}
  for(const width of [1440,768,390,320])for(const mode of ['light','dark']){
   await q.setViewportSize({width,height:1000});await q.goto(origin+'/Pages/Dashboard/'+role+'.html#overview');await q.locator('#sqlOverview').waitFor();await theme(q,mode);
   await contained(q,role+' overview '+width+' '+mode);
   const expected=role==='owner'?5:role==='player'?3:4;check(await q.locator('.stat-card').count()===expected,role+' retains every SQL metric '+width+' '+mode);
   if(width===1440)check(await q.locator('.stat-card').evaluateAll(es=>new Set(es.map(e=>Math.round(e.getBoundingClientRect().top))).size===1),role+' KPI grid is balanced '+mode);
   const wrapper=q.locator('.phase8-table').locator('..');if(await wrapper.count())check(await wrapper.evaluate(e=>getComputedStyle(e).backgroundColor)===(mode==='dark'?'rgb(16, 29, 41)':'rgb(255, 255, 255)'),role+' populated table uses theme surface '+width+' '+mode);
   if(width===1440||width===390)await capture(q,role+'-overview-'+width+'-'+mode);
  }
  await q.setViewportSize({width:1440,height:1000});
  check(await q.locator('.premium-links a').filter({hasText:'Teams'}).count()===(role==='player'?1:0),role+' header has role-appropriate Teams navigation');
  check(await q.locator('.premium-links a').filter({hasText:'Challenges'}).count()===(role==='player'?1:0),role+' header has role-appropriate Challenges navigation');
  const metric=q.locator('.stat-card').first();await metric.focus();await q.keyboard.press('Enter');await q.waitForFunction(()=>document.activeElement.id==='viewTitle');check(true,role+' KPI focuses destination heading after rendering');
  if(role==='admin'){
   check(await q.locator('#sqlAccountFilters [name=Status]').inputValue()==='Pending','approval KPI opens pending queue');
   await q.locator('#sqlAccountFilters [name=Status]').selectOption('all');await q.locator('#sqlAccountFilters button').click();await q.waitForFunction(()=>document.activeElement.closest('form')?.id==='sqlAccountFilters');check(await q.locator('#sqlAccountFilters [name=Status]').inputValue()==='all','account filtering retains focus and all-record access');
   await q.goto(origin+'/Pages/Dashboard/admin.html#overview');await q.locator('#sqlOverview').waitFor();await q.locator('[data-metric="Payment reviews"]').locator('..').click();await q.getByRole('button',{name:'All payments',exact:true}).waitFor();check(true,'payment KPI opens financial-review filter');
   await q.getByRole('button',{name:'All payments',exact:true}).click();await q.getByRole('button',{name:'Needs financial review',exact:true}).waitFor();check(true,'payment queue retains all-payments access');
  }
  if(role==='owner'){
   check(await q.locator('#dashNav a[href="#memberships"]').count()===0,'owner has one games and players destination');
   await q.goto(origin+'/Pages/Dashboard/owner.html#fields');await q.locator('[data-field-add]').click();await q.locator('#sqlFieldForm .p81-form-section').first().waitFor();
   check(await q.locator('#sqlFieldForm .p81-form-section').count()===2,'field form groups venue and booking details');check(await q.locator('#sqlFieldPhotoPlaceholder').isVisible()&&!await q.locator('#sqlFieldPreview').isVisible(),'new field has honest empty photo state');
   check(await q.locator('#sqlFieldForm .p81-necessity').count()>=6,'field form distinguishes required and optional inputs');
   await q.locator('#sqlFieldForm [type=submit]').click();await q.locator('.p81-error-summary').waitFor();check(await q.evaluate(()=>document.activeElement.classList.contains('p81-error-summary')),'native invalid form focuses linked error summary');
   await q.locator('.p81-error-summary a').first().click();check(await q.evaluate(()=>document.activeElement.id==='field-Name'),'error summary link focuses invalid field');await q.keyboard.press('Escape');
   for(const width of [1440,768,390,320])for(const mode of ['light','dark']){
    await q.setViewportSize({width,height:1000});await q.locator('[data-field-add]').click();await q.locator('#sqlFieldDialog[open]').waitFor();await theme(q,mode);await contained(q,'field dialog '+width+' '+mode);if(width===390)await capture(q,'field-form-'+width+'-'+mode);await q.keyboard.press('Escape');check(!await q.locator('#sqlFieldDialog').isVisible(),'field dialog closes with Escape '+width+' '+mode);
   }
   await q.goto(origin+'/Pages/Tournaments/tournaments.html?mode=mine');await q.locator('#tuCreate').click();await q.locator('#tuForm .p81-form-section').first().waitFor();check(await q.locator('#tuForm .p81-form-section').count()===4,'tournament form groups details venue registration and dates');await q.keyboard.press('Escape');for(const width of [1440,768,390,320])for(const mode of ['light','dark']){await q.setViewportSize({width,height:1000});await q.locator('#tuCreate').click();await q.locator('#tuForm .p81-form-section').first().waitFor();await theme(q,mode);await contained(q,'tournament form '+width+' '+mode);if(width===320)await capture(q,'tournament-form-320-'+mode);await q.keyboard.press('Escape');}
  }
  if(role==='player'){
   await q.goto(origin+'/Pages/Teams/teams.html');await q.locator('#tab-discover').focus();await q.keyboard.press('ArrowRight');check(await q.evaluate(()=>document.activeElement.id==='tab-my'),'Teams Right Arrow reaches My team');
   check(await q.locator('#tab-my').getAttribute('aria-selected')==='true'&&await q.locator('#team-results').getAttribute('aria-labelledby')==='tab-my','Teams selection and panel accessible name stay synchronized');
   await q.keyboard.press('End');check(await q.evaluate(()=>document.activeElement.id==='tab-requests'),'Teams End reaches requests');await q.keyboard.press('Home');await q.keyboard.press('ArrowLeft');check(await q.evaluate(()=>document.activeElement.id==='tab-requests'),'Teams Left Arrow wraps');
   for(const width of [1440,768,390,320])for(const mode of ['light','dark']){await q.setViewportSize({width,height:1000});await q.locator('[data-create]').click();await q.locator('#team-form .p81-form-section').first().waitFor();await theme(q,mode);await contained(q,'team form '+width+' '+mode);check(await q.locator('#team-form .p81-form-section').count()===3,'team form groups retained '+width+' '+mode);if(width===390)await capture(q,'team-form-'+width+'-'+mode);await q.keyboard.press('Escape');}
  }
  await q.goto(origin+'/Pages/Dashboard/'+role+'.html#messages');await q.locator('#refreshMessages').waitFor();
  const contact=q.locator('[data-message-person]').first();if(await contact.count()){await contact.click();await q.locator('#messageText').fill('Unsent draft retained on refresh');}
  const response=q.waitForResponse(r=>r.url().includes('/api/messages/contacts')&&r.request().method()==='GET');await q.locator('#refreshMessages').click();check((await response).ok(),role+' manual refresh reloads authorized contacts');await q.locator('#refreshMessages').waitFor();
  check((await q.locator('#messagesUpdated').textContent()).includes('Amman'),role+' refresh shows truthful update feedback');if(await q.locator('#messageText').count())check(await q.locator('#messageText').inputValue()==='Unsent draft retained on refresh',role+' refresh preserves unsent draft');
  await c.close();
 }
 check(errors.length===0,'no browser runtime errors in Phase 8.1 journeys');
})().catch(e=>{if(results.at(-1)?.passed!==false)results.push({passed:false,name:e.message});console.error(e.stack);process.exitCode=1;}).finally(async()=>{
 if(browser)await browser.close();if(bridge)bridge.kill();if(created)fixture('cleanup');
 const report={passed:results.filter(r=>r.passed).length,failed:results.filter(r=>!r.passed).length,skipped:0,results,errors,performance};fs.writeFileSync(path.join(dir,'result.json'),JSON.stringify(report,null,2));console.log(JSON.stringify({passed:report.passed,failed:report.failed,skipped:0}));
});
