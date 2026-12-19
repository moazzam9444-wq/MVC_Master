(() => {
 'use strict';
 const G=window.KicksPitchGeometry;
 const ar=()=>document.documentElement.lang.startsWith('ar'),t=(en,arabic)=>ar()?arabic:en;
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const I={spark:'<path d="m12 3 2.5 6.5L21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5Z"/><path d="M20 2v4m-2-2h4"/>',reset:'<path d="M3 10a9 9 0 1 1 1 7M3 3v7h7"/>',undo:'<path d="m9 4-6 6 6 6M3 10h11a6 6 0 0 1 0 12"/>',redo:'<path d="m15 4 6 6-6 6m6-6H10a6 6 0 0 0 0 12"/>',download:'<path d="M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5"/>',plus:'<path d="M12 4v16M4 12h16"/>',trash:'<path d="M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7"/>',rotate:'<path d="M3 10a9 9 0 1 1 3 9M3 3v7h7"/>',copy:'<rect x="8" y="8" width="13" height="13" rx="2"/><path d="M16 8V3H3v13h5"/>',grid:'<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M3 15h18M9 3v18M15 3v18"/>',sun:'<circle cx="12" cy="12" r="4"/><path d="M12 1v3m0 16v3M1 12h3m16 0h3M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2"/>'};
 const icon=n=>'<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">'+I[n]+'</svg>';
 const btn=(id,label,ico='',cls='',disabled=false)=>'<button type="button" data-pp="'+id+'" class="'+cls+'" '+(disabled?'disabled':'')+'>'+ (ico?icon(ico):'')+label+'</button>';
 let settings={...G.presets['5v5'],format:'5v5',priority:'balanced',notes:'',benches:true,storage:true,firstAid:true};
 let generated=false,draft=null;
 let items=[],selection=null,undo=[],redo=[],snap=true,grid=true,night=false,busy=false,advice=null,message='',drag=null,request=null,mounted=false;
 const stage=()=>document.querySelector('#pp-stage');
 const clone=x=>JSON.parse(JSON.stringify(x));
 const key=()=>{const id=window.KicksAuth?.current()?.id;return id?'kicks.pitch-planner.v1.'+id:null};
 const read=()=>{draft=null;try{const raw=localStorage.getItem(key());if(!raw||raw.length>50000)return;const d=JSON.parse(raw);if(G.safeDraft(d))draft=d}catch{}};
 function restore(){read();if(!draft){message=t('No saved draft is available.','لا توجد مسودة محفوظة.');update();return}
  settings={...settings,...draft.settings,notes:String(draft.settings.notes||'').slice(0,500),priority:['balanced','training','community'].includes(draft.settings.priority)?draft.settings.priority:'balanced'};
  items=draft.items.map(i=>G.clamp(i,settings,false));generated=true;advice=null;selection=null;undo=[];redo=[];render();
 }
 let savedState='';
 const savedText=()=>savedState==='stored'?t('Draft saved on this browser','المسودة محفوظة على هذا المتصفح'):savedState==='session'?t('Draft stays in this session only','المسودة متاحة خلال هذه الجلسة فقط'):t('Drafts are saved on this browser only.','المسودات تُحفظ على هذا المتصفح فقط.');
 function persist(){try{if(key()){localStorage.setItem(key(),JSON.stringify({version:1,settings,items}));savedState='stored'}}catch{savedState='session'}}
 function commit(){undo.push(clone(items));if(undo.length>60)undo.shift();redo=[];}
 const name=a=>t(G.types[a.kind].en,G.types[a.kind].ar);
 const field=(label,id,value,min,max)=>'<label><span>'+label+' <small>'+t('(m)','(م)')+'</small></span><input id="'+id+'" name="'+id+'" type="number" inputmode="decimal" step="0.5" min="'+min+'" max="'+max+'" value="'+value+'" required></label>';
 const tips={
  perimeter:['Keep fixed equipment beyond the marked buffer.','أبقِ التجهيزات الثابتة خارج المساحة المحيطة باللعب.'],
  glare:['Review pole aiming and glare with a lighting specialist. The plan does not calculate lux.','راجع اتجاه الكشافات والوهج مع مختص إضاءة. المخطط لا يحسب شدة الإضاءة.'],
  access:['Keep the route from the entrance to the playing area unobstructed.','حافظ على مسار واضح من المدخل لمنطقة اللعب.'],
  benches:['Position team benches along a touchline with a clear view.','ضع دكك الفريقين بمحاذاة خط التماس مع رؤية واضحة.'],
  storage:['Keep equipment storage reachable without crossing the pitch.','وفّر وصولًا للمخزن دون عبور مساحة اللعب.'],
  firstaid:['Keep first aid visible and accessible from the perimeter.','اجعل نقطة الإسعاف واضحة وسهلة الوصول من محيط الملعب.']
 };
 function render(){
  if(document.body.dataset.dashboard!=='owner')return;
  request?.abort();request=null;busy=false;
  if(!mounted){read();mounted=true}
  const host=document.querySelector('#dashboardView');if(!host)return;
  const title=document.querySelector('#viewTitle');if(title){title.textContent=t('AI Tools','أدوات الذكاء الاصطناعي');title.dataset.uiEn='AI Tools';title.dataset.uiAr='أدوات الذكاء الاصطناعي'}
  const link=document.querySelector('#dashNav a[href="#ai-tools"]');if(link){link.setAttribute('aria-label',t('AI Tools','أدوات الذكاء الاصطناعي'));const l=link.querySelector('.sidebar-link-label');if(l)l.textContent=t('AI Tools','أدوات الذكاء الاصطناعي')}
  host.innerHTML='<section id="pitch-planner" aria-label="'+t('Football pitch planner','مخطط ملعب كرة القدم')+'"><header class="pp-heading"><div class="pp-heading-icon">'+icon('spark')+'</div><div><p class="pp-eyebrow">'+t('Your next ground starts here','من هون بتبلّش فكرة ملعبك')+'</p><h2>'+t('Design your football space','صمّم مساحة ملعبك')+'</h2><p>'+t('Set the dimensions. Explore a layout. Make it yours.','حدّد الأبعاد، جرّب التوزيع، وعدّله على ذوقك.')+'</p></div><div class="pp-head-actions"><span class="pp-concept">'+t('Concept planner','تخطيط أولي')+'</span>'+btn('ai',t('Suggest with AI','اقتراح بالذكاء الاصطناعي'),'spark','pp-primary')+'</div></header>'+
  '<div class="pp-workspace"><form id="pp-form" class="pp-settings"><div class="pp-section-head"><span class="pp-step">01</span><h3>'+t('Define the site','حدّد المساحة')+'</h3></div>'+
  '<label><span>'+t('Match format','حجم المباراة')+'</span><select name="format" id="pp-format">'+Object.keys(G.presets).map(k=>'<option '+(settings.format===k?'selected':'')+'>'+k+'</option>').join('')+'</select></label>'+
  '<p class="pp-hint">'+t('Starter dimensions are editable concepts, not regulation sizes.','الأبعاد المبدئية قابلة للتعديل، وليست مقاسات تنظيمية معتمدة.')+'</p>'+
  '<h4>'+t('Total site','مساحة الأرض')+'</h4><div class="pp-two">'+field(t('Width','العرض'),'width',generated?settings.width:'',28,120)+field(t('Length','الطول'),'length',generated?settings.length:'',40,160)+'</div>'+
  '<h4>'+t('Playing area','مساحة اللعب')+'</h4><div class="pp-two">'+field(t('Width','العرض'),'pitchWidth',generated?settings.pitchWidth:'',18,90)+field(t('Length','الطول'),'pitchLength',generated?settings.pitchLength:'',28,120)+'</div>'+
  '<div class="pp-section-head"><span class="pp-step">02</span><h3>'+t('Choose the facilities','اختَر التجهيزات')+'</h3></div><div class="pp-checks">'+[['benches',t('Team benches','دكك الفريقين')],['storage',t('Equipment storage','مخزن معدات')],['firstAid',t('First aid point','نقطة إسعاف')]].map(([k,n])=>'<label><input name="'+k+'" type="checkbox" '+(settings[k]?'checked':'')+'><span>'+n+'</span></label>').join('')+'</div>'+
  '<label><span>'+t('Planning priority','أولوية التخطيط')+'</span><select name="priority">'+[['balanced',t('Balanced layout','توزيع متوازن')],['training',t('Training ground','ملعب تدريب')],['community',t('Community venue','ملعب مجتمعي')]].map(([k,n])=>'<option value="'+k+'" '+(settings.priority===k?'selected':'')+'>'+n+'</option>').join('')+'</select></label>'+
  '<label><span>'+t('Your preferences','تفضيلاتك')+' <small>'+t('optional','اختياري')+'</small></span><textarea name="notes" maxlength="500" rows="3" placeholder="'+t('e.g. entrance on the north, benches on the west','مثلًا، المدخل من الشمال والدكك غربًا')+'">'+esc(settings.notes)+'</textarea></label>'+
  '<p class="pp-form-error" id="pp-error" role="alert" hidden></p><button class="pp-primary" type="submit">'+icon('grid')+t('Generate layout','إنشاء المخطط')+'</button>'+btn('ai',t('Suggest with AI','اقتراح بالذكاء الاصطناعي'),'spark','pp-ai')+
  '<p class="pp-hint">'+t('Changing dimensions creates a new layout. AI suggestions also replace the current arrangement.','تغيير الأبعاد ينشئ مخططًا جديدًا. اقتراح الذكاء الاصطناعي يعيد توزيع العناصر أيضًا.')+'</p></form>'+
  '<section class="pp-awaiting" id="pp-awaiting"><div class="pp-awaiting-icon">'+icon('grid')+'</div><h3>'+t('Your plan starts with your dimensions','مخطط ملعبك يبدأ من أبعادك')+'</h3><p>'+t('Enter your site and playing-area dimensions, choose the facilities, then generate your layout.','أدخل أبعاد الأرض ومساحة اللعب، واختَر التجهيزات، ثم اضغط إنشاء المخطط أو اقتراح بالذكاء الاصطناعي.')+'</p>'+(draft?btn('restore',t('Open saved draft','فتح المسودة المحفوظة'),'reset','pp-restore'):'')+'</section>'+
  '<div class="pp-design"><div class="pp-canvas-head"><div><span class="pp-label">'+t('Layout studio','استوديو التخطيط')+'</span><h3>'+t('Your pitch, in plan','ملعبك على المخطط')+'</h3></div><div class="pp-tools">'+btn('undo','', 'undo','',!undo.length)+btn('redo','','redo','',!redo.length)+btn('grid','', 'grid')+btn('night','','sun')+'</div></div>'+
  '<div class="pp-canvas-meta">'+btn('measure',t('Edit dimensions','تعديل الأبعاد'),'','pp-mobile-measure')+'<span id="pp-measures"></span><span class="pp-north" aria-label="'+t('North is at the top','الشمال أعلى المخطط')+'">↑ '+t('North','شمال')+'</span></div><div class="pp-stage" id="pp-stage"></div>'+
  '<div class="pp-canvas-footer"><span>'+t('Drag an item to move it. Arrow keys nudge the selected item.','اسحب العنصر لتحريكه. حرّك العنصر المحدد بأسهم لوحة المفاتيح.')+'</span><label><input type="checkbox" id="pp-snap" '+(snap?'checked':'')+'> '+t('Snap 0.5 m','محاذاة 0.5 م')+'</label></div>'+
  '<div class="pp-palette"><div><h4>'+t('Add to your plan','أضف للمخطط')+'</h4><p>'+t('Select an item to edit its position.','اختَر عنصرًا لتعديل موقعه.')+'</p></div><div>'+Object.entries(G.types).filter(([k])=>k!=='goal').map(([k,v])=>'<button type="button" data-pp-add="'+k+'"><i style="--item-color:'+v.color+'"></i>'+t(v.en,v.ar)+icon('plus')+'</button>').join('')+'</div></div></div>'+
  '<aside class="pp-insights"><div class="pp-section-head"><span class="pp-step">03</span><h3>'+t('Refine your layout','حسّن التوزيع')+'</h3></div><div id="pp-selection"></div><div id="pp-stats"></div><div id="pp-warnings"></div><div id="pp-advice"></div>'+
  '<div class="pp-exports"><h4>'+t('Take your plan with you','احتفظ بنسخة من المخطط')+'</h4>'+btn('png',t('Download PNG','تنزيل صورة PNG'),'download')+btn('svg',t('Download SVG','تنزيل ملف SVG'),'download')+btn('print',t('Print / save PDF','طباعة / حفظ PDF'),'download')+btn('reset',t('Reset starter layout','استعادة التوزيع المبدئي'),'reset','pp-text')+'<p id="pp-saved" class="pp-hint">'+esc(savedText())+'</p></div></aside></div>'+
  '<p class="pp-disclaimer">'+t('A concept for arranging space. The 1.5 m marked buffer is a visual planning aid, not a certified safety distance. Have site dimensions, clearances, accessibility, electrical design and lighting reviewed by qualified specialists before construction.','تصوّر أولي لتوزيع المساحة. النطاق المحدد 1.5 م أداة بصرية للتخطيط وليس مسافة أمان معتمدة. راجع المقاسات ومسافات الفصل والوصول والتصميم الكهربائي والإضاءة مع مختصين قبل التنفيذ.')+'</p><div id="pp-live" role="status" aria-live="polite"></div></section>';
  host.querySelectorAll('.pp-tools button').forEach(b=>{const labels={undo:t('Undo','تراجع'),redo:t('Redo','إعادة'),grid:t('Toggle grid','إظهار الشبكة'),night:t('Day / night preview','معاينة نهارية / ليلية')};b.title=labels[b.dataset.pp];b.setAttribute('aria-label',b.title)});
  update();
 }
 function drawing(){
  const v=settings,p=G.rect(v),u=Math.max(v.width,v.length),pad=4,sz=u/75;
  const warn=G.warnings(v,items),bad=new Set(warn.flatMap(w=>w.ids));
  const line='#f0ffe9',stripe=night?'#123d31':'#277952',stripe2=night?'#174b3b':'#2e855b';
  let turf=Array.from({length:10},(_,i)=>'<rect x="'+p.x+'" y="'+(p.y+p.h*i/10)+'" width="'+p.w+'" height="'+p.h/10+'" fill="'+(i%2?stripe:stripe2)+'"/>').join('');
  let beams=night?items.filter(a=>a.kind==='light').map(a=>'<path d="M'+(a.x+a.w/2)+' '+(a.y+a.h/2)+' L'+(v.width/2)+' '+(a.y-5)+' L'+(v.width/2)+' '+(a.y+6)+'Z" fill="#e8f8b3" opacity=".09"/>').join(''):'';
  const go=items.map(a=>{
   const selected=a.id===selection,typ=G.types[a.kind],x=a.x,y=a.y,w=a.w,h=a.h;
   const fill=a.kind==='goal'?'#ebf5f3':typ.color;
   let shape='<rect width="'+w+'" height="'+h+'" rx=".25" fill="'+fill+'" stroke="'+(bad.has(a.id)?'#fc9e69':'#123b3a')+'" stroke-width=".12"/>';
   if(a.kind==='light')shape='<circle cx="'+w/2+'" cy="'+h/2+'" r="'+w/2+'" fill="#ffdf8a"/><path d="M.2 .2 .9 .9M.2 .9.9 .2" stroke="#6a4c20" stroke-width=".12"/>';
   if(a.kind==='goal')shape+='<path d="M0 '+h+'V0H'+w+'V'+h+'" fill="none" stroke="#506d70" stroke-width=".16"/><path d="M'+w/3+' 0v'+h+'m'+w/3+' 0V0M0 '+h/2+'h'+w+'" stroke="#8aa6a7" stroke-width=".08"/>';
   if(a.kind==='bench'||a.kind==='seating')shape+='<path d="M'+w*.35+' .4v'+(h-.8)+'m0-'+(h*.7)+'h'+w*.4+'m0 '+h*.2+'h-'+w*.4+'m0 '+h*.2+'h'+w*.4+'" stroke="#ecf5ff" stroke-width=".16"/>';
   if(a.kind==='firstaid')shape+='<path d="M'+w*.5+' '+h*.22+'v'+h*.56+'M'+w*.22+' '+h*.5+'h'+w*.56+'" stroke="#fff" stroke-width=".4"/>';
   if(a.kind==='gate')shape+='<path d="M.3 .3h'+(w-.6)+'m0 .6H.3" stroke="#efe7ff" stroke-width=".15"/>';
   if(selected)shape+='<rect x="-.3" y="-.3" width="'+(w+.6)+'" height="'+(h+.6)+'" rx=".5" fill="none" stroke="#b6ff48" stroke-width=".2" stroke-dasharray=".5 .25" class="pp-selection-outline"/>';
   return '<g class="pp-object" data-item="'+a.id+'" transform="translate('+x+' '+y+')" role="button" tabindex="0" aria-label="'+esc(name(a)+' '+a.id)+'" aria-pressed="'+selected+'"><title>'+esc(name(a)+' '+a.id)+'</title>'+shape+'</g>';
  }).join('');
  return '<svg id="pp-svg" xmlns="http://www.w3.org/2000/svg" viewBox="'+[-pad,-pad,v.width+pad*2,v.length+pad*2].join(' ')+'" role="group" aria-label="'+t('Editable football site plan','مخطط ملعب قابل للتعديل')+'"><defs><pattern id="pp-grid" width="2" height="2" patternUnits="userSpaceOnUse"><path d="M2 0H0V2" fill="none" stroke="#93b4a5" stroke-width=".06" opacity=".3"/></pattern></defs>'+
  '<rect x="-4" y="-4" width="'+(v.width+8)+'" height="'+(v.length+8)+'" fill="'+(night?'#0a1b27':'#162d33')+'"/><rect width="'+v.width+'" height="'+v.length+'" rx="1" fill="'+(night?'#183337':'#254247')+'" stroke="#64837c" stroke-width=".15"/>'+
  (grid?'<rect width="'+v.width+'" height="'+v.length+'" fill="url(#pp-grid)"/>':'')+
  '<rect x="'+(p.x-1.5)+'" y="'+(p.y-1.5)+'" width="'+(p.w+3)+'" height="'+(p.h+3)+'" fill="#7fbd9c" opacity=".15" stroke="#aed7b5" stroke-width=".13" stroke-dasharray=".5 .5"/>'+turf+
  '<g fill="none" stroke="'+line+'" stroke-width=".13"><rect x="'+p.x+'" y="'+p.y+'" width="'+p.w+'" height="'+p.h+'"/><path d="M'+p.x+' '+v.length/2+'h'+p.w+'"/><circle cx="'+v.width/2+'" cy="'+v.length/2+'" r="'+Math.min(5,p.w/6)+'"/>'+
  [p.y,p.y+p.h-Math.min(6,p.h/7)].map(y=>'<rect x="'+(v.width/2-p.w*.28)+'" y="'+y+'" width="'+p.w*.56+'" height="'+Math.min(6,p.h/7)+'"/>').join('')+'</g><circle cx="'+v.width/2+'" cy="'+v.length/2+'" r=".23" fill="'+line+'"/>'+beams+go+
  '<g fill="#c4dbd8" font-family="Arial,sans-serif" font-size="'+sz+'" text-anchor="middle"><text x="'+v.width/2+'" y="-1.3">'+v.width+' m</text><text transform="translate(-1.5 '+v.length/2+') rotate(-90)">'+v.length+' m</text><text x="'+v.width/2+'" y="'+(v.length+2.7)+'">KICKS • '+v.format+' • '+p.w+' × '+p.h+' m</text></g></svg>';
 }
 function update(keepInspector=false){
  if(!stage())return;
  const root=document.querySelector('#pitch-planner');root.classList.toggle('pp-not-generated',!generated);
  document.querySelector('#pp-awaiting').hidden=generated;
  root.querySelector('.pp-design').hidden=!generated;
  root.querySelector('.pp-insights').hidden=!generated;
  document.querySelectorAll('[data-pp="ai"]').forEach(ai=>{ai.disabled=busy;ai.setAttribute('aria-busy',busy);ai.innerHTML=icon('spark')+(busy?t('Planning your space…','جاري اقتراح التوزيع…'):t('Suggest with AI','اقتراح بالذكاء الاصطناعي'))});
  if(!generated){stage().innerHTML='';document.querySelector('#pp-live').textContent=message;message='';return}
  stage().style.setProperty('--pp-aspect',(settings.width+8)+' / '+(settings.length+8));
  stage().innerHTML=drawing();
  const v=settings;
  document.querySelector('#pp-measures').textContent=v.width+' × '+v.length+' '+t('m site','م للأرض')+' / '+v.pitchWidth+' × '+v.pitchLength+' '+t('m pitch','م للعب');
  document.querySelector('#pp-stats').innerHTML='<div class="pp-mini-stats"><div><strong>'+v.width*v.length+'</strong><span>'+t('Site m²','مساحة الأرض م²')+'</span></div><div><strong>'+items.filter(x=>x.kind==='light').length+'</strong><span>'+t('Light poles','أعمدة إضاءة')+'</span></div><div><strong>'+items.length+'</strong><span>'+t('Items','عناصر')+'</span></div></div>';
  const warning=G.warnings(v,items);
  const texts={bounds:t('Item outside the site','عنصر خارج حدود الأرض'),pitch:t('Keep this item beyond the pitch buffer','أبعد هذا العنصر عن نطاق اللعب'),overlap:t('Items overlap','يوجد تداخل بين العناصر'),goals:t('The plan needs two goals','يحتاج المخطط لمرميين'),gate:t('Add an entrance','أضف مدخلًا'),entrance:t('Move the entrance to a site edge','انقل المدخل لحافة الأرض')};
  document.querySelector('#pp-warnings').innerHTML='<section class="pp-review '+(warning.length?'has-warning':'')+'"><h4>'+t('Layout review','مراجعة المخطط')+' <span>'+warning.length+'</span></h4>'+
  (warning.length?'<ul>'+warning.slice(0,8).map(w=>'<li>'+esc(texts[w.code])+(w.ids.length?' #'+w.ids.join(', #'):'')+'</li>').join('')+'</ul>':'<p>'+t('No overlaps detected. Review access and clearances on site.','لم يُرصد تداخل. راجع مسارات الوصول والمسافات على أرض الواقع.')+'</p>')+'</section>';
  const a=items.find(i=>i.id===selection);
  if(!keepInspector)document.querySelector('#pp-selection').innerHTML=a?'<section class="pp-selected"><span class="pp-label">'+t('Selected item','العنصر المحدد')+'</span><h4>'+esc(name(a))+' <small>#'+a.id+'</small></h4><div class="pp-two">'+field('X','pp-x',a.x,0,v.width-a.w)+field('Y','pp-y',a.y,0,v.length-a.h)+'</div><div class="pp-two">'+field(t('Width','العرض'),'pp-w',a.w,.6,v.width)+field(t('Length','الطول'),'pp-h',a.h,.6,v.length)+'</div><div class="pp-selection-actions">'+btn('rotate',t('Rotate','تدوير'),'rotate')+btn('duplicate',t('Copy','نسخ'),'copy','',items.length>=70||a.kind==='goal')+btn('delete',t('Remove','حذف'),'trash')+'</div></section>':'<div class="pp-select-empty">'+icon('grid')+'<h4>'+t('Fine-tune every detail','عدّل كل تفصيلة')+'</h4><p>'+t('Choose an item on the pitch to move, resize or rotate it.','اختَر عنصرًا على المخطط لتحريكه أو تغيير أبعاده أو تدويره.')+'</p></div>';
  document.querySelector('#pp-advice').innerHTML=advice?'<section class="pp-advice"><span class="pp-label">'+(advice.source==='ai'?t('AI-assisted suggestion','اقتراح بمساعدة الذكاء الاصطناعي'):t('Starter suggestion · AI unavailable','اقتراح مبدئي · الذكاء الاصطناعي غير متاح'))+'</span><h4>'+t('A considered starting point','نقطة بداية لتخطيطك')+'</h4><ul>'+advice.tips.filter(k=>tips[k]).map(k=>'<li>'+t(...tips[k])+'</li>').join('')+'</ul></section>':'';
  for(const k of ['undo','redo']){const b=document.querySelector('[data-pp="'+k+'"]');if(b)b.disabled=!(k==='undo'?undo:redo).length}
  document.querySelector('[data-pp="grid"]').setAttribute('aria-pressed',grid);
  document.querySelector('[data-pp="night"]').setAttribute('aria-pressed',night);
  document.querySelectorAll('[data-pp="ai"]').forEach(ai=>{ai.disabled=busy;ai.setAttribute('aria-busy',busy);ai.innerHTML=icon('spark')+(busy?t('Planning your space…','جاري اقتراح التوزيع…'):t('Suggest with AI','اقتراح بالذكاء الاصطناعي'))});
  const savedEl=document.querySelector('#pp-saved');if(savedEl)savedEl.textContent=savedText();
  document.querySelector('#pp-live').textContent=message;message='';
 }
 function inputs(){
  const form=document.querySelector('#pp-form');
  if(!form.reportValidity())return null;
  const f=new FormData(form),v={format:f.get('format'),priority:f.get('priority'),notes:String(f.get('notes')).slice(0,500)};
  for(const k of ['width','length','pitchWidth','pitchLength'])v[k]=Number(f.get(k));
  for(const k of ['benches','storage','firstAid'])v[k]=f.has(k);
  const error=document.querySelector('#pp-error');error.hidden=G.valid(v);
  if(!G.valid(v)){error.textContent=t('The site needs 10 m extra width and 12 m extra length beyond the playing area. Adjust the dimensions.','تحتاج الأرض عرضًا إضافيًا 10 م وطولًا إضافيًا 12 م خارج مساحة اللعب. عدّل الأبعاد.');return null}
  return v;
 }
 function fresh(v,a=null){generated=true;settings=v;advice=a;items=G.generate(v,a||undefined);selection=null;undo=[];redo=[];persist();update()}
 async function suggest(){
  if(busy)return;const v=inputs();if(!v)return;
  busy=true;message=generated?t('AI suggestion started. The current plan stays available.','بدأ اقتراح الذكاء الاصطناعي. المخطط الحالي يبقى متاحًا.'):t('Planning your pitch from your dimensions…','جاري تخطيط ملعبك حسب الأبعاد المدخلة…');update();
  const controller=new AbortController();request=controller;
  try{
   const auth=JSON.parse(document.querySelector('#kicks-auth-state')?.textContent||'{}');
   const response=await fetch('/api/owner/ai-tools/pitch-plan',{method:'POST',credentials:'same-origin',signal:controller.signal,headers:{'Content-Type':'application/json',RequestVerificationToken:auth.token||''},body:JSON.stringify(v)});
   if(!response.ok)throw Error(String(response.status));
   const a=await response.json();
   if(!['ai','fallback'].includes(a.source)||![4,6,8].includes(a.lights)||!['east','west'].includes(a.benchSide)||!['north','south'].includes(a.entrance)||!Array.isArray(a.tips))throw Error('invalid');
   if(request!==controller||!stage())return;
   busy=false;fresh(v,a);message=a.source==='ai'?t('AI-assisted layout is ready.','اقتراح التوزيع جاهز.'):t('AI is unavailable. A starter layout is ready.','الذكاء الاصطناعي غير متاح. جهّزنا توزيعًا مبدئيًا.');update();
  }catch(e){
   if(e.name==='AbortError')return;
   busy=false;
   if(!stage())return;
   message=t('Could not request a suggestion. Your current plan is unchanged. Try again shortly.','تعذّر طلب الاقتراح. المخطط الحالي محفوظ. حاول بعد قليل.');update();
  }finally{if(request===controller)request=null}
 }
 function edited(keepInspector=false){persist();update(keepInspector);if(keepInspector){const a=items.find(i=>i.id===selection);if(a)for(const k of ['x','y','w','h']){const n=document.querySelector('#pp-'+k);if(n)n.value=a[k]}}}
 function move(a,dx,dy){return G.clamp({...a,x:a.x+dx,y:a.y+dy},settings,snap)}
 function select(id){selection=id;update()}
 function svgPoint(e){const svg=document.querySelector('#pp-svg'),m=svg?.getScreenCTM();if(!m)return null;const pt=svg.createSVGPoint();pt.x=e.clientX;pt.y=e.clientY;return pt.matrixTransform(m.inverse())}
 document.addEventListener('submit',e=>{if(e.target.id!=='pp-form')return;e.preventDefault();request?.abort();busy=false;const v=inputs();if(v)fresh(v)});
 document.addEventListener('change',e=>{
  if(!e.target.closest('#pitch-planner'))return;
  if(e.target.id==='pp-format'){const v=G.presets[e.target.value];for(const k of Object.keys(v))document.querySelector('#pp-form [name="'+k+'"]').value=v[k];return}
  if(e.target.id==='pp-snap'){snap=e.target.checked;return}
  const k={'pp-x':'x','pp-y':'y','pp-w':'w','pp-h':'h'}[e.target.id];
  if(k){const a=items.find(i=>i.id===selection),value=Number(e.target.value);if(!a||!Number.isFinite(value)||value<0||(['w','h'].includes(k)&&value<.6)){update();return}commit();Object.assign(a,G.clamp({...a,[k]:value},settings,snap));edited(true)}
 });
 document.addEventListener('pointerdown',e=>{
  if(e.button!==0)return;
  const el=e.target.closest('#pp-svg [data-item]');if(!el)return;
  const id=Number(el.dataset.item),pt=svgPoint(e);if(!pt)return;
  selection=id;const a=items.find(i=>i.id===id),svg=document.querySelector('#pp-svg');drag={id,pt,start:clone(a),before:clone(items),moved:false,svg,pointer:e.pointerId};svg.setPointerCapture(e.pointerId);e.preventDefault();
  svg.querySelectorAll('.pp-object').forEach(g=>g.classList.toggle('is-selected',Number(g.dataset.item)===id));
 });
 document.addEventListener('pointermove',e=>{
  if(!drag||e.pointerId!==drag.pointer)return;const pt=svgPoint(e);if(!pt)return;
  const next=move(drag.start,pt.x-drag.pt.x,pt.y-drag.pt.y),a=items.find(i=>i.id===drag.id);Object.assign(a,next);
  drag.moved=drag.moved||a.x!==drag.start.x||a.y!==drag.start.y;
  drag.svg.querySelector('[data-item="'+a.id+'"]')?.setAttribute('transform','translate('+a.x+' '+a.y+')');
 });
 const endDrag=e=>{
  if(!drag||e.pointerId!==drag.pointer)return;
  if(e.type==='pointercancel')items=drag.before;else if(drag.moved){undo.push(drag.before);if(undo.length>60)undo.shift();redo=[];persist()}
  const id=drag.id;drag=null;update();document.querySelector('#pp-svg [data-item="'+id+'"]')?.focus({preventScroll:true});
 };
 document.addEventListener('pointerup',endDrag);document.addEventListener('pointercancel',endDrag);
 document.addEventListener('click',e=>{
  const root=e.target.closest('#pitch-planner');if(!root)return;
  const add=e.target.closest('[data-pp-add]');if(add){if(items.length>=70){message=t('The plan supports up to 70 items.','الحد الأقصى 70 عنصرًا.');update();return}commit();const k=add.dataset.ppAdd,typ=G.types[k],a=G.clamp({id:Math.max(0,...items.map(a=>a.id))+1,kind:k,x:2,y:settings.length-5,w:typ.w,h:typ.h},settings);items.push(a);selection=a.id;edited();return}
  const b=e.target.closest('[data-pp]');if(!b)return;const op=b.dataset.pp,a=items.find(i=>i.id===selection);
  if(op==='measure'){document.querySelector('#pp-form')?.scrollIntoView({block:'start'});document.querySelector('#pp-format')?.focus({preventScroll:true});return}
  if(op==='restore')return void restore();
  if(op==='ai')return void suggest();
  if(['svg','png','print'].includes(op))return void download(op);
  if(op==='undo'||op==='redo'){const from=op==='undo'?undo:redo,to=op==='undo'?redo:undo;if(from.length){to.push(clone(items));items=from.pop();selection=null;edited()}return}
  if(op==='reset'){request?.abort();request=null;busy=false;fresh(settings);return}
  if(op==='grid'){grid=!grid;update();return}
  if(op==='night'){night=!night;update();return}
  if(!a)return;
  if(op==='delete'){commit();items=items.filter(i=>i.id!==selection);selection=null;edited()}
  if(op==='rotate'){commit();Object.assign(a,G.clamp({...a,w:a.h,h:a.w},settings));edited()}
  if(op==='duplicate'&&items.length<70&&a.kind!=='goal'){commit();const copy=G.clamp({...a,id:Math.max(...items.map(i=>i.id))+1,x:a.x+1.5,y:a.y+1.5},settings);items.push(copy);selection=copy.id;edited()}
 });
 document.addEventListener('keydown',e=>{
  const el=e.target.closest('#pp-svg [data-item]');if(!el)return;
  const id=Number(el.dataset.item);
  if(e.key==='Enter'||e.key===' '){e.preventDefault();select(id);document.querySelector('#pp-svg [data-item="'+id+'"]')?.focus({preventScroll:true});return}
  const dirs={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};
  if(dirs[e.key]){e.preventDefault();selection=id;const a=items.find(a=>a.id===id),d=dirs[e.key],step=e.shiftKey?2:.5;commit();Object.assign(a,move(a,d[0]*step,d[1]*step));edited();document.querySelector('#pp-svg [data-item="'+id+'"]')?.focus({preventScroll:true})}
 });
 function blobDownload(blob,file){const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=file;a.click();setTimeout(()=>URL.revokeObjectURL(url),3000)}
 async function download(kind){
  if(!generated||!stage())return;const copy=document.querySelector('#pp-svg').cloneNode(true);copy.querySelectorAll('[data-item]').forEach(g=>{g.removeAttribute('tabindex');g.removeAttribute('role')});
  copy.querySelectorAll('.pp-selection-outline').forEach(n=>n.remove());
  copy.setAttribute('width','1200');copy.setAttribute('height',String(Math.round(1200*(settings.length+8)/(settings.width+8))));
  const xml=new XMLSerializer().serializeToString(copy),blob=new Blob([xml],{type:'image/svg+xml;charset=utf-8'});
  if(kind==='svg'){blobDownload(blob,'KICKS-pitch-plan.svg');return}
  if(kind==='print'){
   document.querySelector('#pitch-print-report')?.remove();
   const report=document.createElement('section');report.id='pitch-print-report';report.dir=ar()?'rtl':'ltr';
   const tipText=advice?'<ul>'+advice.tips.filter(k=>tips[k]).map(k=>'<li>'+esc(t(...tips[k]))+'</li>').join('')+'</ul>':'';
   report.innerHTML='<h1>'+t('KICKS · Pitch concept','KICKS · تصوّر ملعب')+'</h1><p>'+settings.width+' × '+settings.length+' m / '+settings.format+' / '+items.length+' '+t('items','عنصرًا')+'</p>'+xml+tipText+'<p>'+esc(document.querySelector('.pp-disclaimer').textContent)+'</p><p>'+t('Layout review alerts','تنبيهات مراجعة المخطط')+': '+G.warnings(settings,items).length+'</p>';
   document.body.append(report);window.addEventListener('afterprint',()=>report.remove(),{once:true});window.print();return;
  }
  const url=URL.createObjectURL(blob);try{const image=new Image();await new Promise((resolve,reject)=>{image.onload=resolve;image.onerror=reject;image.src=url});const canvas=document.createElement('canvas');canvas.width=1200;canvas.height=Number(copy.getAttribute('height'));canvas.getContext('2d').drawImage(image,0,0,canvas.width,canvas.height);const png=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));if(!png)throw Error();blobDownload(png,'KICKS-pitch-plan.png')}catch{message=t('The image could not be exported. Try SVG instead.','تعذّر تصدير الصورة. جرّب ملف SVG.');update()}finally{URL.revokeObjectURL(url)}
 }
 window.addEventListener('hashchange',()=>{if(location.hash.split('?')[0]!=='#ai-tools'){request?.abort();request=null;busy=false;drag=null}});
 new MutationObserver(()=>{
  if(location.hash.split('?')[0]!=='#ai-tools'||document.body.dataset.dashboard!=='owner')return;
  // Rebuilding translated labels must preserve partially entered dimensions and notes,
  // without replacing the generated plan or silently applying unfinished edits to it.
  const form=document.querySelector('#pp-form');
  const values=form?Array.from(form.elements).filter(e=>e.name).map(e=>({name:e.name,value:e.value,checked:e.checked,type:e.type})):[];
  render();
  for(const v of values){const e=document.querySelector('#pp-form')?.elements.namedItem(v.name);if(e){if(v.type==='checkbox')e.checked=v.checked;else e.value=v.value}}
 }).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
 window.KicksPitchPlanner={render};
})();
