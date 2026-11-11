'use strict';
// GET-only Edge verification against the external SELECT-only role-preview host.
const fs=require('node:fs'),path=require('node:path');
const {chromium}=require(process.env.KICKS_PLAYWRIGHT_PATH||'C:/Users/USER/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const base=process.env.KICKS_NAVBAR_READONLY_URL||'http://127.0.0.1:5640';
if(base!=='http://127.0.0.1:5640')throw Error('Only the dedicated loopback read-only preview host is allowed.');
const results=[],errors=[],mutations=[];let browser;
function check(ok,name){results.push({passed:!!ok,name});if(!ok)throw Error(name);}
(async()=>{
 const safety=await(await fetch(base+'/__audit/health')).json();if(!safety.sqlWritesBlocked||!safety.paymentWorkerRemoved)throw Error('Missing read-only host protections.');
 browser=await chromium.launch({channel:'msedge',headless:true});
 for(const role of ['guest','player','owner','admin']){
  const context=await browser.newContext({reducedMotion:'reduce',extraHTTPHeaders:role==='guest'?{}:{'X-Kicks-UI-Preview-Role':role}}),p=await context.newPage();
  p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>{if(!['GET','HEAD','OPTIONS'].includes(r.method()))mutations.push(r.method()+' '+r.url());});
  for(const width of [1440,768,390,320])for(const label of ['Teams','Challenges']){
   await p.setViewportSize({width,height:1000});await p.goto(base+'/index.html');
   if(width<1280)await p.locator('#menu-toggle').click();
   const link=p.locator('.premium-links').getByRole('link',{name:label,exact:true});
   check(await link.count()===1&&await link.isVisible(),role+' '+width+' has one visible '+label+' link');
   const pathname=label==='Teams'?(role==='player'?'/Pages/Teams/teams.html':'/Pages/Teams/explore.html'):'/Pages/Challenges/challenges.html';
   check(new URL(await link.getAttribute('href')).pathname===pathname,role+' '+label+' has appropriate destination at '+width);
   await Promise.all([p.waitForURL(base+pathname),link.click()]);
   check(!p.url().includes('access-denied')&&await p.locator('h1').first().isVisible(),role+' '+label+' opens successfully at '+width);
   check(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),role+' '+label+' fits '+width);
   check(await p.locator('.premium-links a[aria-current=page]').textContent()===label,role+' '+label+' has correct active navigation at '+width);
   if(role!=='player')check(await p.locator('script[src*="server-teams"],script[src*="server-activities"]').count()===0,role+' introduction does not initialize private workflows');
   if(width===390)await p.screenshot({path:path.join(__dirname,'../.local/navbar',role+'-'+label.toLowerCase()+'.png'),fullPage:true});
  }
  for(const endpoint of ['/api/teams','/api/challenges','/Pages/Teams/teams.html']){
   const response=await context.request.get(base+endpoint,{maxRedirects:0});
   if(role==='player')check(response.ok(),role+' retains access to '+endpoint);
   else check(response.status()===302&&(response.headers().location||'').includes(role==='guest'?'login.html':'access-denied.html'),role+' remains restricted from '+endpoint);
  }
  await context.close();
 }
 check(errors.length===0,'no browser JavaScript errors');check(mutations.length===0,'no mutating browser requests');
})().catch(e=>{if(results.at(-1)?.passed!==false)results.push({passed:false,name:e.message});console.error(e.stack);process.exitCode=1;}).finally(async()=>{if(browser)await browser.close();const result={passed:results.filter(r=>r.passed).length,failed:results.filter(r=>!r.passed).length,results,errors,mutations};fs.writeFileSync(path.join(__dirname,'../.local/navbar/result.json'),JSON.stringify(result,null,2));console.log(JSON.stringify({passed:result.passed,failed:result.failed}));});
