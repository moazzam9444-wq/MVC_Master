/* Local card illustration. No request, storage, analytics or payment submission. */
(()=>{'use strict';
const $=id=>document.getElementById(id),form=$('ceForm');if(!form)return;
const card=$('ceCard'),inputs=['Number','Holder','Month','Year','Cvv'].map(k=>$('ce'+k));
const ar=()=>document.documentElement.lang.startsWith('ar'),txt=(en,arabic)=>ar()?arabic:en;
function translate(){document.querySelectorAll('[data-ce-en]').forEach(e=>e.textContent=e.dataset[ar()?'ceAr':'ceEn']);$('ceMonth').setAttribute('aria-label',txt('Expiry month','شهر الانتهاء'));$('ceYear').setAttribute('aria-label',txt('Expiry year','سنة الانتهاء'));}
function brand(n){return /^4/.test(n)?'VISA':/^(5[1-5]|2[2-7])/.test(n)?'Mastercard':/^3[47]/.test(n)?'AMEX':'CARD';}
function digits(el,max){el.value=el.value.replace(/\D/g,'').slice(0,max);}
function render(){
const n=$('ceNumber').value.replace(/\D/g,''),holder=$('ceHolder').value.trim(),month=$('ceMonth').value,year=$('ceYear').value;
card.querySelector('[data-display=number]').textContent=(n?n.slice(0,4)+'•'.repeat(Math.max(0,n.length-8))+n.slice(Math.max(4,n.length-4)):'').padEnd(n.length>16?19:16,'•').replace(/(.{4})(?=.)/g,'$1 ');
card.querySelector('[data-display=holder]').textContent=holder.toUpperCase()||'YOUR NAME';
card.querySelector('[data-display=expiry]').textContent=(month||'MM')+' / '+(year?year.slice(-2):'YY');
card.querySelector('[data-display=cvv]').textContent='•'.repeat($('ceCvv').value.length)||'•••';
card.querySelector('[data-display=brand]').textContent=brand(n);
}
function luhn(n){let sum=0,alt=false;for(let i=n.length-1;i>=0;i--){let d=Number(n[i]);if(alt){d*=2;if(d>9)d-=9;}sum+=d;alt=!alt;}return n.length>=13&&n.length<=19&&sum%10===0;}
function errors(){
const now=new Date(),parts=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Amman',year:'numeric',month:'numeric'}).formatToParts(now),year=Number(parts.find(p=>p.type==='year').value),month=Number(parts.find(p=>p.type==='month').value);
return {
Number:luhn($('ceNumber').value.replace(/\D/g,''))?'':txt('Enter a valid sample card number.','أدخل رقم بطاقة افتراضي صالح.'),
Holder:$('ceHolder').value.trim().length>=2?'':txt('Enter the name on the sample card.','أدخل الاسم على البطاقة الافتراضية.'),
Expiry:$('ceMonth').value&&$('ceYear').value&&(Number($('ceYear').value)>year||Number($('ceYear').value)===year&&Number($('ceMonth').value)>=month)?'':txt('Choose a current or future expiration date.','اختار تاريخ انتهاء حالي أو مستقبلي.'),
Cvv:/^\d{3,4}$/.test($('ceCvv').value)?'':txt('Enter 3 or 4 digits.','أدخل 3 أو 4 أرقام.')
};}
function showErrors(){const all=errors();for(const[k,v]of Object.entries(all)){if($('ce'+k+'Error'))$('ce'+k+'Error').textContent=v;const el=$('ce'+k);if(el)el.setAttribute('aria-invalid',String(!!v));else for(const id of ['ceMonth','ceYear'])$(id).setAttribute('aria-invalid',String(!!v));}return !Object.values(all).some(Boolean);}
for(const input of inputs){
input.addEventListener('input',()=>{if(input.id==='ceNumber'){digits(input,19);input.value=input.value.replace(/(\d{4})(?=\d)/g,'$1 ');}if(input.id==='ceCvv')digits(input,4);render();if(form.dataset.checked)showErrors();});
input.addEventListener('change',render);
input.addEventListener('focus',()=>{card.classList.toggle('is-flipped',input.dataset.focus==='cvv');card.dataset.focus=input.dataset.focus;});
}
form.addEventListener('focusout',e=>{if(!form.contains(e.relatedTarget)){card.classList.remove('is-flipped');delete card.dataset.focus;}});
$('ceSample').onclick=()=>{$('ceNumber').value='4242 4242 4242 4242';$('ceHolder').value='KICKS PLAYER';$('ceMonth').value='12';$('ceYear').value=String(new Date().getUTCFullYear()+2);$('ceCvv').value='123';render();if(form.dataset.checked)showErrors();};
form.onsubmit=e=>{e.preventDefault();form.dataset.checked='true';if(!showErrors()){form.querySelector('[aria-invalid=true]')?.focus();return;}
$('ceReceiptHolder').textContent=$('ceHolder').value.trim();
$('ceReceiptLast').textContent=brand($('ceNumber').value.replace(/\D/g,''))+' •••• '+$('ceNumber').value.replace(/\D/g,'').slice(-4);
$('ceReceiptDate').textContent=new Intl.DateTimeFormat(ar()?'ar-JO':'en-GB',{timeZone:'Asia/Amman',dateStyle:'medium',timeStyle:'short'}).format(new Date());
form.hidden=true;$('ceReceipt').hidden=false;card.classList.remove('is-flipped');delete card.dataset.focus;
$('ceEdit').focus();};
$('ceEdit').onclick=()=>{$('ceReceipt').hidden=true;form.hidden=false;$('ceNumber').focus();};
new MutationObserver(translate).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
translate();render();
})();
