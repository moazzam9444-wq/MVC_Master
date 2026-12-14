// KICKS auth: scrubs the player film with the form. Email walks him off the ball,
// the password winds up the shot, and submit plays the kick. Reads the form only.
(()=>{
const sc=document.getElementById('scene'),f=document.getElementById('authForm'),v=document.getElementById('authFilm');
if(!sc||!f||!v)return;
const R=matchMedia('(prefers-reduced-motion:reduce)');
const bars=[...sc.querySelectorAll('.track i')];
const reg=()=>location.pathname.endsWith('/register.html');
const owner=()=>reg()&&!!f.querySelector('[name=role][value=owner]')?.checked;
const rules=[v=>v.length>=8,v=>/[a-z]/i.test(v),v=>/[0-9]/.test(v)];
const clamp=x=>Math.max(0,Math.min(1,x));
// film timing (seconds): foot on the ball, stepped back, wound up, follow-through
const T_BACK=1.2,T_WIND=2.05,T_END=3.3;
let target=0,shown=0,kicking=false,rewindUntil=0;

function parts(){
 const e=f.email,ok=e.value!==''&&e.validity.valid,pw=f.password.value;
 let a=ok?1:Math.min(.85,e.value.trim().length/24),b,c;
 if(reg()){
  const nm=f.fullName.value.trim().length>=2;a=(a+(nm?1:f.fullName.value.trim()?.4:0))/2;
  b=rules.filter(fn=>fn(pw)).length/3;
  const cv=f.confirmPassword.value;c=cv?(cv===pw&&b>=1?(owner()&&!f.ownerProof.files.length?.7:1):.4):0;
 }else{b=clamp(pw.length/8);c=ok&&pw.length>0?(b>=1?1:.3):0}
 return[a,b,c];
}
function update(){
 const p=parts();
 p.forEach((x,i)=>sc.style.setProperty('--t'+(i+1),x.toFixed(3)));
 const bad=id=>!!f.querySelector('#'+id+'[aria-invalid=true]');
 const b=[bad('email')||bad('fullName'),bad('password'),bad('confirmPassword')||bad('ownerProof')];
 bars.forEach((el,i)=>el.toggleAttribute('data-bad',b[i]));
 sc.style.setProperty('--kp',((p[0]+p[1])/2).toFixed(3));
 sc.dataset.role=owner()?'owner':'player';
 target=performance.now()<rewindUntil?0:p[0]*T_BACK+p[1]*(T_WIND-T_BACK);
 tick();
}
let raf=0;
function tick(){if(!raf&&!kicking)raf=requestAnimationFrame(step)}
function step(){
 raf=0;if(kicking)return;
 if(!v.readyState){v.addEventListener('loadeddata',tick,{once:true});return}
 const d=target-shown;
 if(Math.abs(d)<.004){shown=target}else shown+=d*(R.matches?1:.14);
 if(!v.seeking&&Math.abs(v.currentTime-shown)>.004)v.currentTime=shown;
 if(shown!==target||v.seeking)tick();
}
// submit: kicks-auth-redesign.js sets data-pending, then the form posts about 750ms later
new MutationObserver(()=>{
 if(sc.hasAttribute('data-pending')&&!kicking){
  if(R.matches)return;kicking=true;cancelAnimationFrame(raf);raf=0;
  v.currentTime=Math.max(shown,T_WIND-.25);v.playbackRate=1.7;
  const stop=()=>{if(v.currentTime>=T_END){v.pause();v.removeEventListener('timeupdate',stop)}};
  v.addEventListener('timeupdate',stop);v.play().catch(()=>{});
 }else if(!sc.hasAttribute('data-pending')&&kicking){
  kicking=false;v.pause();v.playbackRate=1;shown=v.currentTime;update();
 }
}).observe(sc,{attributes:true,attributeFilter:['data-pending']});
// a new error sends him back to the ball for a moment
let errs=0;
new MutationObserver(()=>{
 const n=f.querySelectorAll('[aria-invalid=true]').length;
 if(n>errs&&!R.matches){rewindUntil=performance.now()+900;setTimeout(update,950)}
 errs=n;queueMicrotask(update);
}).observe(f,{attributes:true,subtree:true,attributeFilter:['aria-invalid']});
['input','change','focusout'].forEach(ev=>f.addEventListener(ev,()=>queueMicrotask(update)));
addEventListener('popstate',()=>setTimeout(update,250));
document.getElementById('switchCopy')?.addEventListener('click',()=>setTimeout(update,250));
addEventListener('pageshow',e=>{if(e.persisted){kicking=false;v.pause()}update()});
if(document.getElementById('authSummary')&&!R.matches){rewindUntil=0}
update();
})();
