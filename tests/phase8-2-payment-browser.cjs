'use strict';
require('./test-database.cjs')();
const fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process'),crypto=require('node:crypto');
const {chromium}=require(process.env.KICKS_PLAYWRIGHT_PATH||'C:/Users/USER/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const root=path.resolve(__dirname,'..'),base=process.env.KICKS_TEST_URL;
if(base!=='http://127.0.0.1:5630')throw Error('Use the dedicated isolated Phase 8.2 host.');
const dir=path.join(root,'.local/phase8-2/payment-visual'),marker='stripe-browser-'+crypto.randomUUID().replaceAll('-','');fs.mkdirSync(dir,{recursive:true});
const results=[],errors=[];let browser,created=false;
function check(ok,name){results.push({passed:!!ok,name});console.log((ok?'PASS: ':'FAIL: ')+name);if(!ok)throw Error(name);}
function fixture(action){const r=cp.spawnSync('dotnet',['tests/Auth.Integration/bin/Release/net10.0/Auth.Integration.dll','--stripe-fixture',action,marker],{cwd:root,encoding:'utf8',windowsHide:true});if(r.status!==0)throw Error('Scoped Stripe fixture '+action+' failed.');return action==='setup'||action==='inspect'?JSON.parse(r.stdout.trim()):null;}
async function theme(p,value){await p.evaluate(v=>KicksTheme.set(v),value);}
async function fit(p,name){check(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),name+' fits the viewport');}
(async()=>{
 const data=fixture('setup');created=true;browser=await chromium.launch({channel:'msedge',headless:true});
 const context=await browser.newContext({viewport:{width:1440,height:900},reducedMotion:'reduce'}),p=await context.newPage();p.setDefaultTimeout(15000);p.on('pageerror',e=>errors.push(e.message));
 await p.goto(base+'/Pages/Auth/login.html');await p.locator('#email').fill(marker+'-player@example.test');await p.locator('#password').fill('TemporaryStripe2026!');await Promise.all([p.waitForNavigation(),p.locator('#submitAuth').click()]);
 await p.goto(base+'/Pages/Fields/field-details.html?id='+data.fieldId);
 const day=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Amman'}).format(new Date(Date.now()+2*86400000));
 await p.locator('#bookingDate').fill(day);await p.locator('#timeSlots input[value="13"]').check();await p.locator('#bookButton').click();await p.locator('#paymentDialog[open]').waitFor();
 for(const width of [1440,768,390,320])for(const mode of ['light','dark']){
  await p.setViewportSize({width,height:900});await theme(p,mode);await fit(p,'reservation confirmation '+width+' '+mode);
  check(await p.locator('#paymentDialog').evaluate(e=>e.scrollWidth<=e.clientWidth+1),'reservation controls remain unclipped '+width+' '+mode);
  if(width===1440||width===390)await p.screenshot({path:path.join(dir,'reservation-dialog-'+width+'-'+mode+'.png')});
 }
 await p.setViewportSize({width:1440,height:900});await Promise.all([p.waitForURL(base+'/payments/**'),p.locator('#completeDemoPayment').click()]);await p.locator('#startStripeCheckout').waitFor();
 const paymentUrl=p.url();check((await p.locator('#paymentJod').innerText()).includes('25.75')&&(await p.locator('#paymentUsd').innerText()).includes('36.05'),'visual redesign preserves authoritative JOD/USD review amounts');
 for(const width of [1440,768,390,320])for(const mode of ['light','dark']){
  await p.setViewportSize({width,height:900});await theme(p,mode);await p.evaluate(()=>document.fonts.ready);await fit(p,'payment review '+width+' '+mode);
  check(await p.locator('#startStripeCheckout').isVisible()&&await p.locator('#cancelStripeHold').isVisible(),'both payment actions remain available '+width+' '+mode);
  if(width===1440||width===390)await p.screenshot({path:path.join(dir,'payment-review-'+width+'-'+mode+'.png'),fullPage:true});
 }
 await theme(p,'dark');await p.reload();check(await p.evaluate(()=>KicksTheme.get()==='dark')&&await p.locator('.theme-toggle').getAttribute('aria-pressed')==='true','standalone payment review honors saved dark preference after reload');
 await p.locator('.theme-toggle').focus();await p.keyboard.press('Space');check(await p.evaluate(()=>KicksTheme.get()==='light'),'standalone payment theme control supports keyboard activation');
 const state=fixture('inspect');check(state.payments.some(item=>item.Status==='Pending'),'reviewing visual states leaves payment pending');
 await p.locator('#cancelStripeHold').click();await p.locator('#paymentStatus').filter({hasText:'Cancelled'}).waitFor();check(await p.locator('#startStripeCheckout').count()===0,'canceling the isolated unpaid hold retains the existing closed state');
 for(const [name,url]of [['denied','/Pages/Auth/access-denied.html'],['missing','/phase82-recovery-check']]){
  await theme(p,'dark');await p.goto(base+url);check(await p.evaluate(()=>KicksTheme.get()==='dark'),'standalone '+name+' honors saved theme');
  await p.setViewportSize({width:320,height:844});await fit(p,name+' recovery at 320');
  check(await p.locator('.theme-toggle').evaluate(e=>e.getBoundingClientRect().height<80&&e.getBoundingClientRect().width<180),name+' theme control keeps a compact touch target');
  await p.screenshot({path:path.join(dir,name+'-320-dark.png'),fullPage:true});
 }
 check(errors.length===0,'no browser runtime errors in payment and recovery visual states');
 await context.close();
})().catch(e=>{if(results.at(-1)?.passed!==false)results.push({passed:false,name:e.message});console.error(e.stack);process.exitCode=1;}).finally(async()=>{
 if(browser)await browser.close();if(created)fixture('cleanup');
 const report={passed:results.filter(r=>r.passed).length,failed:results.filter(r=>!r.passed).length,skipped:0,results,errors};fs.writeFileSync(path.join(dir,'result.json'),JSON.stringify(report,null,2));console.log(JSON.stringify({passed:report.passed,failed:report.failed,skipped:0}));
});
