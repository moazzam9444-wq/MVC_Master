const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const source=fs.readFileSync(require('node:path').join(__dirname,'../wwwroot/js/account.js'),'utf8');
function app(role){
 const handlers={},events={},account={innerHTML:'',dataset:{}},menu={hidden:true};let focused=false;
 const button={setAttribute(k,v){this[k]=v},focus(){focused=true},addEventListener(){}};
 const profile=role?{id:7,role,name:'<captain>',avatar:null}:null;
 const nodes={'kicks-auth-state':{textContent:JSON.stringify({profile,token:'test-token'})},navbarAccount:account,avatarMenu:menu,avatarMenuButton:button,logoutAccount:{addEventListener(){}}};
 const document={currentScript:{src:'http://localhost/js/account.js'},getElementById:id=>nodes[id]||null,querySelector:s=>s==='#mainNavbar'?{querySelectorAll:()=>[]}:null,addEventListener(k,fn){(handlers[k]??=[]).push(fn)}};
 const window={addEventListener(k,fn){events[k]=fn}},KicksStore={escape:s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')};
 vm.runInNewContext(source,{document,window,KicksStore,KicksAvatar:{url:()=>'/avatar.svg'},URL,location:{pathname:'/Pages/Fields/fields.html',search:'',hash:''},setTimeout,clearTimeout});
 return {account,window,menu,button,escape(){const e={key:'Escape',preventDefault(){this.defaultPrevented=true}};for(const f of handlers.keydown)f(e);return {prevented:!!e.defaultPrevented,focused}},refresh(){window.KicksAuth.refreshNavigation()}};
}
test('guest keeps separate localized login and sign-up links after every refresh',()=>{
 const f=app();for(let i=0;i<3;i++){f.refresh();assert.match(f.account.innerHTML,/class="account-login" href="http:\/\/localhost\/Pages\/Auth\/login.html"/);assert.match(f.account.innerHTML,/class="account-register" href="http:\/\/localhost\/Pages\/Auth\/register.html"/);assert.match(f.account.innerHTML,/data-shell-ar="إنشاء حساب"/);assert.doesNotMatch(f.account.innerHTML,/Dashboard|avatarMenu/);}
});
for(const role of ['player','owner','admin']){
 test(role+' account links only target its own dashboard and profile',()=>{
  const f=app(role);assert.equal(f.window.KicksAuth.dashboard(),'http://localhost/Pages/Dashboard/'+role+'.html');
  assert.match(f.account.innerHTML,new RegExp('href="http://localhost/Pages/Dashboard/'+role+'\\.html#profile"'));
  assert.match(f.account.innerHTML,new RegExp('href="http://localhost/Pages/Dashboard/'+role+'\\.html"'));
  assert.doesNotMatch(f.account.innerHTML,/class="account-login"|class="account-register"|<captain>/);assert.match(f.account.innerHTML,/&lt;captain&gt;/);
  for(const other of ['player','owner','admin'].filter(r=>r!==role))assert.ok(!f.account.innerHTML.includes('/Dashboard/'+other+'.html'));
 });
 test(role+' Escape closes account submenu and preserves the parent navigation',()=>{
  const f=app(role);f.menu.hidden=false;const result=f.escape();assert.equal(f.menu.hidden,true);assert.equal(f.button['aria-expanded'],'false');assert.deepEqual(result,{prevented:true,focused:true});
 });
}
