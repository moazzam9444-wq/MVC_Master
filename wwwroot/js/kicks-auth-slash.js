// KICKS auth: fills the three brand slashes from the form. Form logic stays in kicks-auth-redesign.js.
(()=>{
const sc=document.getElementById('scene'),f=document.getElementById('authForm');
if(!sc||!f||!sc.querySelector('.slashes'))return;
const bars=[...sc.querySelectorAll('.slashes i')];
const reg=()=>location.pathname.endsWith('/register.html');
const rules=[v=>v.length>=8,v=>/[a-z]/i.test(v),v=>/[0-9]/.test(v)];
function update(){
 const e=f.email,ok=e.value!==''&&e.validity.valid,pw=f.password.value,r=reg();
 const s1=ok?1:Math.min(.85,e.value.trim().length/24);
 const s2=r?rules.filter(fn=>fn(pw)).length/3:Math.min(1,pw.length/8);
 const name=!r||f.fullName.value.trim().length>=2,conf=!r||(f.confirmPassword.value!==''&&f.confirmPassword.value===pw);
 const s3=ok&&s2>=1&&name&&conf?1:ok&&pw?.25:0;
 [s1,s2,s3].forEach((v,i)=>{sc.style.setProperty('--ks'+(i+1),v.toFixed(3));bars[i].toggleAttribute('data-full',v>=1)});
 sc.dataset.role=r&&f.querySelector('[name=role][value=owner]')?.checked?'owner':'player';
}
['input','change','focusin','focusout'].forEach(ev=>f.addEventListener(ev,()=>queueMicrotask(update)));
addEventListener('popstate',()=>setTimeout(update,250));
document.getElementById('switchCopy')?.addEventListener('click',()=>setTimeout(update,250));
addEventListener('pageshow',update);
update();
})();
