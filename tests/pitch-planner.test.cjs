const test=require('node:test'),assert=require('node:assert/strict'),G=require('../wwwroot/js/pitch-planner-core.js');
for(const [format,preset] of Object.entries(G.presets))for(const benchSide of ['east','west'])for(const entrance of ['north','south'])for(const lights of [4,6,8]){
 test('valid '+format+' '+benchSide+' '+entrance+' '+lights,()=>{
  const v={...preset,format,benches:true,storage:true,firstAid:true},items=G.generate(v,{benchSide,entrance,lights});
  assert.equal(items.filter(i=>i.kind==='light').length,lights);
  assert.equal(items.filter(i=>i.kind==='goal').length,2);
  assert.equal(items.filter(i=>i.kind==='bench').length,2);
  assert.equal(G.warnings(v,items).length,0);
  assert.equal(new Set(items.map(i=>i.id)).size,items.length);
  assert.ok(G.safeDraft({version:1,settings:v,items}));
 })
}
test('reject invalid site dimensions',()=>{for(const n of [0,-1,NaN,Infinity,121,'36'])assert.ok(!G.valid({...G.presets['5v5'],format:'5v5',width:n}));assert.ok(!G.valid({...G.presets['5v5'],format:'11v11'}));assert.throws(()=>G.generate({...G.presets['5v5'],format:'5v5',pitchWidth:35}))});
test('disabled facilities stay absent',()=>{const v={...G.presets['5v5'],format:'5v5'};const items=G.generate(v);assert.ok(!items.some(i=>['bench','firstaid','storage'].includes(i.kind)))});
test('warnings detect collisions, missing entrance, pitch intrusion and outside bounds',()=>{const v={...G.presets['5v5'],format:'5v5'},a={id:1,kind:'light',x:10,y:10,w:1,h:1};const w=G.warnings(v,[a,{...a,id:2},{...a,id:3,x:-1}]);for(const code of ['pitch','overlap','bounds','gate','goals'])assert.ok(w.some(x=>x.code===code))});
test('clamping and snap keep resized objects inside the site',()=>{const v={...G.presets['5v5'],format:'5v5'};for(let i=0;i<500;i++){const a=G.clamp({id:1,kind:'bench',x:i-250,y:300-i,w:i%70+1,h:i%80+1},v);assert.ok(a.x>=0&&a.y>=0&&a.x+a.w<=v.width&&a.y+a.h<=v.length)}});
test('reject hostile or oversized stored drafts',()=>{const v={...G.presets['5v5'],format:'5v5'},items=G.generate(v);assert.ok(!G.safeDraft({version:2,settings:v,items}));assert.ok(!G.safeDraft({version:1,settings:v,items:[{...items[0],kind:'__proto__'}]}));assert.ok(!G.safeDraft({version:1,settings:v,items:[...items,items[0]]}));assert.ok(!G.safeDraft({version:1,settings:v,items:[{...items[0],x:Infinity}]}))});
