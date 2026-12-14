/* Stripe owns all card fields. Only a verified server receipt confirms payment. */
(()=>{
 'use strict';
 const root=document.querySelector('[data-stripe-checkout]');if(!root)return;
 const id=root.dataset.stripeCheckout,notice=document.getElementById('stripeCheckoutNotice'),retry=document.getElementById('stripeRetry');
 let checkout,sdk,busy=false,disposed=false;
 const form=document.getElementById('payForm'),email=document.getElementById('payEmail'),pay=document.getElementById('paySubmit');
 function appearance(){
   const dark=document.documentElement.dataset.theme==='dark';
   return {theme:dark?'night':'stripe',variables:{
     colorPrimary:dark?'#b6f942':'#287341',colorBackground:dark?'#132431':'#f9fbfa',
     colorText:dark?'#f1faf4':'#102234',colorTextPlaceholder:dark?'#9dacb7':'#66756e',
     borderRadius:'12px',fontFamily:'Arial, sans-serif',spacingUnit:'5px'
   },rules:{
     '.Input':{border:'1px solid '+(dark?'#425663':'#cddbd3'),boxShadow:'none',padding:'14px'},
     '.Input:focus':{borderColor:dark?'#b6f942':'#398651',boxShadow:'0 0 0 3px rgba(111,186,70,.16)'},
     '.Label':{fontSize:'14px',fontWeight:'600',marginBottom:'8px'}
   }};
 }
 addEventListener('kicks-theme-change',()=>sdk?.changeAppearance(appearance()));
 const ar=()=>document.documentElement.lang.startsWith('ar');
 const text=(en,arabic)=>ar()?arabic:en;
 function translate(){root.querySelectorAll('[data-pay-en]').forEach(e=>e.textContent=e.dataset[ar()?'payAr':'payEn']);}
 async function start(){
   if(busy)return;busy=true;retry.hidden=true;
   try{
     if(typeof Stripe!=='function')throw Error(text('Stripe could not load. Check your connection and retry.','تعذّر تحميل Stripe. تأكد من الاتصال وحاول مجددًا.'));
     const response=await fetch('/payments/'+id+'/embedded-session',{method:'POST',credentials:'same-origin',cache:'no-store',headers:{Accept:'application/json'},body:new URLSearchParams({__RequestVerificationToken:document.querySelector('#stripeToken input').value})});
     if(response.redirected)throw Error(text('Sign in again to continue your payment.','سجل دخولك مجددًا لإكمال الدفع.'));
     const data=await response.json();
     if(!response.ok)throw Error(data.message||text('Checkout is unavailable. Review your payment status.','الدفع غير متاح. راجع حالة الدفعة.'));
     if(disposed)return;
     const stripe=Stripe(data.publishableKey,{locale:ar()?'ar':'en'});
     if(data.uiMode==='elements'){
       sdk=stripe.initCheckoutElementsSdk({clientSecret:data.clientSecret,elementsOptions:{appearance:appearance()}});
       const result=await sdk.loadActions();
       if(disposed)return;
       if(result.type==='error')throw Error(result.error.message);
       checkout=sdk.createPaymentElement({layout:'tabs',wallets:{applePay:'never',googlePay:'never'}});
       document.getElementById('payContact').hidden=pay.hidden=false;
       email.required=true;
       checkout.on('ready',()=>{notice.textContent='';pay.disabled=false;});
       checkout.on('change',e=>root.classList.toggle('card-ready',e.complete));
       checkout.on('loaderror',()=>{notice.textContent=text('Card fields could not load.','تعذّر تحميل الحقول.');retry.hidden=false;});
       form.onsubmit=async event=>{
         event.preventDefault();
         if(pay.disabled)return;
         pay.disabled=true;form.setAttribute('aria-busy','true');
         notice.textContent=text('Processing payment…','جارٍ معالجة الدفعة…');
         try{
           const confirmation=await result.actions.confirm({email:email.value.trim(),redirect:'if_required'});
           if(confirmation.type!=='error'){location.assign('/payments/'+id+'?return=stripe');return;}
           notice.textContent=confirmation.error.message;
           pay.disabled=false;form.removeAttribute('aria-busy');
         }catch{
           location.assign('/payments/'+id+'?return=stripe');
         }
       };
       checkout.mount('#stripeCheckout');
       return;
     }
     // Sessions started before the Elements migration keep their original Stripe UI.
     checkout=await stripe.createEmbeddedCheckoutPage({clientSecret:data.clientSecret,onComplete:()=>{
       // Completion starts server verification. It never marks the seat or payment paid.
       location.assign('/payments/'+id+'?return=stripe');
     }});
     if(disposed){checkout.destroy();return;}
     checkout.mount('#stripeCheckout');notice.textContent='';
   }catch(e){notice.textContent=e.message;retry.hidden=false;}
   finally{busy=false;}
 }
 retry.onclick=()=>{checkout?.destroy();checkout=sdk=null;start();};
 new MutationObserver(translate).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
 addEventListener('pagehide',e=>{if(!e.persisted){disposed=true;checkout?.destroy();}});
 translate();start();
})();
