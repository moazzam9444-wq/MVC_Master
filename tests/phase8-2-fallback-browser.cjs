'use strict';
const {chromium}=require(process.env.KICKS_PLAYWRIGHT_PATH||'C:/Users/USER/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const fs=require('node:fs'),path=require('node:path');
const base='http://127.0.0.1:5630',dir=path.resolve(__dirname,'../.local/phase8-2/after-premium');let browser;const results=[];
function check(ok,name){results.push({passed:!!ok,name});console.log((ok?'PASS: ':'FAIL: ')+name);if(!ok)throw Error(name);}
(async()=>{browser=await chromium.launch({channel:'msedge',headless:true});
for(const width of [1440,768,390,320])for(const mode of ['light','dark']){
 const context=await browser.newContext({javaScriptEnabled:false,viewport:{width,height:844},reducedMotion:'reduce'}),p=await context.newPage();
 await p.goto(base+'/index.html');await p.evaluate(v=>document.documentElement.dataset.theme=v,mode);await p.evaluate(()=>document.fonts.ready);
 check(await p.locator('.home-noscript').isVisible()&&await p.evaluate(()=>document.querySelector('.home-noscript').getBoundingClientRect().top>=document.querySelector('#site-header').getBoundingClientRect().bottom-1),'no-JavaScript recovery clears navigation '+width+' '+mode);
 check(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'no-JavaScript layout fits '+width+' '+mode);
 check(await p.locator('.hero-actions a').first().isVisible(),'booking action remains visible '+width+' '+mode);
 if(width===320)await p.screenshot({path:path.join(dir,mode==='light'?'fallback-no-javascript-320.png':'fallback-no-javascript-320-dark.png')});
 await context.close();
}})().catch(e=>{console.error(e.message);process.exitCode=1;}).finally(async()=>{if(browser)await browser.close();fs.writeFileSync(path.join(dir,'fallback-final-result.json'),JSON.stringify({passed:results.filter(r=>r.passed).length,failed:results.filter(r=>!r.passed).length,results},null,2));});
