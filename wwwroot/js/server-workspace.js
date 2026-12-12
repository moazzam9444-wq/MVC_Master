/* SQL dashboard ledgers, account pagination, site presentation and direct messages. */
(()=>{'use strict';
 const esc=v=>KicksStore.escape(String(v??''));
 const token=()=>JSON.parse(document.getElementById('kicks-auth-state').textContent).token;
 async function request(url,body){
  if(body)body.set('__RequestVerificationToken',token());
  const r=await fetch(url,{credentials:'same-origin',cache:'no-store',...(body?{method:'POST',body}:{})});
  if(r.redirected)throw Error('Your session has ended. Sign in again to continue.');
  if(!r.ok)throw Error(r.status===429?'Too many requests. Please wait a minute.':'The request could not be completed. Refresh and retry.');
  return (r.headers.get('content-type')||'').includes('json')?r.json():r.text();
 }
 let ledgerSearch='',accountsSearch='',accountStatus='all',panelVersion=0;
 async function panel(url,hash){
  const host=document.getElementById('dashboardView'),version=++panelVersion,restore=window.KicksPanelFocus?.capture(host);
  host.innerHTML='<section class="p8-loading" role="status">Loading records…</section>';
  try{const html=await request(url);if(location.hash.split('?')[0]===hash&&version===panelVersion){host.innerHTML=html;window.KicksPanelFocus?.complete(restore);}}
  catch(e){if(location.hash.split('?')[0]!==hash||version!==panelVersion)return;host.innerHTML='<section class="p8-error" role="alert"><p></p><button class="dash-btn secondary">Retry</button></section>';host.querySelector('p').textContent=e.message;host.querySelector('button').onclick=()=>panel(url,hash);window.KicksPanelFocus?.complete(restore);}
 }
 const ledger=(kind,page=1)=>panel('/dashboard/records/'+kind+'?'+new URLSearchParams({page,search:ledgerSearch}),'#'+kind);
 const accounts=(page=1,status=accountStatus)=>{accountStatus=['all','Pending','Active','Inactive','Rejected'].includes(status)?status:'all';return panel('/Pages/Auth/accounts?'+new URLSearchParams({page,search:accountsSearch,status:accountStatus}),'#users');};
 const settings=()=>panel('/dashboard/settings','#settings');
 document.addEventListener('submit',async event=>{
  const form=event.target;
  if(form.matches('[data-workspace-filter]')){event.preventDefault();ledgerSearch=new FormData(form).get('Search')||'';ledger(document.getElementById('sqlWorkspaceRecords').dataset.kind);}
  if(form.id==='sqlAccountFilters'){event.preventDefault();const data=new FormData(form);accountsSearch=data.get('Search')||'';accountStatus=data.get('Status')||'all';accounts();}
  if(form.id==='commissionSettingsForm'){
   event.preventDefault();const button=form.querySelector('button');if(button.disabled)return;button.disabled=true;const notice=form.querySelector('[role=status]');notice.textContent='Saving…';
   try{const result=await request('/dashboard/settings/commission',new FormData(form));form.elements.PreviousRate.value=result.commissionRate;notice.textContent=result.message;}catch(e){notice.textContent=e.message;}finally{button.disabled=false;}
  }
  if(form.id==='sitePresentationForm'){
   event.preventDefault();const button=form.querySelector('button');if(button.disabled)return;button.disabled=true;const notice=form.querySelector('[role=status]');notice.textContent='Saving…';
   try{notice.textContent=(await request('/dashboard/settings',new FormData(form))).message;}catch(e){notice.textContent=e.message;}finally{button.disabled=false;}
  }
 });
 document.addEventListener('click',event=>{const b=event.target.closest('button');if(!b)return;if(b.dataset.workspacePage)ledger(document.getElementById('sqlWorkspaceRecords').dataset.kind,Number(b.dataset.workspacePage));if(b.dataset.accountPage)accounts(Number(b.dataset.accountPage));});

 let selected=null,contactPage=1,contactSearch='',messageBusy=false,renderVersion=0;
 const drafts=new Map();
 const messageIcon=path=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+path+'</svg>';
 const messageIcons={chat:messageIcon('<path d="M21 11.5a8.5 8.5 0 0 1-8.5 8.5H4l-2 2V11.5A8.5 8.5 0 0 1 10.5 3h2a8.5 8.5 0 0 1 8.5 8.5Z"/><path d="M7 9h9M7 13h6"/>'),search:messageIcon('<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>'),refresh:messageIcon('<path d="M20 7v5h-5M4 17v-5h5"/><path d="M6.1 7a7 7 0 0 1 11.5-1L20 9M4 15l2.4 3A7 7 0 0 0 18 17"/>'),send:messageIcon('<path d="m22 2-7 20-4-9L2 9Z"/><path d="m22 2-11 11"/>'),back:messageIcon('<path d="m14 6-6 6 6 6"/>')};
 const messageInitials=name=>esc(String(name||'').trim().split(/\s+/).slice(0,2).map(part=>Array.from(part)[0]).join(''));
 function contactPages(page,total){return KicksPager.html({page,total,size:20,attribute:'data-contact-page',label:'contacts'});}
 function messageRows(items){
  const actor=KicksAuth.current().id;
  return items.map(m=>'<article class="msg-bubble '+(m.senderId===actor?'outgoing':'incoming')+'"><p dir="auto">'+esc(m.body)+'</p><footer><time datetime="'+esc(m.createdAt)+'">'+esc(new Date(m.createdAt).toLocaleString('en-GB',{timeZone:'Asia/Amman',dateStyle:'medium',timeStyle:'short'}))+'</time>'+(m.senderId===actor?'<span class="msg-delivery">'+(m.readAt?'Read':'Sent')+'</span>':'')+'</footer></article>').join('');
 }
 async function messages(){
  const host=document.getElementById('messagesPanel');if(!host)return;const version=++renderVersion,restore=window.KicksPanelFocus?.capture(host);
  host.innerHTML='<div class="p8-loading" role="status">Loading conversations…</div>';
  try{
   const contacts=await request('/api/messages/contacts?'+new URLSearchParams({page:contactPage,search:contactSearch}));
   if(version!==renderVersion||!host.isConnected)return;
   const person=contacts.items.find(p=>p.id===selected);if(!person)selected=null;
   const thread=person?await request('/api/messages/'+person.id):{items:[]};
   if(version!==renderVersion||!host.isConnected)return;
   host.dataset.threadOpen=String(!!person);
   host.innerHTML=`<header class="msg-panel-heading"><div><h2>Direct messages</h2><p>Keep your football plans in one conversation.</p></div><button type="button" class="msg-refresh" id="refreshMessages" aria-label="Refresh messages">${messageIcons.refresh}<span>Refresh</span></button></header>
    <div class="msg-layout"><aside class="msg-contacts" aria-label="Message contacts"><div class="msg-contacts-heading"><h3>Contacts</h3><span>${contacts.total}</span></div>
    <form id="messageContactSearch"><label for="messageSearch">Find a contact</label><div class="msg-search">${messageIcons.search}<input id="messageSearch" type="search" maxlength="100" placeholder="Search by name…" value="${esc(contactSearch)}"><button type="submit" aria-label="Search contacts">${messageIcons.send}</button></div></form>
    <div class="msg-contact-list">${contacts.items.map(p=>`<button class="msg-contact" type="button" data-message-person="${p.id}" aria-pressed="${p.id===selected}"><span class="msg-avatar" aria-hidden="true">${messageInitials(p.name)}</span><span class="msg-contact-name" dir="auto">${esc(p.name)}</span><span class="msg-contact-arrow" aria-hidden="true">${messageIcons.back}</span></button>`).join('')||'<div class="msg-no-contacts"><p>'+(contactSearch?'No contacts match your search.':'Your booking contacts, team captains and KICKS support will appear here.')+'</p>'+(contactSearch?'<button type="button" id="clearMessageSearch">Clear search</button>':'')+'</div>'}</div>
    <nav class="msg-pages data-pagination" aria-label="Contact pages" data-kx-pager data-page="${contacts.page}" data-total="${contacts.total}" data-size="20" data-page-attribute="data-contact-page" data-record-label="contacts">${contactPages(contacts.page,contacts.total)}</nav></aside>
    <section class="msg-thread" aria-label="Conversation">${person?`<header class="msg-thread-heading"><button class="msg-back" type="button" id="messageBack" aria-label="Back to contacts">${messageIcons.back}</button><span class="msg-avatar" aria-hidden="true">${messageInitials(person.name)}</span><div><h3 dir="auto">${esc(person.name)}</h3><p>Direct conversation</p></div></header><div class="msg-history" tabindex="0" role="log" aria-label="Message history">${thread.hasOlder?'<button class="msg-earlier" type="button" id="olderMessages">Load earlier messages</button>':''}<div id="messageRows">${messageRows(thread.items)||'<div class="msg-thread-empty">'+messageIcons.chat+'<h4>Start the conversation</h4><p>Say hello or share your match plans below.</p></div>'}</div></div>
    <form id="sqlMessageForm"><label for="messageText">Your message</label><textarea id="messageText" dir="auto" maxlength="2000" rows="3" required placeholder="Write a message…">${esc(drafts.get(selected)||'')}</textarea><div class="msg-compose-footer"><span id="messageCharCount">${(drafts.get(selected)||'').length} / 2,000</span><button class="msg-send" type="submit"><span>Send message</span>${messageIcons.send}</button></div><p id="messageError" role="status" aria-live="polite"></p></form>`:'<div class="msg-welcome"><span class="msg-welcome-icon">'+messageIcons.chat+'</span><h3>Your next conversation starts here.</h3><p>Choose a contact to discuss a booking, arrange a match or keep in touch with your football community.</p><span class="msg-welcome-hint">Your conversations are only visible to you and the recipient.</span></div>'}</section></div>
    <footer class="msg-panel-footer"><span id="messagesUpdated" role="status">Updated ${esc(new Date().toLocaleTimeString('en-GB',{timeZone:'Asia/Amman',hour:'2-digit',minute:'2-digit'}))} · Amman</span><span>Refresh to check for new messages</span></footer>`;
   for(const b of host.querySelectorAll('[data-message-person]'))b.onclick=()=>{selected=Number(b.dataset.messagePerson);messages();};
   host.querySelector('.msg-pages').onclick=event=>{const b=event.target.closest('[data-contact-page]');if(b&&!b.disabled){contactPage=Number(b.dataset.contactPage);messages();}};
   host.querySelector('#messageContactSearch').onsubmit=e=>{e.preventDefault();contactSearch=host.querySelector('#messageSearch').value.trim();contactPage=1;messages();};
   host.querySelector('#refreshMessages').onclick=()=>messages();
   const clear=host.querySelector('#clearMessageSearch');if(clear)clear.onclick=()=>{contactSearch='';contactPage=1;messages();};
   const back=host.querySelector('#messageBack');if(back)back.onclick=()=>{selected=null;messages();};
   window.KicksPanelFocus?.complete(restore);
   if(!person)return;
   let before=thread.items[0]?.id;
   const older=host.querySelector('#olderMessages');
   if(older)older.onclick=async()=>{older.disabled=true;try{const data=await request('/api/messages/'+person.id+'?before='+before);host.querySelector('#messageRows').insertAdjacentHTML('afterbegin',messageRows(data.items));before=data.items[0]?.id??before;older.hidden=!data.hasOlder;}catch(e){host.querySelector('#messageError').textContent=e.message;}finally{older.disabled=false;}};
   request('/messages/'+person.id+'/read',new FormData()).catch(()=>{});
   const form=host.querySelector('#sqlMessageForm'),input=host.querySelector('#messageText');
   function updateDraft(){drafts.set(person.id,input.value);host.querySelector('#messageCharCount').textContent=input.value.length+' / 2,000';form.querySelector('[type=submit]').disabled=messageBusy||!input.value.trim();}
   input.oninput=updateDraft;updateDraft();
   form.onsubmit=async e=>{
    e.preventDefault();if(messageBusy||!form.reportValidity())return;messageBusy=true;const b=form.querySelector('button');b.disabled=true;
    const body=new FormData();body.set('RecipientId',person.id);body.set('Body',input.value);
    try{await request('/messages',body);drafts.delete(person.id);await messages();host.querySelector('#messageText')?.focus();}
    catch(error){host.querySelector('#messageError').textContent=error.message;}finally{messageBusy=false;if(b.isConnected)b.disabled=false;}
   };
   const history=host.querySelector('.msg-history');history.scrollTop=history.scrollHeight;
  }catch(e){if(version!==renderVersion||!host.isConnected)return;host.innerHTML='<div class="p8-error" role="alert"><p></p><button class="dash-btn secondary">Retry conversations</button></div>';host.querySelector('p').textContent=e.message;host.querySelector('button').onclick=messages;window.KicksPanelFocus?.complete(restore);}
 }
 window.KicksWorkspace={ledger,accounts,settings,messages};
})();
