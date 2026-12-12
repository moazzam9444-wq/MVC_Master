/* Same local MapLibre runtime/style provider as the footer; no footer scene coupling. */
let library;
async function load(){
  for(const [key,href]of [['maplibre-style','/vendor/maplibre/maplibre-gl.css'],['field-map-style','/css/field-map.css']])if(!document.querySelector(`[data-${key}]`)){const link=document.createElement('link');link.rel='stylesheet';link.href=href;link.setAttribute('data-'+key,'');document.head.append(link);}
  if(!library)library=import('/vendor/maplibre/maplibre-gl.mjs').catch(e=>{library=null;throw e;});
  const gl=await library;gl.setWorkerUrl('/vendor/maplibre/maplibre-gl-worker.mjs');return gl;
}
export async function create(canvas,{coordinates,editable=false,onSelect=()=>{},signal}={}){
  const gl=await load();if(signal?.aborted)throw new DOMException('Closed','AbortError');
  const map=new gl.Map({container:canvas,style:'https://tiles.openfreemap.org/styles/bright',center:coordinates?[coordinates.longitude,coordinates.latitude]:[35.93,31.95],zoom:coordinates?16:7,pitch:0,maxPitch:0,scrollZoom:false,cooperativeGestures:true});
  map.addControl(new gl.NavigationControl({showCompass:false}),'top-right');
  let marker,disposed=false,timer;
  const resize=new ResizeObserver(()=>{if(!disposed)map.resize();});resize.observe(canvas);
  function set(latitude,longitude,pan=false){
    if(disposed)return;
    if(!marker){const pin=document.createElement('button');pin.type='button';pin.className='field-map-pin';pin.setAttribute('aria-label',editable?'Field location. Arrow keys move the pin.':'Field location');
      marker=new gl.Marker({element:pin,draggable:editable}).setLngLat([longitude,latitude]).addTo(map);
      marker.on('dragend',()=>{const p=marker.getLngLat();onSelect(p.lat,p.lng);});
      if(editable)pin.onkeydown=e=>{const d={ArrowUp:[0,.00005],ArrowDown:[0,-.00005],ArrowLeft:[-.00005,0],ArrowRight:[.00005,0]}[e.key];if(!d)return;e.preventDefault();e.stopPropagation();const p=marker.getLngLat(),a=Math.max(-90,Math.min(90,p.lat+d[1])),b=((p.lng+d[0]+540)%360)-180;set(a,b,true);onSelect(a,b);};
    }
    marker.setLngLat([longitude,latitude]);if(pan)map.jumpTo({center:[longitude,latitude],zoom:Math.max(16,map.getZoom())});
  }
  function remove(){if(disposed)return;disposed=true;clearTimeout(timer);resize.disconnect();signal?.removeEventListener('abort',abort);map.remove();}
  let rejectReady;
  function abort(){remove();rejectReady?.(new DOMException('Closed','AbortError'));}
  signal?.addEventListener('abort',abort,{once:true});
  try{await new Promise((resolve,reject)=>{rejectReady=reject;timer=setTimeout(()=>reject(Error('Map tiles unavailable. Enter coordinates manually.')),15000);map.once('load',()=>{clearTimeout(timer);resolve();});map.on('webglcontextlost',()=>reject(Error('Map unavailable. Enter coordinates manually.')));});}
  catch(error){remove();throw error;}
  if(coordinates)set(coordinates.latitude,coordinates.longitude);
  if(editable)map.on('click',event=>{set(event.lngLat.lat,event.lngLat.lng);onSelect(event.lngLat.lat,event.lngLat.lng);});
  return {set,remove,resize:()=>map.resize()};
}
