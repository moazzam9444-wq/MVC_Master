(function(root){
 'use strict';
 const types={
  light:{w:1.1,h:1.1,color:'#eab64c',en:'Light pole',ar:'عمود إضاءة'},
  bench:{w:2,h:5,color:'#488deb',en:'Team bench',ar:'دكة لاعبين'},
  gate:{w:3,h:1.2,color:'#ca8cff',en:'Entrance',ar:'مدخل'},
  storage:{w:3.5,h:2.6,color:'#71bcb2',en:'Equipment store',ar:'مخزن معدات'},
  firstaid:{w:2.6,h:2.6,color:'#ed9376',en:'First aid',ar:'إسعافات أولية'},
  seating:{w:2,h:5,color:'#b795e9',en:'Spectator seating',ar:'مقاعد جمهور'},
  bin:{w:1,h:1,color:'#98a8b2',en:'Waste bin',ar:'حاوية نفايات'},
  goal:{w:5,h:1.2,color:'#e9f4ff',en:'Goal',ar:'مرمى'}
 };
 const presets={'5v5':{width:36,length:50,pitchWidth:24,pitchLength:38},'6v6':{width:42,length:58,pitchWidth:30,pitchLength:46},'7v7':{width:48,length:68,pitchWidth:36,pitchLength:56}};
 const finite=n=>typeof n==='number'&&Number.isFinite(n);
 function valid(v){return v&&[['width',28,120],['length',40,160],['pitchWidth',18,90],['pitchLength',28,120]].every(([k,min,max])=>finite(v[k])&&v[k]>=min&&v[k]<=max)&&v.width-v.pitchWidth>=10&&v.length-v.pitchLength>=12&&Object.hasOwn(presets,v.format)}
 const rect=v=>({x:(v.width-v.pitchWidth)/2,y:(v.length-v.pitchLength)/2,w:v.pitchWidth,h:v.pitchLength});
 const intersects=(a,b)=>a.x<b.x+b.w-.02&&a.x+a.w>b.x+.02&&a.y<b.y+b.h-.02&&a.y+a.h>b.y+.02;
 function clamp(item,v,snap=true){let w=Math.min(v.width,Math.max(.6,item.w)),h=Math.min(v.length,Math.max(.6,item.h));const round=n=>snap?Math.round(n*2)/2:Math.round(n*100)/100;return {...item,w,h,x:Math.min(v.width-w,Math.max(0,round(item.x))),y:Math.min(v.length-h,Math.max(0,round(item.y)))}}
 function generate(v,a={lights:6,benchSide:'east',entrance:'south'}){
  if(!valid(v))throw Error('dimensions');
  const p=rect(v),out=[];let id=1;
  const add=(kind,x,y,w=types[kind].w,h=types[kind].h)=>out.push(clamp({id:id++,kind,x,y,w,h},v,false));
  add('goal',v.width/2-2.5,p.y-1.2);add('goal',v.width/2-2.5,p.y+p.h);
  const n=[4,6,8].includes(a.lights)?a.lights:6;
  for(let i=0;i<n/2;i++){const y=p.y+2+i*(p.h-5)/(n/2-1);add('light',1.3,y);add('light',v.width-2.4,y)}
  const x=a.benchSide==='west'?1:v.width-3;
  if(v.benches){add('bench',x,v.length/2-6);add('bench',x,v.length/2+1)}
  add('gate',v.width/2-1.5,a.entrance==='north'?1:v.length-2.2);
  if(v.storage)add('storage',1,1);
  if(v.firstAid)add('firstaid',v.width-3.6,1);
  // Keep paired poles symmetric while clearing benches and other facilities.
  for(let i=2;i<2+n;i+=2){
   const pair=[out[i],out[i+1]], candidates=[];
   for(let y=p.y+.5;y<=p.y+p.h-2;y+=.5)candidates.push(y);
   candidates.sort((a,b)=>Math.abs(a-pair[0].y)-Math.abs(b-pair[0].y));
   const y=candidates.find(y=>pair.every(a=>!out.some(b=>!pair.includes(b)&&intersects({x:a.x-.3,y:y-.3,w:a.w+.6,h:a.h+.6},b))));
   if(y!==undefined)pair.forEach(a=>a.y=y);
  }
  return out;
 }
 function warnings(v,items){
  const p=rect(v),buffer={x:p.x-1.5,y:p.y-1.5,w:p.w+3,h:p.h+3},r=[];
  for(let i=0;i<items.length;i++){
   const a=items[i];if(a.x<0||a.y<0||a.x+a.w>v.width+.01||a.y+a.h>v.length+.01)r.push({code:'bounds',ids:[a.id]});
   if(a.kind!=='goal'&&intersects(a,buffer))r.push({code:'pitch',ids:[a.id]});
   for(let j=i+1;j<items.length;j++)if(intersects(a,items[j]))r.push({code:'overlap',ids:[a.id,items[j].id]});
  }
  if(items.filter(a=>a.kind==='goal').length!==2)r.push({code:'goals',ids:[]});
  if(!items.some(a=>a.kind==='gate'))r.push({code:'gate',ids:[]});
  const gate=items.find(a=>a.kind==='gate');
  if(gate&&gate.x>2&&gate.x+gate.w<v.width-2&&gate.y>2.5&&gate.y+gate.h<v.length-2.5)r.push({code:'entrance',ids:[gate.id]});
  return r;
 }
 function safeDraft(d){return d?.version===1&&valid(d.settings)&&Array.isArray(d.items)&&d.items.length<=70&&d.items.every(a=>Number.isSafeInteger(a.id)&&a.id>0&&Object.hasOwn(types,a.kind)&&['x','y','w','h'].every(k=>finite(a[k]))&&a.w>=.6&&a.h>=.6&&a.w<=d.settings.width&&a.h<=d.settings.length)&&new Set(d.items.map(a=>a.id)).size===d.items.length}
 const api={types,presets,valid,rect,intersects,clamp,generate,warnings,safeDraft};
 root.KicksPitchGeometry=api;
 if(typeof module!=='undefined')module.exports=api;
})(typeof window==='undefined'?globalThis:window);
