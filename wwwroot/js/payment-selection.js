/* Shared selection only. SQL and the existing providers validate prices, holds and fulfilment. */
(()=>{'use strict';
 const states=new Map();let dialog,active=false,sequence=0;
 const ar=()=>document.documentElement.lang.startsWith('ar');
 const text=(en,arabic)=>ar()?arabic:en;
 const token=()=>JSON.parse(document.getElementById('kicks-auth-state').textContent).token;
 const money=n=>Number(n).toFixed(2)+' JOD';
 function reference(url){const m=/^\/payments\/(?:(booking|tournament)\/(\d+)|([a-f\d-]{36}))$/i.exec(url||'');if(!m)throw Error('Invalid payment reference.');return m[3]?{PaymentId:m[3]}:{[m[1]==='booking'?'BookingId':'TournamentId']:m[2]};}
 async function request(url,data){const r=await fetch(url,{credentials:'same-origin',cache:'no-store',...(data?{method:'POST',body:new URLSearchParams({...data,__RequestVerificationToken:token()})}:{})});if(r.redirected)throw Error(text('Please sign in again to continue.','سجّل دخولك مجددًا للمتابعة.'));const json=await r.json();if(!r.ok)throw Error(json.message||text('Unable to continue. Please retry.','تعذّرت المتابعة، حاول مجددًا.'));return json;}
 const describe=url=>request('/api/payments/selection?'+new URLSearchParams(reference(url)));
 function markup(text){return `<div class="kp-summary"><p class="kp-description" dir="auto"></p><div><span>${text('Total','المجموع')}</span><strong class="kp-total" dir="ltr"></strong></div></div><fieldset class="kp-methods"><legend>${text('Payment method','طريقة الدفع')}</legend><div class="kp-options">${[['stripe','Stripe','Credit / Debit Card','بطاقة ائتمان / خصم','Test mode','وضع تجريبي'],['cliq','CliQ','Instant Bank Transfer','تحويل بنكي فوري','Local simulation','محاكاة محلية'],['jopacc','JoPACC','CliQ via JoPACC','كليك عبر JoPACC','Sandbox','بيئة تجريبية']].map(([value,name,en,arabic,badge,arBadge])=>`<label class="kp-method"><input type="radio" name="kp-method-${++sequence}" value="${value}"><span class="kp-method-body"><span class="kp-method-top"><span class="kp-logo"><img src="/assets/payments/${value}.svg" alt="${name}" width="76" height="34"></span><span class="kp-indicator" aria-hidden="true"></span></span><strong>${text(en,arabic)}</strong><small>${text(badge,arBadge)}</small></span></label>`).join('')}</div></fieldset><p class="kp-demo"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M12 3 4 6v6c0 4 8 9 8 9s8-5 8-9V6Z"/><path d="m8 12 3 3 5-6"/></svg>${text('Demo payment · No real money will be charged.','دفع تجريبي · لن يتم خصم أي أموال حقيقية.')}</p><p class="kp-conversion"></p><p class="kp-error" role="alert"></p><button type="button" class="kp-primary"></button><a class="kp-recovery" hidden>${text('Review this payment','مراجعة هذه الدفعة')}</a>`;}
 function mount(host,options,state,onDone){
  host.classList.add('kp-selection');host.dir=ar()?'rtl':'ltr';// The public translator keeps the original English nodes for live language changes.
  const label=window.KicksPublicI18n&&host.closest('.match-page') ? en=>en : text;
  host.innerHTML=markup(label);
  const renderId=String(++sequence);host.dataset.kpRender=renderId;
  const get=s=>host.querySelector(s),amount=Number(state.meta?.amountJod??options.amount),paid=amount>0;
  if(!Number.isFinite(amount)||amount<0)throw Error('A valid payment total is required.');
  get('.kp-description').textContent=state.meta?.summary||options.summary;get('.kp-total').textContent=money(amount);
  get('.kp-summary').hidden=options.showSummary===false;
  get('.kp-methods').hidden=!paid;get('.kp-demo').hidden=!paid;
  const radios=[...host.querySelectorAll('input[type=radio]')],group='kp-method-'+(++sequence);radios.forEach(r=>r.name=group);
  let remounted=false;let method=state.meta?.selectedMethod||state.method||'stripe',busy=false;
  const cliqEnabled=document.querySelector('meta[name=kicks-cliq-demo]')?.content==='true';
  // JoPACC only shows when the server has it switched on.
  const jopaccEnabled=document.querySelector('meta[name=kicks-jopacc]')?.content==='true';
  if(!jopaccEnabled)radios.filter(r=>r.value==='jopacc').forEach(r=>{r.closest('.kp-method').remove();radios.splice(radios.indexOf(r),1);});
  const available=r=>r.value==='cliq'?(state.meta?.cliqAvailable??cliqEnabled):r.value==='jopacc'?(state.meta?.jopaccAvailable??jopaccEnabled):state.meta?.stripeAvailable!==false;
  radios.forEach(r=>{r.disabled=!available(r);});
  if(radios.find(r=>r.value===method)?.disabled!==false)method=radios.find(r=>!r.disabled)?.value||'stripe';
  function update(){state.method=method;host.dataset.paymentMethod=method;radios.forEach(r=>r.checked=r.value===method);get('.kp-primary').disabled=busy||options.enabled?.()===false;get('.kp-primary').textContent=paid?label('Continue with ','المتابعة عبر ')+({cliq:'CliQ',jopacc:'JoPACC'}[method]||'Stripe'):(options.confirmLabel||text('Confirm free entry','تأكيد المشاركة المجانية'));get('.kp-conversion').textContent=paid&&method==='stripe'&&state.meta?.amountUsdCents?text('Stripe test checkout: ','قيمة الدفع التجريبي عبر Stripe: ')+(state.meta.amountUsdCents/100).toFixed(2)+' USD':'';}
  radios.forEach(r=>r.onchange=()=>{method=r.value;update();});update();
  function lock(value){busy=value;host.setAttribute('aria-busy',String(value));options.onBusy?.(value);get('.kp-primary').disabled=value;radios.forEach(r=>{if(value)r.setAttribute('data-was-disabled',String(r.disabled));r.disabled=value||r.getAttribute('data-was-disabled')==='true';});if(dialog?.contains(host))dialog.querySelector('.kp-close').disabled=value;}
  get('.kp-primary').onclick=async()=>{
   if(busy||options.enabled?.()===false)return;lock(true);get('.kp-error').textContent='';get('.kp-primary').textContent=text('Please wait…','لحظة…');
   try{
    if(!state.result&&options.prepare){const prepared=await options.prepare();if(prepared&&Number(prepared.amount)!==amount){options.amount=Number(prepared.amount);remounted=true;lock(false);mount(host,options,state,onDone);get('.kp-error').textContent=text('The total changed. Review it and continue.','تغيّر المجموع، راجعه ثم تابع.');return;}}
    if(!state.result)state.result=await options.create();
    if(state.result.paymentUrl){
     const meta=await describe(state.result.paymentUrl);state.meta=meta;
     if(!meta.active){location.assign(state.result.paymentUrl);return;}
     if(Number(meta.amountJod)!==amount||meta.selectedMethod&&meta.selectedMethod!==method){remounted=true;lock(false);mount(host,options,state,onDone);host.querySelector('.kp-error').textContent=text('Review the updated total and available payment method, then continue.','راجع المجموع وطريقة الدفع المحدّثين ثم تابع.');return;}
     const next=await request('/payments/continue',{...reference(state.result.paymentUrl),Method:method});
     if(!/^\/payments\/(cliq|jopacc)\/[a-f\d-]{36}$/i.test(next.redirectUrl)&&!/^\/payments\/[a-f\d-]{36}\/card$/i.test(next.redirectUrl)&&!/^https:\/\/checkout\.stripe\.com\//.test(next.redirectUrl))throw Error('Unexpected checkout destination.');
     location.assign(next.redirectUrl);return;
    }
    states.delete(options.key);await onDone?.(state.result);
   }catch(e){
    if(state.result?.paymentUrl){
     // A provider attempt may have persisted even if its network response failed.
     try{state.meta=await describe(state.result.paymentUrl);remounted=true;lock(false);mount(host,options,state,onDone);}catch{}
     const link=get('.kp-recovery');link.href=state.result.paymentUrl;link.hidden=false;
    }
    get('.kp-error').textContent=e.message;
   }
   finally{if(!remounted){if(host.dataset.kpRender===renderId&&get('.kp-primary')){lock(false);update();}else options.onBusy?.(false);}}
  };
  return {closeAllowed:()=>host.getAttribute('aria-busy')!=='true',refresh:update,submit:()=>get('.kp-primary').click()};
 }
 function confirm(options){
  if(active)return Promise.resolve(null);active=true;
  if(!dialog){dialog=document.createElement('dialog');dialog.className='kp-dialog';dialog.setAttribute('aria-labelledby','kp-title');document.body.append(dialog);}
  const state=states.get(options.key)||{};states.set(options.key,state);
  if(options.meta)state.meta=options.meta;if(options.paymentUrl)state.result={paymentUrl:options.paymentUrl};
  dialog.innerHTML=`<button class="kp-close" type="button" aria-label="${text('Close','إغلاق')}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="m6 6 12 12M6 18 18 6"/></svg></button><h2 id="kp-title"></h2><div class="kp-content"></div>`;
  dialog.dir=ar()?'rtl':'ltr';dialog.querySelector('h2').textContent=options.title||text('Complete your booking','أكمل حجزك');
  return new Promise(resolve=>{const view=mount(dialog.querySelector('.kp-content'),options,state,result=>{dialog.close();resolve(result);});dialog.querySelector('.kp-close').onclick=()=>dialog.close();dialog.oncancel=e=>{if(!view.closeAllowed())e.preventDefault();};dialog.onclose=()=>{active=false;resolve(null);};dialog.showModal();});
 }
 async function resume(url){const meta=await describe(url);if(!meta.active){location.assign(url);return;}return confirm({key:url,title:text('Complete payment','أكمل الدفع'),amount:meta.amountJod,summary:meta.summary,meta,paymentUrl:url});}
 function inline(host,options,onDone){const state=states.get(options.key)||{method:host.dataset.paymentMethod||host.querySelector('input:checked')?.value};states.set(options.key,state);if(options.meta)state.meta=options.meta;if(options.paymentUrl)state.result={paymentUrl:options.paymentUrl};host.classList.add('kp-inline');return mount(host,options,state,onDone);}
 async function existing(host,url,options={}){host.textContent=text('Loading payment methods…','جارٍ تحميل طرق الدفع…');try{const meta=await describe(url);if(!host.isConnected)return;if(!meta.active){host.textContent=text('This payment hold has closed. ','انتهت مهلة الدفع. ');const link=document.createElement('a');link.href=url;link.textContent=text('Review status','عرض الحالة');host.append(link);return;}return inline(host,{...options,key:url,amount:meta.amountJod,summary:meta.summary,meta,paymentUrl:url});}catch(e){host.textContent=e.message;const retry=document.createElement('button');retry.type='button';retry.textContent=text('Retry','إعادة المحاولة');retry.onclick=()=>existing(host,url,options);host.append(retry);}}
 window.KicksPayments={confirm,resume,mount,inline,existing};
 const inlineHost=document.querySelector('[data-payment-selection]');if(inlineHost){const meta=JSON.parse(inlineHost.dataset.paymentSelection);mount(inlineHost,{amount:meta.amountJod,summary:meta.summary}, {meta,result:{paymentUrl:'/payments/'+meta.id}});}
})();
