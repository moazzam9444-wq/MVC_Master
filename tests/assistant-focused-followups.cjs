const fs=require('fs'),assert=require('assert/strict'),{Session}=require('./assistant-reliability-live.cjs');
(async()=>{
 const s=new Session();await s.init();let cups;const rows=[];
 async function turn(q,check){const {data,ms}=await s.turn(q);assert.equal(data.mode,'ollama');assert.equal(data.trace.model,'qwen3:8b');check(data);rows.push({q,ms,data});console.log('PASS '+q);}
 await turn('بدي ملعب خماسي بعمان بكرا الساعة 8 المسا بحد أقصى 30 دينار',d=>{assert(d.results.items.length);assert.match(d.message,/60 دقيقة/);});
 const date=s.filters.date;
 await turn('أرخص واحد وكم سعره؟',d=>{assert.match(d.message,/أقل سعر/);assert.match(d.message,/ — /);assert.equal(d.results.items.length,0);});
 await turn('خلينا الساعة 9 المسا ولمدة ساعتين',d=>{assert.equal(d.intent,'search');assert.equal(d.filters.date,date);assert.equal(d.filters.after,'21:00');assert.equal(d.filters.durationMinutes,120);assert(d.results.items.length);assert.match(d.message,/120 دقيقة/);});
 for(const r of rows.at(-1).data.results.items){const a=await (await s.http(`/api/fields/${r.id}/availability?date=${date}&durationMinutes=120`)).json();assert(a.slots.some(x=>x.time==='21:00'&&x.available),'real live availability rechecked');}
 await turn('Make the duration one hour, same time',d=>{assert.equal(d.filters.durationMinutes,60);assert.equal(d.filters.after,'21:00');assert.equal(d.filters.date,date);assert(d.results.items.length);});
 await turn('اعرض البطولات بعمان',d=>{cups=d.results.items;assert(cups.length>1);});
 await turn('أي وحدة أقرب للاكتمال؟',d=>{const open=cups.filter(r=>r.facts.status==='Registration Open'&&r.facts.capacity-r.facts.registered-r.facts.held>0);const n=Math.min(...open.map(r=>r.facts.capacity-r.facts.registered-r.facts.held));for(const r of open.filter(r=>r.facts.capacity-r.facts.registered-r.facts.held===n)){assert(d.message.includes(r.name));assert(d.message.includes(r.area));assert(d.message.includes(`ضايل ${n}`));}assert.equal(d.requiresLocation,false);assert.equal(d.filters.status,'open');});
 await turn('كيف بنشئ بطولة خطوة بخطوة؟',d=>{assert.equal(d.intent,'guide');assert.equal(d.topic,'create-tournament');assert.match(d.message,/1\./);assert(d.sources.some(x=>x.url==='/Pages/Dashboard/owner.html#tournaments'));});
 await turn('Where do I find site settings and how do I change them?',d=>{assert.equal(d.intent,'guide');assert.equal(d.topic,'site-settings');assert.match(d.message,/administrat/i);assert.match(d.message,/1\./);assert(d.sources.some(x=>x.url==='/Pages/Dashboard/admin.html#settings'));});
 fs.writeFileSync('.local/assistant-focused-20261130/live-checks.json',JSON.stringify({passed:rows.length,rows},null,2));console.log('PASS 8 focused Ollama turns plus live availability assertions');
})().catch(e=>{console.error(e);process.exitCode=1;});
