/* SQL-backed owner field management. Other dashboard modules keep their prototype stores. */
(() => {
 const esc=value=>KicksStore.escape(String(value??''));let page=1,amenities=[];
 const token=()=>JSON.parse(document.getElementById('kicks-auth-state').textContent).token;
 async function request(url,options={}){const response=await fetch(url,{credentials:'same-origin',cache:'no-store',...options});if(response.redirected)throw Error('Please sign in again.');const type=response.headers.get('content-type')||'';const data=type.includes('json')?await response.json():await response.text();if(!response.ok)throw Error(data.errors?.join(' ')||data.message||'The request could not be completed. Reload and try again.');return data;}
 async function render(number=1){page=number;const target=document.getElementById('dashboardView'),restore=window.KicksPanelFocus?.capture(target);target.innerHTML='<section class="dash-panel"><p>Loading fields…</p></section>';try{const html=await request('/owner/fields?page='+page);if(location.hash==='#fields'){target.innerHTML=html;window.KicksPanelFocus?.complete(restore);if(new URLSearchParams(location.search).get('addField')==='1'&&KicksAuth.current()?.role==='owner'){const url=new URL(location.href);url.searchParams.delete('addField');history.replaceState(null,'',url);await editor();}}}catch(error){if(location.hash==='#fields'){target.textContent=error.message;window.KicksPanelFocus?.complete(restore);}}}
 function dialog(id,html){document.getElementById(id)?.remove();const element=document.createElement('dialog');element.id=id;element.innerHTML=html;document.body.append(element);element.querySelectorAll('[data-field-close]').forEach(button=>button.onclick=()=>element.close());return element;}
 async function editor(id){
  try{
   const [field,options]=await Promise.all([id?request('/owner/fields/'+id):null,request('/owner/field-amenities')]);amenities=options;
   const input=(name,label,max,type='text',value='',wide=false)=>`<div class="form-field ${wide?'field-input-wide':''}"><label for="field-${name}">${label}</label><input id="field-${name}" name="${name}" type="${type}" maxlength="${max}" value="${esc(value)}" ${type==='number'?'min="0" max="9999999999.99" step="0.01"':'dir="auto"'} required></div>`;
   const html=`
    <header class="dialog-header">
     <div><h2>${id?'Edit field':'Add field'}</h2><p id="sqlFieldIntro">Pitch details, facilities, photos and exact location.</p></div>
     <button type="button" data-field-close aria-label="Close editor">×</button>
    </header>
    <form id="sqlFieldForm" enctype="multipart/form-data" aria-describedby="sqlFieldIntro">
     <input type="hidden" name="__RequestVerificationToken" value="${esc(token())}">
     <input type="hidden" name="Version" value="${esc(field?.version)}">
     <div class="editor-fields">
      <section class="field-editor-section" aria-labelledby="field-information-title">
       <h3 id="field-information-title">Pitch information</h3>
       <div class="form-grid" data-refined="true">
        ${input('Name','Field name',120,'text',field?.name,true)}
        ${input('City','City',100,'text',field?.city)}
        ${input('Area','Area / neighbourhood',120,'text',field?.area)}
        ${input('HourlyPrice','Price per hour (JOD)',15,'number',field?.price??0)}
        <div class="form-field"><label for="field-Format">Match format</label><select id="field-Format" name="Format">${['5v5','6v6','7v7'].map(f=>`<option ${field?.type===f?'selected':''}>${f}</option>`).join('')}</select></div>
        <div class="form-field field-input-wide"><label for="field-Description">Description</label><textarea id="field-Description" name="Description" dir="auto" maxlength="5000" minlength="10" required rows="4">${esc(field?.description)}</textarea></div>
       </div>
      </section>
      <fieldset class="field-amenity-options field-editor-section"><legend>Facilities</legend><div class="field-amenity-grid">${amenities.map(a=>`<label><input type="checkbox" name="AmenityIds" value="${a.id}" ${field?.amenities.some(item=>item.id===a.id)?'checked':''}> <span>${esc(a.name)}</span></label>`).join('')||'<p>No facilities have been configured yet.</p>'}</div></fieldset>
      <section class="field-photo-editor field-editor-section" aria-labelledby="field-photo-title">
       <h3 id="field-photo-title">Field photo</h3>
       <div class="field-photo-layout">
        <div class="field-photo-preview"><div id="sqlFieldPhotoPlaceholder" class="p81-photo-placeholder" ${field?.photo?'hidden':''}>No photo selected</div><img id="sqlFieldPreview" ${field?.photo?'src="'+esc(field.photo)+'"':''} alt="Selected field photo preview" ${field?.photo?'':'hidden'}></div>
        <div class="field-photo-controls"><label for="field-Photo">Upload field photo</label><input type="file" id="field-Photo" name="Photo" accept="image/jpeg,image/png,image/webp"><small>Optional · JPG, PNG or WebP · up to 5 MB. ${id?'Your current image stays until you save changes.':'Choose a photo of your pitch. You can also add one later.'}</small>${field?.images.length?'<label class="field-remove-photo"><input type="checkbox" name="RemovePhoto" value="true"> Remove current photo</label>':''}</div>
       </div>
      </section>
     </div>
     <p id="sqlFieldError" class="editor-error" role="alert"></p>
     <div class="editor-actions"><button class="dash-btn secondary" type="button" data-field-close>Cancel</button><button class="dash-btn" type="submit">Save field</button></div>
    </form>`;
   const element=dialog('sqlFieldDialog',html);const form=element.querySelector('form');let preview;
   element.querySelector('[name=Photo]').onchange=event=>{const file=event.target.files[0];if(preview)URL.revokeObjectURL(preview);if(!file){const image=element.querySelector('#sqlFieldPreview');if(field?.photo)image.src=field.photo;else image.removeAttribute('src');image.hidden=!field?.photo;element.querySelector('#sqlFieldPhotoPlaceholder').hidden=Boolean(field?.photo);}if(file){preview=URL.createObjectURL(file);element.querySelector('#sqlFieldPreview').src=preview;element.querySelector('#sqlFieldPreview').hidden=false;element.querySelector('#sqlFieldPhotoPlaceholder').hidden=true;}};
   element.addEventListener('close',()=>{if(preview)URL.revokeObjectURL(preview);},{once:true});
   form.onsubmit=async event=>{event.preventDefault();const button=form.querySelector('[type=submit]'),idleLabel=button.textContent;button.disabled=true;button.textContent='Saving…';form.setAttribute('aria-busy','true');document.getElementById('sqlFieldError').textContent='';try{const result=await request('/owner/fields'+(id?'/'+id:''),{method:'POST',body:new FormData(form)});element.close();refreshSummary();await render();document.getElementById('sqlFieldsStatus').textContent=result.message;}catch(error){document.getElementById('sqlFieldError').textContent=error.message;}finally{button.disabled=false;button.textContent=idleLabel;form.removeAttribute('aria-busy');}};
   element.showModal();window.KicksLocation?.editor(form,field);
  }catch(error){KicksAuth.notify(error.message);}
 }
 document.addEventListener('click',async event=>{const b=event.target.closest('button');if(!b)return;
  if(b.hasAttribute('data-field-add'))editor();
  if(b.dataset.fieldEdit)editor(Number(b.dataset.fieldEdit));
  if(b.dataset.fieldPage)render(Number(b.dataset.fieldPage));
  if(b.dataset.fieldState){const archived=b.dataset.archived==='true';const element=dialog('sqlFieldArchive',`<h2>${archived?'Restore field?':'Archive field?'}</h2><p>${archived?'This field will return to the public catalogue.':'This field will leave the public catalogue. Its images, relationships and history will be retained.'}</p><p class="editor-error" role="alert"></p><div class="editor-actions"><button class="dash-btn secondary" data-field-close>Cancel</button><button class="dash-btn" id="sqlFieldConfirm">${archived?'Restore':'Archive'}</button></div>`);element.querySelector('#sqlFieldConfirm').onclick=async()=>{const confirm=element.querySelector('#sqlFieldConfirm');if(confirm.disabled)return;confirm.disabled=true;const form=new FormData();form.set('__RequestVerificationToken',token());form.set('Version',b.dataset.version);try{await request(`/owner/fields/${b.dataset.fieldState}/${archived?'restore':'archive'}`,{method:'POST',body:form});element.close();refreshSummary();render();}catch(error){element.querySelector('[role=alert]').textContent=error.message;}finally{confirm.disabled=false;}};element.showModal();}
 });
 const summary={items:[],total:0};
 async function refreshSummary(){try{Object.assign(summary,await request('/owner/fields-data'));window.dispatchEvent(new Event('kicks-data-change'));}catch{}}
 window.KicksServerFields={render,summary,refreshSummary};
 if(KicksAuth.current()?.role==='owner')refreshSummary();
})();
