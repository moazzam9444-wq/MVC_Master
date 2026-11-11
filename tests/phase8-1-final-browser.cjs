'use strict';
require('./test-database.cjs')();
const fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process'),crypto=require('node:crypto');
const {chromium}=require(process.env.KICKS_PLAYWRIGHT_PATH||'C:/Users/USER/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const root=path.resolve(__dirname,'..'),base=process.env.KICKS_TEST_URL,dir=path.join(root,'.local/phase8-1/finishing');
if(base!=='http://127.0.0.1:5630')throw Error('Only the isolated Phase 8.1 host is permitted.');
fs.mkdirSync(dir,{recursive:true});
const teamMarker='teams-browser-'+crypto.randomUUID().replaceAll('-',''),bookingMarker='booking-browser-'+crypto.randomUUID().replaceAll('-','');
let browser,teamSetup=false,bookingSetup=false;const results=[],errors=[];
function check(ok,name){results.push({passed:!!ok,name});console.log((ok?'PASS: ':'FAIL: ')+name);if(!ok)throw Error(name);}
function fixture(kind,action){const marker=kind==='teams'?teamMarker:bookingMarker;const r=cp.spawnSync('dotnet',['tests/Auth.Integration/bin/Release/net10.0/Auth.Integration.dll','--'+kind+'-browser-'+action,marker],{cwd:root,encoding:'utf8',windowsHide:true});if(r.status!==0)throw Error('Scoped '+kind+' '+action+' failed.');}
async function page(context){const p=await context.newPage();p.on('pageerror',e=>errors.push(e.message));return p;}
async function login(p,email,password){await p.goto(base+'/Pages/Auth/login.html');await p.locator('#email').fill(email);await p.locator('#password').fill(password);await Promise.all([p.waitForNavigation(),p.locator('#submitAuth').click()]);}
(async()=>{
 browser=await chromium.launch({channel:'msedge',headless:true});
 const c=await browser.newContext({reducedMotion:'reduce',viewport:{width:1440,height:1000}});
 await c.addInitScript(()=>document.addEventListener('DOMContentLoaded',()=>{
  const original=window.KicksStore?.list;if(!original)return;
  window.KicksStore.list=function(kind,...args){return kind==='teams'?[{id:999999,name:'Prototype squad must never render',members:[{},{}]}]:original.call(this,kind,...args);};
 }));
 const p=await page(c);await p.goto(base+'/index.html');await p.locator('#home-team-showcase .home-empty').waitFor();
 check(await p.evaluate(()=>KicksStore.list('teams')[0]?.name==='Prototype squad must never render'),'prototype sentinel exists only in disposable browser context');
 check(!(await p.locator('#home-team-showcase').innerText()).includes('Prototype squad'),'homepage does not present prototype teams as SQL records');
 await p.evaluate(()=>KicksTheme.set('light'));await p.locator('.theme-toggle').click();check(await p.evaluate(()=>KicksTheme.get()==='dark')&&await p.locator('.theme-toggle').getAttribute('aria-pressed')==='true','theme button updates dark preference and accessible state');
 await p.keyboard.press('Space');check(await p.evaluate(()=>KicksTheme.get()==='light')&&await p.locator('.theme-toggle').getAttribute('aria-pressed')==='false','theme control supports keyboard activation');
 await p.goto(base+'/Pages/Auth/login.html');await p.locator('#email').fill('phase81-unknown-'+crypto.randomUUID()+'@example.test');await p.locator('#password').fill('Invalid2026!');await Promise.all([p.waitForNavigation(),p.locator('#submitAuth').click()]);await p.locator('#authSummary').waitFor();
 check(await p.locator('#authSummary').getAttribute('role')==='alert','server authentication validation retains alert semantics');
 await p.waitForFunction(()=>document.activeElement.id==='authSummary');check(true,'server authentication failure focuses its summary');await c.close();
 for(const width of [320,390]){
  const context=await browser.newContext({viewport:{width,height:1000},reducedMotion:'no-preference'}),q=await page(context);await q.goto(base+'/index.html');await q.waitForTimeout(850);
  check(await q.locator('.kickoff-card').evaluateAll(es=>es.every(e=>getComputedStyle(e).position!=='sticky')),'normal-motion mobile story remains readable without stacking at '+width);
  check(await q.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'final mobile homepage contains its controls at '+width);
  check(await q.locator('#homeDate').evaluate(e=>e.getBoundingClientRect().width>=180),'native date control has room to display its value at '+width);
  await q.screenshot({path:path.join(dir,'home-viewport-'+width+'.png')});
  for(const selector of ['.people-media','.tour-media']){await q.locator(selector).scrollIntoViewIfNeeded();await q.waitForTimeout(350);await q.locator(selector).screenshot({path:path.join(dir,selector.slice(1)+'-'+width+'.png')});}
  await context.close();
 }
 fixture('teams','setup');teamSetup=true;
 const playerContext=await browser.newContext({reducedMotion:'reduce',viewport:{width:1440,height:1000}}),player=await page(playerContext);
 await login(player,teamMarker+'-captain@example.test','TemporaryTeams2026!');
 await player.goto(base+'/Pages/Dashboard/player.html');await player.locator('#sqlOverview').waitFor();
 check(await player.locator('#sqlOverview').evaluate(e=>e.classList.contains('workspace-quiet'))&&await player.locator('.stat-card strong').evaluateAll(es=>es.length===3&&es.every(e=>e.textContent.trim()==='0')),'first-use dashboard retains all three truthful zero metrics');
 check(await player.locator('.phase8-status-list progress').count()===0,'first-use dashboard avoids empty status charts');
 const focusedHref=await player.locator('.stat-card').first().getAttribute('href');await player.locator('.stat-card').first().focus();await player.evaluate(()=>KicksDashboardOverview.render());await player.waitForFunction(href=>document.activeElement.getAttribute('href')===href,focusedHref);check(true,'refresh preserves the focused KPI without sending focus to the page body');
 await player.screenshot({path:path.join(dir,'player-first-use-1440.png'),fullPage:true});await player.setViewportSize({width:390,height:1000});await player.evaluate(()=>KicksTheme.set('dark'));await player.screenshot({path:path.join(dir,'player-first-use-390-dark.png'),fullPage:true});await player.setViewportSize({width:1440,height:1000});
 await player.goto(base+'/Pages/Teams/teams.html');await player.locator('[data-create]').click();
 const title='Phase81 squad '+teamMarker.slice(-8);await player.locator('[name=name]').fill(title);await player.locator('[name=city]').selectOption('Amman');await player.locator('[name=initials]').fill('P81');await player.locator('#save-team').click();await player.locator('#form-dialog').waitFor({state:'hidden'});await player.locator('#toast').filter({hasText:'Team saved.'}).waitFor();
 const id=Number(new URL(player.url()).searchParams.get('team'));check(id>0,'grouped creation form produces a real SQL team');
 await player.goto(base+'/index.html');await player.locator('#home-team-showcase .ed-club').waitFor();
 check((await player.locator('#home-team-showcase').innerText()).includes(title),'homepage renders the actual authorized SQL squad');
 check((await player.locator('#home-team-showcase').innerText()).includes('1 player'),'homepage displays the real SQL member count');
 check(await player.getByRole('link',{name:'Meet the squad: '+title,exact:true}).getAttribute('href')==='Pages/Teams/teams.html?team='+id,'SQL squad card has a specific accessible name and its existing team route');await player.screenshot({path:path.join(dir,'player-home-sql-team.png'),fullPage:true});await playerContext.close();
 fixture('booking','setup');bookingSetup=true;
 const ownerContext=await browser.newContext({reducedMotion:'reduce',viewport:{width:1440,height:1000}}),owner=await page(ownerContext);await login(owner,bookingMarker+'-owner@example.test','TemporaryBooking2026!');
 for(const url of ['/index.html','/Pages/About/about.html']){await owner.goto(base+url);await owner.waitForTimeout(150);check(await owner.locator('footer a[href*="/Teams/"],footer a[href*="/Challenges/"]').evaluateAll(es=>es.every(e=>!e.getClientRects().length)), 'owner footer avoids player-only destinations on '+url);}
 await owner.goto(base+'/index.html');await owner.locator('#home-team-showcase a').waitFor();check((await owner.locator('#home-team-showcase a').getAttribute('href')).includes('mode=mine'),'owner community CTA leads to existing game management');await ownerContext.close();
 check(errors.length===0,'no runtime errors in final homepage and validation checks');
})().catch(e=>{if(results.at(-1)?.passed!==false)results.push({passed:false,name:e.message});console.error(e.stack);process.exitCode=1;}).finally(async()=>{
 if(browser)await browser.close();if(bookingSetup)fixture('booking','cleanup');if(teamSetup)fixture('teams','cleanup');
 const report={passed:results.filter(r=>r.passed).length,failed:results.filter(r=>!r.passed).length,skipped:0,results,errors};fs.writeFileSync(path.join(dir,'result.json'),JSON.stringify(report,null,2));console.log(JSON.stringify({passed:report.passed,failed:report.failed,skipped:0}));
});
