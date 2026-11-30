const fs=require('fs'),assert=require('assert/strict'),{Session}=require('./assistant-reliability-live.cjs');
(async()=>{
 const s=new Session();await s.init();const rows=[];
 async function test(q,check){const {data,ms}=await s.turn(q);assert.equal(data.mode,'fallback');assert.equal(data.diagnostics.fallbackReason,'HttpRequestException');check(data);rows.push({q,data,ms});console.log(JSON.stringify({q,ms,pass:true}));}
 await test('بدي ملعب خماسي بعمان بكرا الساعة 8 المسا ما يتجاوز 30 دينار',d=>{assert.equal(d.filters.kind,'fields');assert.equal(d.filters.maxPrice,30);assert.equal(d.filters.maxPriceExclusive,false);assert(d.results.items.length>0);});
 const date=s.filters.date;
 await test('بدل عمان خليها إربد وبميزانية 40 دينار ونفس الموعد',d=>{assert.equal(d.filters.city,'Irbid');assert.equal(d.filters.date,date);assert.equal(d.filters.after,'20:00');assert.equal(d.filters.format,'5v5');assert.equal(d.filters.maxPrice,40);assert(d.results.items.length>0);});
 await test('بدون ميزانية',d=>{assert.equal(d.filters.minPrice,null);assert.equal(d.filters.maxPrice,null);assert.equal(d.filters.city,'Irbid');assert.equal(d.filters.date,date);});
 await test('مرحبا',d=>{assert.equal(d.intent,'greeting');assert.equal(d.results.items.length,0);});
 await test('بدي ملعب بعمان الساعة 8',d=>{assert.equal(d.intent,'clarify');assert.equal(d.trace.pendingClarification,true);});
 await test('بكرا الساعة 8 المسا',d=>{assert.equal(d.intent,'search');assert.equal(d.filters.kind,'fields');assert.equal(d.filters.date,date);assert.equal(d.filters.after,'20:00');});
 const root=fs.readFileSync('.local/assistant-reliability-path.txt','utf8').trim();fs.writeFileSync(root+'/fallback-http.json',JSON.stringify({rows,passed:rows.length},null,2));console.log('PASS actual unreachable Ollama HTTP fallback, 6 turns');
})().catch(e=>{console.error(e);process.exitCode=1;});
