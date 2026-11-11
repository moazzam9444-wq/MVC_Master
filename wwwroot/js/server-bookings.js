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
 function dialog(html){document.getElementById('sqlBookingDialog')?.remove();const node=document.createElement('dialog');node.id='sqlBookingDialog';node.innerHTML=html;document.body.append(node);node.querySelector('[data-booking-close]').onclick=()=>node.close();node.showModal();return node;}
 document.addEventListener('submit',event=>{if(event.target.id!=='sqlBookingFilters')return;event.preventDefault();render({...Object.fromEntries(new FormData(event.target)),Page:1});});
 document.addEventListener('click',async event=>{const b=event.target.closest('button');if(!b)return;
  if(b.dataset.bookingPage)render({Page:b.dataset.bookingPage});
  if(b.dataset.bookingView){try{const value=await request('/bookings/'+b.dataset.bookingView);dialog(`<header class="dialog-header"><h2>Reservation #${value.id}</h2><button data-booking-close aria-label="Close">×</button></header><h3>${esc(value.fieldName)}</h3><p>${esc(value.area)}, ${esc(value.city)}</p><p>${esc(local(value.startsAt))}–${esc(localTime(value.endsAt))} · ${esc(value.durationMinutes)} minutes · Amman</p><p>${Number(value.price).toFixed(2)} JOD · ${esc(value.status)}</p><p>${esc(value.paymentStatus)}${value.financialReview?" · Manual financial review required":""}</p>${value.cancelledAt?'<p>Cancelled '+esc(local(value.cancelledAt))+'</p>':''}`);}catch(error){KicksAuth.notify(error.message);}}
  if(b.dataset.bookingAction){const action=b.dataset.bookingAction;const node=dialog(`<header class="dialog-header"><h2>${action==='cancel'?'Cancel reservation?':'Complete reservation?'}</h2><button data-booking-close aria-label="Close">×</button></header><p>${action==='cancel'?'This releases the time slot and retains the booking history. Paid cancellations require manual financial review; no automatic refund.':'Confirm that this session has ended. The server checks its end time.'}</p><p role="alert" class="editor-error"></p><button class="dash-btn" id="sqlBookingConfirm">Confirm ${action}</button>`);node.querySelector('#sqlBookingConfirm').onclick=async()=>{const confirm=node.querySelector('#sqlBookingConfirm');confirm.disabled=true;const body=new FormData();body.set('__RequestVerificationToken',token());body.set('Version',b.dataset.version);try{await request(`/bookings/${b.dataset.id}/${action}`,{method:'POST',body});node.close();refreshSummary();render();}catch(error){node.querySelector('[role=alert]').textContent=error.message;}finally{confirm.disabled=false;}};}
 });
 function mount(field){
  const get=id=>document.getElementById(id),form=get('bookingForm'),date=get('bookingDate'),duration=get('bookingDuration'),button=get('bookButton'),slots=get('timeSlots'),notice=get('slotStatus');let selected=null,quote=null,busy=false,generation=0,availablePrice=null;
  const today=()=>{const parts=Object.fromEntries(new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Amman',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date()).map(p=>[p.type,p.value]));return `${parts.year}-${parts.month}-${parts.day}`;};
  const player=()=>KicksAuth.current()?.role==='player';
  date.disabled=false;date.min=today();date.value=today();button.textContent=KicksAuth.current()?'Reserve this session':'Log in to reserve';
  document.querySelector('.kx-payment-caption').textContent='Priced sessions: 30-minute hold, then Stripe TEST checkout. Free sessions confirm immediately.';
  async function refresh(message=''){
   const version=++generation;selected=null;quote=null;availablePrice=null;if(get('paymentDialog').open)get('paymentDialog').close();button.disabled=!!KicksAuth.current();get('selectedTime').textContent='—';get('selectedDuration').textContent=Number(duration.value)/60+(duration.value==='60'?' hour':' hours');get('bookingTotal').textContent='—';notice.textContent='Checking live availability…';slots.replaceChildren();
   if(!date.value||!date.validity.valid){notice.textContent='Choose today or a future date.';return;}
   try{const result=await request(`/api/fields/${field.id}/availability?date=${encodeURIComponent(date.value)}&durationMinutes=${encodeURIComponent(duration.value)}`);if(version!==generation)return;availablePrice=result.price;
    for(const slot of result.slots){const label=document.createElement('label'),input=document.createElement('input'),text=document.createElement('span');input.type='radio';input.name='slot';input.value=slot.hour;input.disabled=!slot.available;text.textContent=slot.time;input.setAttribute('aria-label',slot.time+(slot.available?'':', unavailable'));label.append(input,text);slots.append(label);}
    notice.textContent=message||(KicksAuth.current()&&!player()?'Use a player account to reserve.':`${result.slots.filter(s=>s.available).length} available starts · ${result.durationMinutes/60}-hour sessions · 13:00–23:00 Amman.`);
   }catch(error){notice.textContent=error.message;}
  }
  slots.onchange=event=>{selected=Number(event.target.value);get('selectedTime').textContent=`${selected}:00–${selected+Number(duration.value)/60}:00`;get('bookingTotal').textContent=Number(availablePrice).toFixed(2)+' JOD';button.disabled=!!KicksAuth.current()&&!player();};
  date.onchange=()=>refresh();date.oninput=()=>refresh();duration.onchange=()=>refresh();
  form.onsubmit=async event=>{event.preventDefault();if(!KicksAuth.current()){location.assign(KicksAuth.loginUrl());return;}if(!player()||selected===null||busy)return;busy=true;button.disabled=true;
   const version=generation;
   try{const received=await request('/bookings/quote?'+new URLSearchParams({FieldId:field.id,Date:date.value,Hour:selected,DurationMinutes:duration.value}));if(version!==generation)return;quote=received;get('bookingCardDuration').textContent=(quote.durationMinutes===60?'1 HOUR':'2 HOURS')+' · AMMAN';get('paymentAmount').textContent=Number(quote.price).toFixed(2)+' JOD';get('paymentDialogTitle').textContent='Confirm reservation';get('completeDemoPayment').textContent=quote.price>0?'Hold & review payment':'Confirm free reservation';get('bookingTotal').textContent=Number(quote.price).toFixed(2)+' JOD';get('bookingQuoteSummary').textContent=`${quote.fieldName} · ${local(quote.startsAt)}–${localTime(quote.endsAt)} · ${quote.durationMinutes} minutes · ${quote.price>0?"30-minute hold, then review USD sandbox payment":"Free reservation"}.`;KicksDialogs.open(get('paymentDialog'));}
   catch(error){await refresh(error.message);}finally{busy=false;button.disabled=selected===null;}
  };
  get('completeDemoPayment').onclick=async()=>{if(busy||!quote)return;busy=true;const confirm=get('completeDemoPayment');confirm.disabled=true;const body=new FormData();body.set('QuoteToken',quote.quoteToken);body.set('__RequestVerificationToken',token());
   try{const result=await request('/bookings',{method:'POST',body});if(result.paymentUrl){location.assign(result.paymentUrl);return;}get('paymentDialog').close();get('bookingDialogTitle').textContent='Reservation '+result.booking.status.toLowerCase();get('bookingPreview').textContent=`Reservation #${result.booking.id} · ${field.name} · ${local(result.booking.startsAt)}–${localTime(result.booking.endsAt)} · ${result.booking.durationMinutes} minutes · ${Number(result.booking.price).toFixed(2)} JOD. ${result.booking.status}; ${result.booking.paymentStatus}${result.booking.financialReview?" · Manual financial review required":""}.`;KicksDialogs.open(get('bookingDialog'));await refresh();}
   catch(error){get('paymentDialog').close();await refresh(error.message);}finally{busy=false;confirm.disabled=false;}
  };
  refresh();
 }
 window.KicksBookings={mount,render,summary,refreshSummary};
 if(['owner','player'].includes(KicksAuth.current()?.role))refreshSummary();
})();
