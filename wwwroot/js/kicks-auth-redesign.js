(()=>{
const $=i=>document.getElementById(i),d=document.documentElement,f=$('authForm'),sc=$('scene'),ph=$('photo'),R=matchMedia('(prefers-reduced-motion:reduce)');
const L={en:{skip:'Skip to form',h1a:'Step onto',h1b:'the pitch.',find:'Find your pitch',login:'Log in',reg:'Create account',introL:'Welcome back to KICKS.',introP:'Your next match starts here.',introO:'Bring your pitch to KICKS.',googleError:'Google sign-in failed. Please try again.',google:'Continue with Google',or:'or use your email',acct:'Account type',player:'Player',owner:'Field owner',name:'Full name',email:'Email address',pass:'Password',confirm:'Confirm password',show:'Show',hide:'Hide',r1:'8+ characters',r2:'One letter',r3:'One number',proof:'Field ownership proof / license',attach:'Attach document',nofile:'No document selected',proofHint:'PDF, JPG, PNG or WebP · Max 1 MB.',reviewTitle:'Request submitted',reviewState:'Under review',reviewBody:'The KICKS team will review your account. You can log in as soon as it’s approved.',reviewDone:'Got it',reviewHome:'Back to home',approval:'Your request will be reviewed by an admin before you can log in.',newq:'New to the team?',create:'Create an account',haveq:'Already have an account?',loginLink:'Log in',e_name:'Enter your full name (at least 2 characters).',e_email:'Enter a valid email address.',e_pass:'Enter your password.',e_rule:'Use at least 8 characters with a letter and a number.',e_match:'Your passwords must match.',e_proof:'Upload a PDF, JPG, PNG or WebP document up to 1 MB.',check:'Check the highlighted fields.',mailok:'Email format looks good.',mailbad:'Use a format like name@example.com.',going:'Walking out…',done:'You’re on the pitch. Preview only: nothing was sent.',toL:'Switch to light mode',toD:'Switch to dark mode',lang:'العربية',langAria:'التبديل إلى العربية'},
ar:{skip:'انتقل إلى النموذج',h1a:'ادخل',h1b:'أرض الملعب.',find:'ابحث عن ملعبك',login:'تسجيل الدخول',reg:'إنشاء حساب',introL:'أهلاً بعودتك إلى KICKS.',introP:'مباراتك القادمة تبدأ من هنا.',introO:'اعرض ملعبك على KICKS.',googleError:'تعذّر تسجيل الدخول عبر Google. حاول مرة أخرى.',google:'المتابعة عبر Google',or:'أو استخدم بريدك الإلكتروني',acct:'نوع الحساب',player:'لاعب',owner:'مالك ملعب',name:'الاسم الكامل',email:'البريد الإلكتروني',pass:'كلمة المرور',confirm:'تأكيد كلمة المرور',show:'إظهار',hide:'إخفاء',r1:'8 أحرف فأكثر',r2:'حرف واحد',r3:'رقم واحد',proof:'إثبات ملكية الملعب / الترخيص',attach:'إرفاق مستند',nofile:'لم يتم اختيار مستند',proofHint:'PDF أو JPG أو PNG أو WebP · الحد الأقصى 1 م.ب.',reviewTitle:'تم استلام طلبك',reviewState:'قيد المراجعة',reviewBody:'سيراجع فريق كيكس طلبك. يمكنك تسجيل الدخول فور الموافقة على حسابك.',reviewDone:'فهمت',reviewHome:'العودة للرئيسية',approval:'سيراجع المشرف طلبك قبل أن تتمكن من تسجيل الدخول.',newq:'جديد في الفريق؟',create:'أنشئ حساباً',haveq:'لديك حساب؟',loginLink:'سجّل الدخول',e_name:'أدخل اسمك الكامل (حرفان على الأقل).',e_email:'أدخل بريداً إلكترونياً صالحاً.',e_pass:'أدخل كلمة المرور.',e_rule:'استخدم 8 أحرف على الأقل مع حرف ورقم.',e_match:'يجب أن تتطابق كلمتا المرور.',e_proof:'ارفع ملف PDF أو JPG أو PNG أو WebP بحجم أقصاه 1 م.ب.',check:'راجع الحقول المحددة.',mailok:'صيغة البريد صحيحة.',mailbad:'استخدم صيغة مثل name@example.com.',going:'جارٍ الدخول…',done:'أنت الآن على أرض الملعب. معاينة فقط: لم يُرسل شيء.',toL:'التبديل إلى الوضع الفاتح',toD:'التبديل إلى الوضع الداكن',lang:'English',langAria:'Switch to English'}};
let lang=d.lang==='ar'?'ar':'en',mode=location.pathname.endsWith('/auth/register')?'register':'login',E={},S='',vis=0,busy=0;
const requestedRole=f.dataset.requestedRole||new URLSearchParams(location.search).get('role');
if(['player','owner'].includes(requestedRole))f.querySelector('[name=role][value='+requestedRole+']').checked=true;
const t=k=>L[lang][k]??L.en[k]??k,reg=()=>mode==='register',own=()=>reg()&&f.role.value==='owner';
const ids={fullName:'nameError',email:'emailError',password:'passwordError',confirmPassword:'confirmError',ownerProof:'proofError'};
const rules=[v=>v.length>=8,v=>/[a-z]/i.test(v),v=>/[0-9]/.test(v)];
function err(id,key){E[id]=key||'';$(ids[id]).textContent=key?t(key):'';key?$(id).setAttribute('aria-invalid','true'):$(id).removeAttribute('aria-invalid')}
function status(k){S=k||'';$('formStatus').textContent=S?t(S):''}
function paint(){
 const r=reg(),o=own();document.body.classList.toggle('reg',r);
 f.action=r?'/auth/register':'/auth/login';f.password.autocomplete=r?'new-password':'current-password';
 document.querySelectorAll('[data-i]').forEach(n=>n.textContent=t(n.dataset.i));
 $('formTitle').textContent=t(r?'reg':'login');$('formIntro').textContent=t(r?(o?'introO':'introP'):'introL');
 for(const k of['roleSet','nameGroup','confirmGroup','passwordHint','approvalNotice'])$(k).hidden=!r;
 $('ownerProofGroup').hidden=!o;f.fullName.required=f.confirmPassword.required=r;f.ownerProof.required=o;
 $('submitLabel').textContent=t(busy?'going':r?'reg':'login');
 $('switchCopy').innerHTML=t(r?'haveq':'newq')+' <a href="'+(r?'/auth/login':'/auth/register')+location.search+'">'+t(r?'loginLink':'create')+'</a>';
 document.title='KICKS · '+t(r?'reg':'login');
 $('proofFileName').textContent=f.ownerProof.files[0]?.name||t('nofile');
 document.querySelectorAll('[data-password]').forEach(b=>{const s=$(b.dataset.password).type==='text';b.textContent=t(s?'hide':'show');b.setAttribute('aria-label',t(s?'hide':'show')+' '+t(b.dataset.password==='password'?'pass':'confirm'))});
}
function scn(){
 const e=f.email,ok=e.value!==''&&e.validity.valid,bad=vis&&e.value!==''&&!ok,pw=f.password.value,ae=document.activeElement;
 e.dataset.format=ok?'valid':bad?'invalid':'';$('mailHint').textContent=E.email?'':ok?t('mailok'):bad?t('mailbad'):'';
 const c=rules.map(fn=>reg()&&fn(pw));[...$('passwordHint').children].forEach((n,i)=>n.toggleAttribute('data-met',c[i]));
 sc.dataset.lamps=reg()&&pw?c.filter(Boolean).length:ok?(pw?3:2):e.value?1:0;
 sc.toggleAttribute('data-lit',ok);sc.toggleAttribute('data-close',ae===f.password||ae===f.confirmPassword);
 sc.toggleAttribute('data-error',bad||!!f.querySelector('[aria-invalid]'));
}
function ui(){const dk=d.dataset.theme==='dark',tb=$('themeBtn'),lb=$('langBtn');
 tb.setAttribute('aria-checked',dk);tb.setAttribute('aria-label',t(dk?'toL':'toD'));tb.title=t(dk?'toL':'toD');
 lb.textContent=t('lang');lb.lang=lang==='ar'?'en':'ar';lb.setAttribute('aria-label',t('langAria'));
 paint();for(const i in ids)if(E[i])err(i,E[i]);status(S);scn()}
async function swap(fn,focus){
 const s=$('stack'),a=document.activeElement;if(busy)return;
 if(R.matches){fn();if(focus)$(focus).focus({preventScroll:true});return}
 const h0=s.offsetHeight;s.inert=true;
 const out=s.animate([{opacity:1,transform:'none'},{opacity:0,transform:'translateY(12px)'}],{duration:150,easing:'ease-in',fill:'forwards'});await out.finished;
 fn();out.cancel();const h1=s.offsetHeight;
 ph.animate([{filter:'brightness(1.6)'},{filter:'none'}],{duration:700,easing:'ease-out'});
 await s.animate([{height:h0+'px',opacity:0,transform:'translateY(12px)'},{height:h1+'px',opacity:1,transform:'none'}],{duration:420,easing:'cubic-bezier(.22,1,.36,1)'}).finished;
 s.inert=false;focus?$(focus).focus({preventScroll:true}):a&&f.contains(a)&&a.focus?.({preventScroll:true});
}
function go(n){swap(()=>{mode=n;f.password.value=f.confirmPassword.value='';f.password.type=f.confirmPassword.type='password';document.querySelectorAll('[data-password]').forEach(b=>b.setAttribute('aria-pressed','false'));for(const i in ids)err(i,'');status('');vis=0;paint();scn()},n==='register'?'fullName':'email')}
$('switchCopy').addEventListener('click',e=>{
 const a=e.target.closest('a');
 if(!a||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey||busy)return;
 e.preventDefault();history.pushState(null,'',a.href);
 go(location.pathname.endsWith('/auth/register')?'register':'login');
});
addEventListener('popstate',()=>go(location.pathname.endsWith('/auth/register')?'register':'login'));
f.querySelectorAll('[name=role]').forEach(r=>r.addEventListener('change',()=>swap(()=>{paint();scn()})));
f.ownerProof.addEventListener('change',paint);
document.querySelectorAll('[data-password]').forEach(b=>b.addEventListener('click',()=>{const i=$(b.dataset.password),s=i.type==='password';i.type=s?'text':'password';b.setAttribute('aria-pressed',s);paint()}));
f.addEventListener('input',e=>{if(ids[e.target.id])err(e.target.id,'');status('');scn()});
f.addEventListener('focusin',scn);f.addEventListener('change',scn);
f.addEventListener('focusout',e=>{if(e.target===f.email)vis=1;queueMicrotask(scn)});
f.addEventListener('submit',e=>{
 e.preventDefault();if(busy)return;const bad=[],fail=(i,k)=>{err(i,k);bad.push(i)};Object.keys(ids).forEach(i=>err(i,''));
 const pw=f.password.value;
 if(reg()&&f.fullName.value.trim().length<2)fail('fullName','e_name');
 f.email.value=f.email.value.trim();if(!f.email.value||!f.email.validity.valid)fail('email','e_email');
 if(!pw)fail('password','e_pass');else if(reg()&&!rules.every(fn=>fn(pw)))fail('password','e_rule');
 if(reg()&&(!f.confirmPassword.value||f.confirmPassword.value!==pw))fail('confirmPassword','e_match');
 const pf=f.ownerProof.files[0];
 if(own()&&(!pf||!['application/pdf','image/jpeg','image/png','image/webp'].includes(pf.type)||pf.size<=0||pf.size>1048576))fail('ownerProof','e_proof');
 if(bad.length){status('check');bad.forEach(i=>{const x=$(i).closest('.field');x.classList.remove('shake');void x.offsetWidth;x.classList.add('shake')});$(bad[0]).focus();scn();return}
 busy=1;paint();$('submitAuth').setAttribute('aria-busy','true');$('submitAuth').disabled=true;sc.toggleAttribute('data-pending',true);
 setTimeout(()=>{
  return HTMLFormElement.prototype.submit.call(f);
},R.matches?0:750);
});
f.addEventListener('animationend',e=>e.target.classList.remove('shake'));
addEventListener('kicks-theme-change',ui);
$('themeBtn').addEventListener('click',()=>{const v=d.dataset.theme==='dark'?'light':'dark';window.KicksTheme.toggleFrom($('themeBtn'));ui()});
$('langBtn').addEventListener('click',()=>{lang=lang==='ar'?'en':'ar';d.lang=lang;d.dir=lang==='ar'?'rtl':'ltr';try{localStorage.setItem('kicks-lang',lang)}catch(e){}ui()});
if(!R.matches&&matchMedia('(pointer:fine)').matches)addEventListener('pointermove',e=>{sc.style.setProperty('--px',(e.clientX/innerWidth-.5)*2);sc.style.setProperty('--py',(e.clientY/innerHeight-.5)*2)},{passive:true});
ui();
const review=$('reviewDialog');
if(review){
 $('reviewDone').addEventListener('click',()=>review.close());
 review.addEventListener('close',()=>$('email').focus({preventScroll:true}));
 review.showModal();
}
const serverNotice=$('formStatus').dataset.serverNotice;
if(serverNotice)$('formStatus').textContent=serverNotice;
if($('authSummary'))sc.setAttribute('data-error','');
addEventListener('pageshow',e=>{
 if(!e.persisted)return;
 busy=0;sc.removeAttribute('data-pending');$('submitAuth').disabled=false;
 $('submitAuth').removeAttribute('aria-busy');paint();scn();
});
})();
