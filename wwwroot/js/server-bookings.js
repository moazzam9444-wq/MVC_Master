/* SQL booking transport and UI. No prototype booking/payment storage is used. */
(() => {
 const esc=value=>KicksStore.escape(String(value??''));
 const token=()=>JSON.parse(document.getElementById('kicks-auth-state').textContent).token;
 async function request(url,options={}){
  const response=await fetch(url,{cache:'no-store',credentials:'same-origin',...options});
  if(response.redirected)throw Error('Please sign in with the appropriate account.');
  const json=(response.headers.get('content-type')||'').includes('json');const data=json?await response.json():await response.text();
  if(!response.ok)throw Error(data.message||'The request could not be completed. Refresh and retry.');return data;
 }
 const local=value=>new Date(value).toLocaleString('en-GB',{timeZone:'Asia/Amman',dateStyle:'medium',timeStyle:'short'});
 const localTime=value=>new Date(value).toLocaleTimeString('en-GB',{timeZone:'Asia/Amman',hour:'2-digit',minute:'2-digit'});
 const summary={items:[],total:0};let filter={Page:1,Period:'all',Search:''};
 async function refreshSummary(){try{Object.assign(summary,await request('/bookings/data'));window.dispatchEvent(new Event('kicks-data-change'));}catch{}}
 async function render(changes={}){
  Object.assign(filter,changes);const target=document.getElementById('dashboardView'),restore=window.KicksPanelFocus?.capture(target);target.innerHTML='<section class="dash-panel"><p>Loading reservations…</p></section>';
  try{const html=await request('/bookings?'+new URLSearchParams(filter));if(location.hash==='#bookings'){target.innerHTML=html;window.KicksPanelFocus?.complete(restore);}}catch(error){if(location.hash==='#bookings'){target.textContent=error.message;window.KicksPanelFocus?.complete(restore);}}
 }
 function dialog(html){document.getElementById('sqlBookingDialog')?.remove();const node=document.createElement('dialog');node.id='sqlBookingDialog';node.innerHTML=html;document.body.append(node);node.querySelectorAll('[data-booking-close]').forEach(close=>close.onclick=()=>node.close());node.setAttribute('aria-labelledby','bookingPrompt');node.querySelector('h2').id='bookingPrompt';node.showModal();return node;}
 document.addEventListener('submit',event=>{if(event.target.id!=='sqlBookingFilters')return;event.preventDefault();render({...Object.fromEntries(new FormData(event.target)),Page:1});});
 document.addEventListener('click',async event=>{const b=event.target.closest('button');if(!b)return;
  if(b.dataset.bookingPage)render({Page:b.dataset.bookingPage});
  if(b.dataset.bookingView){try{const value=await request('/bookings/'+b.dataset.bookingView);dialog(`<header class="dialog-header"><h2>Reservation #${value.id}</h2><button data-booking-close aria-label="Close">×</button></header><h3>${esc(value.fieldName)}</h3><p>${esc(value.area)}, ${esc(value.city)}</p><p>${esc(local(value.startsAt))}–${esc(localTime(value.endsAt))} · ${esc(value.durationMinutes)} minutes · Amman</p><p>${Number(value.price).toFixed(2)} JOD · ${esc(value.status)}</p><p>${esc(value.paymentStatus)}${value.financialReview?" · Manual financial review required":""}</p>${value.cancelledAt?'<p>Cancelled '+esc(local(value.cancelledAt))+'</p>':''}`);}catch(error){KicksAuth.notify(error.message);}}
  if(b.dataset.bookingAction){
    const {bookingAction:action,version,id,amount,venue,status,noRefund}=b.dataset;
    const tr=(en,ar)=>document.documentElement.lang.startsWith('ar')?ar:en;
    const cancel=action==='cancel',retain=cancel&&noRefund==='yes';
    const parts=(venue||'').split(' | ');
    const fieldName=parts.length===2?tr(parts[1],parts[0]):venue;
    const title=cancel?tr('Cancel reservation?','إلغاء الحجز؟'):tr('Complete reservation?','تأكيد انتهاء الحجز؟');
    const message=retain
      ?tr('Your payment of '+amount+' JOD will not be refunded. Another player can book this time slot.','لن تسترد المبلغ المدفوع وقدره '+amount+' دينار. سيصبح الموعد متاحًا للاعب آخر.')
      :!cancel?tr('Confirm that the session has ended.','تأكد أن وقت الحجز انتهى.')
      :status==='Confirmed'?tr('The slot will reopen and paid reservations go to the admin for review.','سيُتاح الموعد من جديد ويُحال الحجز المدفوع للإدارة للمراجعة.')
      :tr('The time slot will become available again.','سيصبح الموعد متاحًا من جديد.');
    const accept=retain?tr('Cancel without refund','إلغاء بدون استرداد'):cancel?tr('Confirm cancellation','تأكيد الإلغاء'):tr('Confirm','تأكيد');
    const keep=cancel?tr('Keep reservation','الاحتفاظ بالحجز'):tr('Go back','رجوع');
    const node=dialog(`<header class="dialog-header"><h2>${title}</h2><button data-booking-close aria-label="${tr('Close','إغلاق')}">×</button></header>
      <strong dir="auto">${esc(fieldName||'')} · #${esc(id)}</strong>
      <p class="booking-warning" id="bookingWarning">${esc(message)}</p>
      <p role="alert" class="editor-error"></p>
      <div class="modal-actions"><button class="dash-btn secondary" autofocus data-booking-close>${keep}</button>
      <button class="dash-btn" id="sqlBookingConfirm" aria-describedby="bookingWarning">${accept}</button></div>`);
    node.dataset.destructive=String(cancel);
    const confirm=node.querySelector('#sqlBookingConfirm');
    confirm.onclick=async()=>{
      confirm.disabled=true;
      const body=new FormData();
      body.set('__RequestVerificationToken',token());body.set('Version',version);
      if(retain)body.set('AcceptNoRefund','true');
      try{await request('/bookings/'+id+'/'+action,{method:'POST',body});node.close();refreshSummary();render();}
      catch(error){node.querySelector('[role=alert]').textContent=error.message;}
      finally{confirm.disabled=false;}
    };
  }
 });
 function mount(field){
  const get=id=>document.getElementById(id),form=get('bookingForm'),date=get('bookingDate'),duration=get('bookingDuration'),slots=get('timeSlots'),notice=get('slotStatus'),paymentHost=get('bookingPaymentSelection');let selected=null,quote=null,generation=0,availablePrice=null,paymentView=null;
  const today=()=>{const parts=Object.fromEntries(new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Amman',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date()).map(p=>[p.type,p.value]));return parts.year+'-'+parts.month+'-'+parts.day;};
  const player=()=>KicksAuth.current()?.role==='player';
  date.disabled=false;date.min=today();date.max=(()=>{const d=new Date(today()+'T00:00:00Z');d.setUTCDate(d.getUTCDate()+60);return d.toISOString().slice(0,10);})();date.value=today();
  function renderPayment(){
   if(availablePrice===null){paymentHost.replaceChildren();return;}
   const key='booking:'+field.id+':'+date.value+':'+duration.value+':'+selected;
   paymentView=KicksPayments.inline(paymentHost,{key,amount:availablePrice,showSummary:false,confirmLabel:'Confirm free reservation',enabled:()=>selected!==null&&(!KicksAuth.current()||player()),onBusy:value=>{date.disabled=value;duration.disabled=value;slots.closest('fieldset').disabled=value;},prepare:async()=>{
    if(!KicksAuth.current()){location.assign(KicksAuth.loginUrl());throw Error('Sign in to continue.');}
    if(!form.reportValidity()||selected===null)throw Error('Choose an available session.');
    const version=generation;quote=await request('/bookings/quote?'+new URLSearchParams({FieldId:field.id,Date:date.value,Hour:selected,DurationMinutes:duration.value}));if(version!==generation)throw Error('The session changed. Review your selection.');
    availablePrice=quote.price;get('bookingTotal').textContent=Number(quote.price).toFixed(2)+' JOD';return {amount:quote.price};
   },create:()=>{const body=new FormData();body.set('QuoteToken',quote.quoteToken);body.set('__RequestVerificationToken',token());return request('/bookings',{method:'POST',body});}},async result=>{
    get('bookingDialogTitle').textContent='Reservation '+result.booking.status.toLowerCase();get('bookingPreview').textContent='Reservation #'+result.booking.id+' · '+field.name+' · '+local(result.booking.startsAt)+' · '+result.booking.durationMinutes+' minutes · '+Number(result.booking.price).toFixed(2)+' JOD. '+result.booking.status+'.';KicksDialogs.open(get('bookingDialog'));await refresh();
   });
  }
  async function refresh(message=''){
   const version=++generation;selected=null;quote=null;availablePrice=null;paymentView=null;paymentHost.replaceChildren();get('selectedTime').textContent='—';get('selectedDuration').textContent=Number(duration.value)/60+(duration.value==='60'?' hour':' hours');get('bookingTotal').textContent='—';notice.textContent='Checking live availability…';slots.replaceChildren();
   if(!date.value||!date.validity.valid){notice.textContent='Choose today or a future date.';return;}
   try{const result=await request('/api/fields/'+field.id+'/availability?date='+encodeURIComponent(date.value)+'&durationMinutes='+encodeURIComponent(duration.value));if(version!==generation)return;availablePrice=result.price;
    for(const slot of result.slots){const label=document.createElement('label'),input=document.createElement('input'),text=document.createElement('span');input.type='radio';input.name='slot';input.value=slot.hour;input.disabled=!slot.available;text.textContent=slot.time;input.setAttribute('aria-label',slot.time+(slot.available?'':', unavailable'));label.append(input,text);slots.append(label);}
    notice.textContent=message||(KicksAuth.current()&&!player()?'Use a player account to reserve.':result.slots.filter(s=>s.available).length+' available starts · '+result.durationMinutes/60+'-hour sessions · 13:00–23:00 Amman.');renderPayment();
   }catch(error){notice.textContent=error.message;}
  }
  slots.onchange=event=>{selected=Number(event.target.value);quote=null;get('selectedTime').textContent=selected+':00–'+(selected+Number(duration.value)/60)+':00';get('bookingTotal').textContent=Number(availablePrice).toFixed(2)+' JOD';renderPayment();};
  date.onchange=()=>refresh();date.oninput=()=>refresh();duration.onchange=()=>refresh();
  form.onsubmit=event=>{event.preventDefault();paymentView?.submit();};refresh();
 }
 window.KicksBookings={mount,render,summary,refreshSummary};
 if(['owner','player'].includes(KicksAuth.current()?.role))refreshSummary();
})();
