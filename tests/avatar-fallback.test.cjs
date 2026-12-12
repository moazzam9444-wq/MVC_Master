const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'../wwwroot/js/avatar-fallback.js'),'utf8');
function setup({avatar=true,name='رامي العبدلي',complete=false,width=0}={}){
  const handlers={};
  class Image{constructor(){this.src='/missing-avatar.png';this.alt='';this.complete=complete;this.naturalWidth=width}matches(){return avatar}closest(){return{querySelector:()=>({textContent:name})}}}
  const image=new Image();
  const context={HTMLImageElement:Image,MutationObserver:class{observe(){}},document:{body:{},readyState:'complete',addEventListener:(k,f)=>handlers[k]=f,querySelectorAll:()=>[image]}};
  vm.runInNewContext(source,context);
  return {image,avatar:context.KicksAvatar,error:()=>handlers.error({target:image})};
}
test('failed dynamic avatar gets a local, escaped initials image',()=>{
  const h=setup({name:'<script> &'});h.error();
  assert.ok(h.image.src.startsWith('data:image/svg+xml'));
  const svg=decodeURIComponent(h.image.src.split(',')[1]);assert.ok(svg.includes('&lt;'));assert.ok(!svg.includes('<script>'));
  const once=h.image.src;h.error();assert.equal(h.image.src,once);
});
test('already failed avatars recover while valid photos stay unchanged',()=>{
  assert.ok(setup({complete:true}).image.src.startsWith('data:'));
  assert.equal(setup({complete:true,width:120}).image.src,'/missing-avatar.png');
});
test('field imagery and other image failures are not replaced',()=>{
  const h=setup({avatar:false});h.error();assert.equal(h.image.src,'/missing-avatar.png');
});
test('branded monograms support Arabic/English, empty names and hostile input',()=>{
 const {avatar}=setup();for(const name of ['رامي العبدلي','Alex Morgan','','<script> &']){const uri=avatar.url(name),svg=decodeURIComponent(uri.split(',')[1]);assert.ok(svg.includes('#B5FF36'));assert.ok(!svg.includes('<script>'));assert.ok(svg.includes('<text'));assert.ok(uri.startsWith('data:image/svg+xml'));assert.ok(!svg.includes('href='));}
 assert.ok(decodeURIComponent(avatar.url('Alex Morgan')).includes('A M'));
 assert.ok(decodeURIComponent(avatar.url('رامي العبدلي')).includes('ر ع'));// the article "ال" is skipped
});
