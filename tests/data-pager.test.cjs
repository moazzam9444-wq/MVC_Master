const {test}=require('node:test'),assert=require('node:assert/strict');
const pager=require('../wwwroot/js/data-pager.js');
test('ranges, clamping and every record remain reachable',()=>{
 for(const total of [0,1,8,9,20,33,162,10001])for(const size of [8,12,20]){
  const pages=Math.max(1,Math.ceil(total/size)),seen=[];
  for(let page=1;page<=pages;page++){
   const r=pager.range(page,total,size);assert.equal(r.page,page);assert.equal(r.pages,pages);assert.ok(r.numbers.includes(1)&&r.numbers.includes(pages)&&r.numbers.includes(page));
   assert.ok(r.numbers.length<=7);assert.equal(new Set(r.numbers).size,r.numbers.length);
   for(let n=r.start;n&&n<=r.end;n++)seen.push(n);
  }
  assert.deepEqual(seen,Array.from({length:total},(_,i)=>i+1));
  assert.equal(pager.range(999999,total,size).page,pages);assert.equal(pager.range(-1,total,size).page,1);
 }
});
test('empty/filter result uses zero count and disabled boundaries',()=>{
 const html=pager.html({page:9,total:0,size:8,attribute:'data-page'});
 assert.match(html,/Showing 0–0 of 0 records/);assert.equal((html.match(/ disabled/g)||[]).length,2);
 assert.match(html,/aria-current="page">1/);
});
test('first, middle and last server page controls retain existing action hooks',()=>{
 for(const attribute of ['data-account-page','data-booking-page','data-field-page','data-workspace-page','data-payment-page','data-act-page','data-tu-page','data-page','data-request-page','data-contact-page','data-competition-page']){
  const first=pager.html({page:1,total:162,size:20,attribute});assert.match(first,/Showing 1–20 of 162/);assert.match(first,/data-[a-z-]+="1"[^>]*disabled/);
  const mid=pager.html({page:5,total:162,size:20,attribute,review:'True'});assert.ok(mid.includes(`${attribute}="5"`));assert.ok(mid.includes('data-review="True"'));assert.ok(mid.includes('…'));
  const last=pager.html({page:9,total:162,size:20,attribute});assert.match(last,/Showing 161–162 of 162/);assert.ok(last.includes(`${attribute}="8"`));assert.match(last,/disabled>Next/);
 }
});
test('Arabic count and navigation, RTL-neutral DOM order',()=>{
 const html=pager.html({page:2,total:33,size:8,attribute:'data-page',ar:true});
 assert.ok(html.includes('عرض 9–16 من 33 سجل'));assert.ok(html.includes('السابق'));assert.ok(html.includes('التالي'));assert.ok(html.indexOf('السابق')<html.indexOf('التالي'));
});
test('untrusted display labels and attributes cannot inject markup',()=>{
 const html=pager.html({page:1,total:3,size:8,label:'<img onerror="x">',attribute:'onclick="alert(1)"',review:'" onfocus="x'});
 assert.ok(!html.includes('<img'));assert.ok(!html.includes(' onclick='));assert.ok(html.includes('data-page="1"'));assert.ok(html.includes('&lt;img'));
});
test('invalid and fractional inputs normalize without invalid pages',()=>{
 assert.equal(pager.range('x',-12,0).page,1);assert.equal(pager.range(1.9,33.9,8.9).end,8);
});
