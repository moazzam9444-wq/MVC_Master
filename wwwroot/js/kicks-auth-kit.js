// KICKS auth: prints the name on the shirt, fills the number with the password and
// turns the shirt on submit. It only reads the form; kicks-auth-redesign.js owns the form.
(()=>{
const sc=document.getElementById('scene'),f=document.getElementById('authForm'),d=document.documentElement;
const nameEl=document.getElementById('kitName');
if(!sc||!f||!nameEl)return;
const nameText=nameEl.parentNode;
const reg=()=>location.pathname.endsWith('/register.html');
const owner=()=>reg()&&!!f.querySelector('[name=role][value=owner]')?.checked;
const rules=[v=>v.length>=8,v=>/[a-z]/i.test(v),v=>/[0-9]/.test(v)];
const PH={en:'YOUR NAME',ar:'اسمك'};
const clamp=v=>Math.max(0,Math.min(1,v));
let shown='\u0001';
function name(){
 const raw=reg()?f.fullName.value.trim():f.email.value.trim().split('@')[0].replace(/[._\-+]+/g,' ').replace(/[0-9]+/g,'').trim();
 return raw.toLocaleUpperCase(d.lang==='ar'?'ar':'en').slice(0,16);
}
function printName(n){
 if(n===shown)return;
 const grew=n.startsWith(shown)&&n.length===shown.length+1;
 nameEl.textContent='';
 if(!n){nameText.toggleAttribute('data-empty',true);nameEl.textContent=PH[d.lang==='ar'?'ar':'en']}
 else{
  nameText.removeAttribute('data-empty');
  if(grew){nameEl.append(shown);const t=document.createElementNS('http://www.w3.org/2000/svg','tspan');t.textContent=n.slice(-1);nameEl.append(t)}
  else nameEl.textContent=n;
 }
 nameText.setAttribute('font-size',n.length>12?'26':n.length>9?'30':'');
 shown=n;
}
function level(){
 const pw=f.password.value;
 if(!reg())return clamp(pw.length/8);
 let v=rules.filter(fn=>fn(pw)).length/3*.85;
 const cv=f.confirmPassword.value;if(v>=.85&&cv&&cv===pw)v=1;
 return v;
}
function ready(){
 const e=f.email,ok=e.value!==''&&e.validity.valid,pw=f.password.value;
 if(!reg())return ok&&pw.length>=1&&level()>=1;
 return ok&&f.fullName.value.trim().length>=2&&level()>=1&&(!owner()||f.ownerProof.files.length>0);
}
function update(){
 printName(name());
 sc.style.setProperty('--kf',level().toFixed(3));
 sc.toggleAttribute('data-ready',ready());
 const a=document.activeElement,id=f.contains(a)?a.id:'';
 const part=id==='password'||id==='confirmPassword'?'num':id==='email'||id==='fullName'?'name':'';
 part?sc.dataset.focus=part:delete sc.dataset.focus;
 const bad=id=>f.querySelector('#'+id+'[aria-invalid=true]');
 sc.toggleAttribute('data-bad-name',!!(bad('email')||bad('fullName')));
 sc.toggleAttribute('data-bad-num',!!(bad('password')||bad('confirmPassword')));
 sc.dataset.role=owner()?'owner':'player';
}
const soon=()=>queueMicrotask(update);
['input','change','focusin','focusout','submit'].forEach(ev=>f.addEventListener(ev,soon));
new MutationObserver(()=>{shown='\u0001';update()}).observe(d,{attributes:true,attributeFilter:['lang']});
new MutationObserver(soon).observe(f,{attributes:true,subtree:true,attributeFilter:['aria-invalid']});
addEventListener('popstate',()=>setTimeout(update,250));
document.getElementById('switchCopy')?.addEventListener('click',()=>setTimeout(update,250));
addEventListener('pageshow',update);
update();
})();
