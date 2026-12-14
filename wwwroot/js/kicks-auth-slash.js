// KICKS auth: each brand slash belongs to one part of the form and fills as it is completed.
// Form logic and validation stay in kicks-auth-redesign.js; this only reads the form.
(()=>{
const sc=document.getElementById('scene'),f=document.getElementById('authForm'),d=document.documentElement;
if(!sc||!f||!sc.querySelector('.slashes'))return;
const bars=[...sc.querySelectorAll('.slashes i')],labels=[...sc.querySelectorAll('.legend li')];
const reg=()=>location.pathname.endsWith('/register.html');
const owner=()=>reg()&&!!f.querySelector('[name=role][value=owner]')?.checked;
const rules=[v=>v.length>=8,v=>/[a-z]/i.test(v),v=>/[0-9]/.test(v)];
const TXT={en:{login:['Email','Password','Ready'],reg:['Your details','Password','Confirm']},
           ar:{login:['البريد الإلكتروني','كلمة المرور','جاهز'],reg:['بياناتك','كلمة المرور','التأكيد']}};
// which slash each field belongs to
const slot=id=>reg()?({fullName:0,email:0,password:1,confirmPassword:2,ownerProof:2})[id]:({email:0,password:1})[id];
const clamp=v=>Math.max(0,Math.min(1,v));
function levels(){
 const e=f.email,ok=e.value!==''&&e.validity.valid,pw=f.password.value;
 const mail=ok?1:Math.min(.85,e.value.trim().length/24);
 if(!reg()){const p=clamp(pw.length/8);return[mail,p,ok&&pw.length>0?(p>=1?1:.2+.6*p):0]}
 const nm=f.fullName.value.trim(),name=nm.length>=2?1:nm.length?.3:0;
 const rule=rules.filter(fn=>fn(pw)).length/3,cv=f.confirmPassword.value;
 let conf=cv?(cv===pw&&rule>=1?1:Math.min(.7,cv.length/Math.max(8,pw.length))):0;
 if(owner()&&conf>=1&&!f.ownerProof.files.length)conf=.75;
 return[(name+mail)/2,rule,conf];
}
function update(){
 const lv=levels(),r=reg(),txt=TXT[d.lang==='ar'?'ar':'en'][r?'reg':'login'];
 const a=document.activeElement,focus=f.contains(a)&&a.id&&slot(a.id)!==undefined?slot(a.id)+1:0;
 const bad=[false,false,false];f.querySelectorAll('[aria-invalid=true]').forEach(n=>{const s=slot(n.id);if(s!==undefined)bad[s]=true});
 lv.forEach((v,i)=>{
  sc.style.setProperty('--ks'+(i+1),v.toFixed(3));
  for(let k=i;k<bars.length;k+=3){bars[k].toggleAttribute('data-full',v>=1);bars[k].toggleAttribute('data-bad',bad[i])}
  if(labels[i]){labels[i].textContent=txt[i];labels[i].toggleAttribute('data-full',v>=1);labels[i].toggleAttribute('data-on',focus===i+1);labels[i].toggleAttribute('data-bad',bad[i])}
 });
 sc.style.setProperty('--kavg',((lv[0]+lv[1]+lv[2])/3).toFixed(3));
 focus?sc.dataset.focus=focus:delete sc.dataset.focus;
 sc.dataset.role=owner()?'owner':'player';
}
const soon=()=>queueMicrotask(update);
['input','change','focusin','focusout','submit'].forEach(ev=>f.addEventListener(ev,soon));
new MutationObserver(soon).observe(d,{attributes:true,attributeFilter:['lang']});
new MutationObserver(soon).observe(f,{attributes:true,subtree:true,attributeFilter:['aria-invalid']});
addEventListener('popstate',()=>setTimeout(update,250));
document.getElementById('switchCopy')?.addEventListener('click',()=>setTimeout(update,250));
addEventListener('pageshow',update);
update();
})();
