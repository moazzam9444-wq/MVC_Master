const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const script=fs.readFileSync(require.resolve('../wwwroot/js/captain-goal.js'),'utf8');

async function load(storage,id,{reduced=false,hidden=false}={}){
  const goal={dataset:{captainGoal:id},hidden:true,append(){},remove(){this.removed=true;}};
  const events={};
  const document={hidden,querySelector:()=>goal,createElement:()=>({animate(){}}),
    addEventListener(name,fn){events[name]=fn;}};
  vm.runInNewContext(script,{
    document,localStorage:storage,matchMedia:()=>({matches:reduced}),
    Image:class{decode(){return Promise.resolve();}},
    addEventListener(name,fn){events[name]=fn;},setTimeout(){}
  });
  await new Promise(resolve=>setImmediate(resolve));
  return {document,events,goal};
}
function store(){
  return {getItem(k){return this[k]},setItem(k,v){this[k]=v},removeItem(k){delete this[k]}};
}
test('captain celebrates once per receipt and leaves the next payment eligible',async()=>{
  const storage=store();
  const first=await load(storage,'a');
  assert.equal(first.goal.hidden,false);
  first.events.pagehide();
  assert.equal(first.goal.removed,true);
  assert.equal((await load(storage,'a')).goal.hidden,true);
  assert.equal((await load(storage,'b')).goal.hidden,false);
});
test('captain waits for visibility and honors reduced motion',async()=>{
  const storage=store();
  assert.equal((await load(storage,'a',{reduced:true})).goal.hidden,true);
  const tab=await load(storage,'a',{hidden:true});
  assert.equal(tab.goal.hidden,true);
  tab.document.hidden=false;
  tab.events.visibilitychange();
  assert.equal(tab.goal.hidden,false);
});
