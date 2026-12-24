import * as T from './world-vendor/three.module.js';

// Original KICKS architecture. The supplied reference informs the camera and batching
// approach; no Tiryaq geometry, domain content, styles or application code is imported.
export function createFootballWorld({canvas,host,reduced,onProject,onSelect,onFallback,onReady}){
 const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,preserveDrawingBuffer:true,powerPreference:'high-performance'});
 renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.15;
 renderer.setClearColor(0,0);renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
 renderer.shadowMap.autoUpdate=false;
 const scene=new T.Scene(),architecture=new T.Group(),actors=new T.Group();scene.add(architecture,actors);
 const camera=new T.OrthographicCamera(-40,40,30,-30,.1,250);
 const sky=new T.HemisphereLight('#f3f8ff','#9da999',2.6),sun=new T.DirectionalLight('#fff2d7',3.2),fill=new T.DirectionalLight('#b5ceef',1.2);
 sun.position.set(-25,46,30);fill.position.set(30,15,-30);sun.castShadow=true;
 sun.shadow.mapSize.set(2048,2048);Object.assign(sun.shadow.camera,{left:-48,right:48,top:45,bottom:-45,near:1,far:120});sun.shadow.normalBias=.035;sun.shadow.bias=-.00015;sun.shadow.radius=3;
 scene.add(sky,sun,fill);
 const lights=new T.PointLight('#caff9a',35,27,2);lights.position.set(12,7,0);scene.add(lights);
 const materials={},geometries=new Set(),textures=new Set();
 const palette={gold:'#edac36',evergreen:'#15523f',leaf:'#498d49',lawn:'#6aa659',facade:'#183549',stone:'#c8d3da',paving:'#e5e9eb',trim:'#a5b4bf',roof:'#dfe5ea',navy:'#142438',metal:'#586f7b',glass:'#74919d',turf:'#ffffff',lime:'#b6ff48',white:'#f1f6f7',plant:'#3d6757',soil:'#52625c',silver:'#dfe7ea',ink:'#122434'};
 for(const [key,color] of Object.entries(palette))materials[key]=new T.MeshStandardMaterial({color,roughness:key==='silver'?.28:key==='glass'?.28:.72,metalness:key==='silver'?.5:key==='metal'?.3:key==='roof'?.12:0});
 const geo=g=>(geometries.add(g),g),boxGeo=geo(new T.BoxGeometry(1,1,1)),cylinderGeo=geo(new T.CylinderGeometry(1,1,1,24)),sphereGeo=geo(new T.SphereGeometry(1,12,8)),bodyGeo=geo(new T.CapsuleGeometry(.125,.29,3,8));
 const lightMaterial=new T.MeshBasicMaterial({color:'#f4ffd9'}),routeMaterial=new T.MeshBasicMaterial({color:'#658838'});materials.led=lightMaterial;materials.route=routeMaterial;
 const outlineMaterial=new T.MeshBasicMaterial({color:'#b6ff48',transparent:true,opacity:.7,depthWrite:false});materials.outline=outlineMaterial;
 function mesh(parent,g,m,x=0,y=0,z=0,sx=1,sy=1,sz=1,shadow=true){const o=new T.Mesh(g,m);o.position.set(x,y,z);o.scale.set(sx,sy,sz);o.castShadow=shadow;o.receiveShadow=true;parent.add(o);return o;}
 const box=(p,w,h,d,x,y,z,m=materials.stone,shadow=true)=>mesh(p,boxGeo,m,x,y,z,w,h,d,shadow);
 const cylinder=(p,r,h,x,y,z,m=materials.metal)=>mesh(p,cylinderGeo,m,x,y,z,r,h,r);
 function group(p,x=0,z=0){const g=new T.Group();g.position.set(x,0,z);p.add(g);return g;}
 function beam(p,a,b,r,m=materials.roof){const start=new T.Vector3(...a),end=new T.Vector3(...b),length=start.distanceTo(end);const item=mesh(p,cylinderGeo,m,0,0,0,r,length,r);item.position.copy(start.add(end).multiplyScalar(.5));item.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),end.sub(new T.Vector3(...a)).normalize());return item;}
 function ring(p,rx,rz,ix,iz,yOuter,yInner,m){const positions=[],indices=[],segments=96;for(let i=0;i<=segments;i++){const angle=i/segments*Math.PI*2;positions.push(Math.cos(angle)*ix,yInner,Math.sin(angle)*iz,Math.cos(angle)*rx,yOuter,Math.sin(angle)*rz);if(i<segments){const a=i*2;indices.push(a,a+3,a+1,a,a+2,a+3);}}const geometry=geo(new T.BufferGeometry());geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));geometry.setIndex(indices);geometry.computeVertexNormals();return mesh(p,geometry,m);}
 function path(p,points,r,m){const curve=new T.CatmullRomCurve3(points.map(v=>new T.Vector3(v[0],v[1],v[2])),false,'centripetal',.2);return mesh(p,geo(new T.TubeGeometry(curve,Math.max(8,points.length*10),r,6,false)),m);}
 function paving(points){for(let i=1;i<points.length;i++){const a=points[i-1],b=points[i],dx=b[0]-a[0],dz=b[1]-a[1],length=Math.hypot(dx,dz);const slab=box(architecture,2.2,.08,length+.12,(a[0]+b[0])/2,.06,(a[1]+b[1])/2,materials.paving);slab.rotation.y=Math.atan2(dx,dz);const line=box(architecture,.09,.015,length,(a[0]+b[0])/2,.115,(a[1]+b[1])/2,materials.route,false);line.rotation.y=slab.rotation.y;}}
 function ground(){const shape=new T.Shape();shape.moveTo(-32,18);shape.lineTo(-32,-16);shape.quadraticCurveTo(-32,-22,-26,-22);shape.lineTo(22,-22);shape.quadraticCurveTo(31,-22,31,-13);shape.lineTo(31,18);shape.quadraticCurveTo(31,23,25,23);shape.lineTo(-27,23);shape.quadraticCurveTo(-32,23,-32,18);
  const slab=geo(new T.ExtrudeGeometry(shape,{depth:.65,bevelEnabled:true,bevelSegments:3,steps:1,bevelSize:.35,bevelThickness:.18,curveSegments:16}));slab.rotateX(-Math.PI/2);mesh(architecture,slab,materials.stone,0,-.8,0);
  // Layered edge of the architectural model.
  mesh(architecture,slab,materials.lime,0,-1.02,0,.996,1,.994);
  mesh(architecture,slab,materials.navy,0,-1.85,0,.998,1.16,.996);
  materials.shadow=new T.ShadowMaterial({color:'#07111f',opacity:.15});
  const floor=mesh(architecture,geo(new T.PlaneGeometry(250,250)),materials.shadow,0,-2.08,0,1,1,1,false);floor.rotation.x=-Math.PI/2;
 }
 ground();
 function pitchMap(){const c=document.createElement('canvas');c.width=1024;c.height=640;const ctx=c.getContext('2d');ctx.fillStyle='#285844';ctx.fillRect(0,0,1024,640);for(let i=0;i<12;i++){ctx.fillStyle=i%2?'#308649':'#277441';ctx.fillRect(i*1024/12,0,1024/12,640);}let seed=471;for(let i=0;i<16000;i++){seed=(seed*1664525+1013904223)>>>0;const x=seed%1024;seed=(seed*1664525+1013904223)>>>0;const y=seed%640;ctx.fillStyle=i%2?'#ffffff08':'#00000009';ctx.fillRect(x,y,1,3);}ctx.strokeStyle='#e6f0dc';ctx.lineWidth=4;ctx.strokeRect(35,35,954,570);ctx.beginPath();ctx.moveTo(512,35);ctx.lineTo(512,605);ctx.moveTo(596,320);ctx.arc(512,320,84,0,Math.PI*2);ctx.stroke();ctx.strokeRect(35,166,145,308);ctx.strokeRect(844,166,145,308);ctx.strokeRect(35,242,55,156);ctx.strokeRect(934,242,55,156);ctx.fillStyle='#e6f0dc';for(const x of [140,512,884]){ctx.beginPath();ctx.arc(x,320,5,0,Math.PI*2);ctx.fill();}const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());textures.add(map);return map;}
 materials.turf.map=pitchMap();
 function pitch(p,w,d){box(p,w+.7,.18,d+.7,0,.16,0,materials.trim);box(p,w,.035,d,0,.275,0,materials.turf,false);
  for(const x of [-w/2,w/2]){const direction=Math.sign(x);for(const z of [-1,1])beam(p,[x,.3,z],[x,1.25,z],.055,materials.white);beam(p,[x,1.25,-1],[x,1.25,1],.055,materials.white);for(const z of [-1,1]){beam(p,[x,1.25,z],[x+direction*.65,.35,z],.035,materials.trim);beam(p,[x,.35,z],[x+direction*.65,.35,z],.035,materials.trim);}for(let i=0;i<=6;i++)beam(p,[x+direction*.65,.35,-1+i/3],[x,1.25,-1+i/3],.009,materials.white);}
 }
 function lightMast(p,x,z,h=6.8){cylinder(p,.055,h,x,h/2,z);box(p,1.4,.12,.3,x,h,z,materials.metal);for(let i=0;i<4;i++)box(p,.23,.08,.18,x-.51+i*.34,h+.07,z,materials.led,false);}
 function planter(x,z,w,d){box(architecture,w,.28,d,x,.14,z,materials.trim);box(architecture,w-.2,.16,d-.2,x,.34,z,materials.soil);for(let i=0;i<Math.max(2,Math.floor(w/.65));i++){const xx=x-w/2+.4+i*.65;box(architecture,.4,.27,d-.3,xx,.48,z,materials.plant);}}
 function sign(p,text,w,h,x,y,z){const c=document.createElement('canvas');c.width=1024;c.height=256;const ctx=c.getContext('2d');ctx.fillStyle='#142438';ctx.fillRect(0,0,1024,256);ctx.fillStyle='#b6ff48';ctx.font='800 155px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(text,512,132);const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;textures.add(map);const m=new T.MeshBasicMaterial({map});materials['sign'+text]=m;return mesh(p,geo(new T.PlaneGeometry(w,h)),m,x,y,z,1,1,1,false);}
 const layout={teams:[-18,11],challenges:[-17,-11],tournaments:[13,1]};
 const locations={},animatedPlayers=[],highlights={},anchors={};
 function player(parent,x,z,kit,phase){const p=group(parent,x,z);p.position.y=.3;const g=group(p);mesh(g,bodyGeo,kit,0,.64,0,1,1,1,false);mesh(g,sphereGeo,materials.silver,0,1.04,0,.125,.14,.125,false);for(const side of [-1,1]){beam(g,[side*.075,.12,0],[side*.07,.51,0],.045,materials.navy);beam(g,[side*.17,.55,0],[side*.16,.79,0],.036,kit);}g.traverse(o=>o.castShadow=false);animatedPlayers.push({node:p,x,z,phase});return p;}
 function training(){const [x,z]=layout.teams,g=group(architecture,x,z);locations.teams=g;pitch(g,17,9.7);
  box(g,18,1.45,2.8,0,.9,-7.1,materials.navy);box(g,18.8,.16,3.9,0,1.75,-6.8,materials.roof);
  for(let i=0;i<12;i++){box(g,1.25,1.08,.04,-8.1+i*1.47,.94,-5.67,materials.glass);box(g,.055,1.17,.12,-8.8+i*1.47,.94,-5.58,materials.metal);}
  sign(g,'KICKS / CLUB',6,.7,0,1.0,-5.52);for(const xx of [-8.8,8.8])lightMast(g,xx,5.2,6);
  for(const xx of [-5,-2,1,4])box(g,1.8,.35,.6,xx,.37,6.1,materials.navy);
  const a=group(actors,x,z);for(const [i,pos]of [[-6,0],[-2.6,-2.7],[-2.6,2.7],[1.5,0],[5.6,0]].entries())player(a,pos[0],pos[1],i===4?materials.lime:materials.navy,i*.12);
  const rim=box(a,18.5,.02,10.9,0,.015,0,outlineMaterial,false);rim.visible=false;highlights.teams=rim;anchors.teams=new T.Vector3(x,.25,z);
 }
 function arena(){const [x,z]=layout.challenges,g=group(architecture,x,z);locations.challenges=g;pitch(g,17,9.7);
  for(const side of [-1,1]){for(let row=0;row<3;row++)box(g,17,.36,1,0,.3+row*.33,side*(5.8+row*.65),row===1?materials.navy:materials.trim);box(g,18,.15,2.8,0,3.0,side*7.1,materials.roof);for(const xx of [-8,-4,0,4,8])beam(g,[xx,.25,side*7.7],[xx,3,side*7.5],.055,materials.metal);}
  for(const xx of [-9.5,9.5])for(const zz of [-5.8,5.8])lightMast(g,xx,zz,7.1);
  sign(g,'VS',3.1,1.5,0,3.6,-7.65);
  const a=group(actors,x,z);for(const side of [-1,1])for(const [i,p]of [[-6,0],[-3.4,-2.7],[-3.4,2.7],[-.9,-1.8],[-.9,1.8]].entries())player(a,side*p[0],p[1],side===-1?materials.white:materials.lime,.1+i*.09);
  const rim=box(a,18.5,.02,10.9,0,.015,0,outlineMaterial,false);rim.visible=false;highlights.challenges=rim;anchors.challenges=new T.Vector3(x,.25,z);
 }
 let cup,bracketLines;
 function stadium(){const [x,z]=layout.tournaments,g=group(architecture,x,z);locations.tournaments=g;pitch(g,17.5,10.8);
  ring(g,15.1,10.7,9.4,6.1,.2,.2,materials.navy);
  for(let row=0;row<9;row++){const t=row/9;ring(g,10.4+t*3.6,6.4+t*3.4,10+t*3.6,6.05+t*3.4,.7+row*.34,.7+row*.34,row%3===0?materials.lime:materials.navy);}
  ring(g,14.5,10.8,14.05,10.3,4.05,4.05,materials.metal);
  // Glazed drum and swept vertical fins. Leave the central gate open.
  for(let i=0;i<96;i++){
   const a=i*Math.PI/48,xx=Math.cos(a),zz=Math.sin(a);
   if(zz>0&&Math.abs(xx)<.2)continue;
   const glass=box(g,1.04,4.1,.18,xx*14.38,2.15,zz*10.54,materials.facade);
   glass.rotation.y=Math.atan2(10.54*xx,14.38*zz);
   const top=a+.095;
   beam(g,[xx*14.65,.14,zz*10.86],[Math.cos(top)*15.18,4.43,Math.sin(top)*11.27],.105,materials.roof);
   if(i%3===0)beam(g,[xx*14.65,.14,zz*10.86],[Math.cos(a-.04)*15.18,4.43,Math.sin(a-.04)*11.27],.06,materials.roof);
  }
  for(const y of [1.05,3.8])ring(g,15.2,11.32,14.2,10.35,y,y+.03,materials.lime);
  for(let i=0;i<32;i++){
   const a=i*Math.PI/16;
   for(let row=0;row<8;row++){
    const stair=box(g,.24,.09,.46,Math.cos(a)*(10.2+row*.4),.76+row*.34,Math.sin(a)*(6.22+row*.378),materials.stone);
    stair.rotation.y=Math.PI/2-a;
   }
  }
  ring(g,15.5,11.5,12.0,8.0,4.45,4.72,materials.roof);ring(g,15.52,11.52,15.38,11.38,4.46,4.46,materials.metal);ring(g,12.06,8.06,11.96,7.96,4.73,4.73,materials.led);
  // A finely ribbed cantilever canopy and open bowl keep the pitch visible.
  for(let i=0;i<48;i++){const a=i/48*Math.PI*2;beam(g,[Math.cos(a)*15.4,4.48,Math.sin(a)*11.4],[Math.cos(a)*12,4.78,Math.sin(a)*8],.026,materials.trim);}
  box(g,6.7,1.26,.35,0,2.8,11.36,materials.navy);
  sign(g,'KICKS',6.5,1.15,0,2.8,11.55);
  for(let i=-3;i<=3;i++)box(g,.55,1.8,.09,i*.65,1.16,11.44,materials.glass);
  box(g,7.2,.16,1.65,0,2.14,11.97,materials.lime);
  box(g,4.6,2.1,1.4,0,1.2,10.7,materials.navy);for(const xx of [-2.7,2.7])box(g,.22,2.3,1,xx,1.2,11.2,materials.roof);
  const plaza=group(architecture,x,z+15);cylinder(plaza,3.2,.13,0,.12,0,materials.trim);cylinder(plaza,2.5,.12,0,.24,0,materials.paving);cylinder(plaza,1.6,.55,0,.56,0,materials.navy);cylinder(plaza,1.3,.08,0,.88,0,materials.lime);
  cup=group(actors,x,z+15);cup.position.y=.93;cylinder(cup,.57,.14,0,.08,0,materials.silver);cylinder(cup,.14,.9,0,.59,0,materials.silver);
  const points=[new T.Vector2(.13,0),new T.Vector2(.23,.1),new T.Vector2(.55,.5),new T.Vector2(.72,1.1),new T.Vector2(.75,1.45)];const bowl=geo(new T.LatheGeometry(points,32));const cupMaterial=materials.gold.clone();cupMaterial.side=T.DoubleSide;materials.cup=cupMaterial;mesh(cup,bowl,cupMaterial,0,1.02,0);
  const handleGeo=geo(new T.TorusGeometry(.48,.065,8,28,Math.PI*1.55));for(const side of [-1,1]){const h=mesh(cup,handleGeo,materials.gold,side*.67,1.82,0);h.rotation.z=side>0?-Math.PI*.78:Math.PI*.22;}
  const screen=group(architecture,x+8.4,z+15);box(screen,3.7,.28,1.8,0,.14,0,materials.navy);for(const xx of [-1.1,1.1])beam(screen,[xx,.25,0],[xx,3.6,0],.05,materials.metal);box(screen,4,2.6,.16,0,3.0,0,materials.navy);
  // The bracket is an architectural illustration, never a fabricated live fixture.
  bracketLines=new T.Group();screen.add(bracketLines);for(const side of [-1,1]){path(bracketLines,[[side*1.6,3.85,.1],[side*.95,3.85,.1],[side*.95,3.1,.1],[side*.3,3.1,.1]],.022,materials.led);path(bracketLines,[[side*1.6,2.35,.1],[side*.95,2.35,.1],[side*.95,3.1,.1]],.022,materials.led);}
  const a=group(actors,x,z);highlights.tournaments=ring(a,15.85,11.85,15.72,11.72,.17,.17,outlineMaterial);highlights.tournaments.visible=false;anchors.tournaments=new T.Vector3(x,.25,z);
 }
 training();arena();stadium();
 paving([[-28,20],[-5,20],[-5,11],[-9,11]]);paving([[-5,11],[-5,-11],[-8,-11]]);paving([[-5,-11],[.5,-11],[.5,16],[13,16]]);
 // Plant groups use shared geometry so the existing instancing pass batches the canopy.
 const crown=geo(new T.IcosahedronGeometry(1,1));
 function garden(x,z,w,d,count){
  planter(x,z,w,d);
  const vertical=d>w;
  for(let i=0;i<count;i++){
   const offset=((i+.5)/count-.5)*Math.max(w,d);
   const tx=x+(vertical?0:offset),tz=z+(vertical?offset:0),r=.71+.32*Math.sin(i*17+x)**2;
   cylinder(architecture,.11,1.65,tx,1.1,tz,materials.soil);
   const tree=mesh(architecture,crown,i%3?materials.evergreen:materials.leaf,tx,1.4+r,tz,r,1.3*r,r);
   tree.rotation.y=i;
  }
 }
 for(const bed of [[-30,0,1.9,33,12],[-17,-20.5,21,1.6,8],[-18,21.3,16,1.65,6],[-16,.3,18,1.5,6],[-7,8,1.45,12,4],[29,3,1.55,24,9],[3,21,10,1.6,4],[21,20,9,1.8,3],[0,-19.8,10,1.8,4],[25,-14,1.8,7,3]])garden(...bed);
 // Training centre solar panels, fascia and dugouts.
 const club=locations.teams;
 for(let i=-5;i<=5;i++)for(const z of [-7.6,-6.15])box(club,1.44,.09,1.25,i*1.58,1.88,z,materials.facade);
 box(club,18.8,.13,.12,0,1.69,-4.82,materials.lime);
 for(const side of [-1,1]){
  const stand=locations.challenges;
  box(stand,18,.18,.13,0,2.98,side*5.7,materials.lime);
  for(let i=-7;i<=7;i++)box(stand,.05,.06,2.7,i*1.2,3.09,side*7.1,materials.trim);
  for(let i=-8;i<=8;i++)box(stand,.86,.33,.45,i,1.24,side*7.15,i%3?materials.navy:materials.lime);
 }
 // A small paved arrival court and marked parking behind the stadium.
 box(architecture,16,.08,6.4,14,.075,-16.4,materials.facade);
 for(let i=0;i<=10;i++)box(architecture,.065,.02,3.4,6.6+i*1.48,.13,-17.75,materials.white);
 for(const i of [0,1,4,6,7,9]){
  const x=7.34+i*1.48,m=[materials.white,materials.metal,materials.lime][i%3];
  box(architecture,1.09,.49,2.56,x,.46,-17.68,m);
  box(architecture,.98,.36,1.64,x,.82,-17.68,materials.facade);
  box(architecture,.96,.055,1.16,x,1.02,-17.65,m);
 }
 for(let i=0;i<7;i++)box(architecture,.22,.015,1.5,1.8+i*.5,.135,16,materials.white,false);
 // Central club plaza: a quiet KICKS slash ties the three routes together.
 const plaza=group(architecture,-4,2);const slash=box(plaza,1.0,.04,7.3,0,.15,0,materials.navy,false);slash.rotation.y=.35;
 for(const [x,z]of [[-27,19],[-5,18],[-4,-18],[28,18],[27,-16]]){cylinder(architecture,.045,2,x,1,z);box(architecture,.18,.1,.3,x,2,z,materials.led,false);}
 // Batch static architecture by shared geometry and material, before first render.
 architecture.updateMatrixWorld(true);const batches=new Map();architecture.traverse(o=>{if(o.isMesh&&!o.material.transparent&&!o.material.map){const key=o.geometry.uuid+'/'+o.material.uuid;if(!batches.has(key))batches.set(key,[]);batches.get(key).push(o);}});
 for(const items of batches.values()){if(items.length<3)continue;const batch=new T.InstancedMesh(items[0].geometry,items[0].material,items.length);items.forEach((o,i)=>{batch.setMatrixAt(i,o.matrixWorld);o.removeFromParent();});batch.castShadow=true;batch.receiveShadow=true;batch.computeBoundingSphere();architecture.add(batch);}
 const hits=[];for(const key of ['teams','challenges','tournaments']){const [x,z]=layout[key],m=new T.MeshBasicMaterial({transparent:true,opacity:0,depthWrite:false,colorWrite:false});materials['hit'+key]=m;const hit=mesh(scene,boxGeo,m,x,1,z,key==='tournaments'?30:20,9,key==='tournaments'?23:17,false);hit.userData.place=key;hits.push(hit);}
 let width=1,height=1,visible=false,dead=false,dark=false,selected='overview',frame=0,animationStart=0,animating=false,first=true;
 let pixelRatio=1.6,totalFrames=0,renderCost=0,costSamples=0,lastPaint=0,slowFrames=0,qualityLimit=1.6;
 const state={center:new T.Vector3(0,0,0),span:37,angle:.56,elevation:.68};let from={...state,center:state.center.clone()},target={...state,center:state.center.clone()};
 const small=()=>host.clientWidth<650;
 const shots={overview:{center:[0,0,1],span:42,angle:.58,elevation:.72},teams:{center:[...layout.teams],span:18.5,angle:.48,elevation:.81},challenges:{center:[...layout.challenges],span:19.5,angle:.75,elevation:.75},tournaments:{center:[layout.tournaments[0],layout.tournaments[1]+2.4],span:25,angle:.52,elevation:.68}};
 function project(){const points={};for(const [key,anchor]of Object.entries(anchors)){const projected=anchor.clone().project(camera);points[key]={x:(projected.x*.5+.5)*width,y:(-projected.y*.5+.5)*height};}onProject(points);}
 function cameraUpdate(){const distance=85;camera.position.set(state.center.x+Math.sin(state.angle)*distance,state.elevation*distance,state.center.z+Math.cos(state.angle)*distance);camera.lookAt(state.center);const aspect=width/height;const half=Math.max(state.span/aspect,state.span*.6)*(small()?1.04:1);camera.left=-half*aspect;camera.right=half*aspect;camera.top=half;camera.bottom=-half;camera.updateProjectionMatrix();camera.updateMatrixWorld();}
 function resize(){width=Math.max(1,host.clientWidth);height=Math.max(1,host.clientHeight);pixelRatio=Math.min(Math.max(1.35,devicePixelRatio||1),small()?1.35:qualityLimit,qualityLimit);renderer.setPixelRatio(pixelRatio);renderer.setSize(width,height,false);sun.shadow.mapSize.set(small()?1024:2048,small()?1024:2048);renderer.shadowMap.needsUpdate=true;cameraUpdate();wake();}
 function setTheme(value){dark=value;
  const themeStyle=getComputedStyle(host);
  const colors={};
  for(const key of ['stone','paving','trim','roof','navy','metal','glass','plant','soil'])colors[key]=themeStyle.getPropertyValue('--color-world-'+key).trim()||palette[key];
  for(const key of ['stone','paving','trim','roof','navy','metal','glass','plant','soil'])materials[key].color.set(colors[key]);
  sky.color.set(dark?'#c8dfff':'#f3f8ff');sky.groundColor.set(dark?'#132931':'#9da999');sky.intensity=dark?1.5:2.6;sun.color.set(dark?'#d5e7ff':'#fff2d7');sun.intensity=dark?2.4:3.2;fill.intensity=dark?1.9:1.2;lights.intensity=dark?110:0;
  materials.shadow.opacity=dark?.3:.15;renderer.toneMappingExposure=dark?1.05:1.03;renderer.shadowMap.needsUpdate=true;wake();
 }
 function select(key,immediate=false){if(!shots[key])return;selected=key;const shot=shots[key];from={...state,center:state.center.clone()};const c=shot.center;target={span:shot.span,angle:shot.angle,elevation:shot.elevation,center:new T.Vector3(c[0],0,c.length===3?c[2]:c[1])};
  for(const [name,outline]of Object.entries(highlights))outline.visible=name===key;
  animationStart=performance.now();animating=!reduced&&!immediate;
  if(!animating){state.center.copy(target.center);state.span=target.span;state.angle=target.angle;state.elevation=target.elevation;settleActors(1);}
  wake();
 }
 function settleActors(t){for(const p of animatedPlayers){const isHere=p.node.parent.position.x===layout[selected]?.[0]&&p.node.parent.position.z===layout[selected]?.[1];const delay=Math.max(0,Math.min(1,(t-p.phase*.35)/.6));const ease=1-Math.pow(1-delay,3);p.node.position.x=p.x+(isHere&&!reduced?(1-ease)*-3.6:0);p.node.position.z=p.z+(isHere&&!reduced?(1-ease)*Math.sign(p.z||1)*.8:0);}cup.scale.setScalar(selected==='tournaments'&&!reduced?.88+t*.12:1);}
 function draw(now){frame=0;if(dead||!visible||document.hidden)return;if(animating&&now-lastPaint<16){frame=requestAnimationFrame(draw);return;}lastPaint=now;const t=animating?Math.min(1,(now-animationStart)/1250):1,ease=t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2;
  if(animating){state.center.lerpVectors(from.center,target.center,ease);for(const key of ['span','angle','elevation'])state[key]=T.MathUtils.lerp(from[key],target[key],ease);settleActors(t);if(t===1)animating=false;}
  cameraUpdate();const start=performance.now();renderer.render(scene,camera);if(first){first=false;onReady?.();}const cost=performance.now()-start;totalFrames++;if(totalFrames>3){renderCost+=cost;costSamples++;if(cost>24)slowFrames++;if(slowFrames>8&&qualityLimit>1){qualityLimit=1;resize();}}project();
  host.dataset.render=animating?'moving':'idle';host.dataset.frames=String(totalFrames);host.dataset.drawCalls=String(renderer.info.render.calls);host.dataset.triangles=String(renderer.info.render.triangles);host.dataset.pixelRatio=String(pixelRatio);host.dataset.renderMs=(costSamples?renderCost/costSamples:0).toFixed(2);
  if(animating)frame=requestAnimationFrame(draw);
 }
 function wake(){if(!dead&&visible&&!frame)frame=requestAnimationFrame(draw);}
 function setVisible(value){visible=value;if(!value){cancelAnimationFrame(frame);frame=0;host.dataset.render='suspended';}else{if(animating&&performance.now()-animationStart>1250){state.center.copy(target.center);for(const k of ['span','angle','elevation'])state[k]=target[k];animating=false;settleActors(1);}wake();}}
 const resizeObserver=new ResizeObserver(resize);resizeObserver.observe(host);
 const ray=new T.Raycaster(),pointer=new T.Vector2();let down;
 function pick(event){const r=canvas.getBoundingClientRect();pointer.set((event.clientX-r.left)/r.width*2-1,-(event.clientY-r.top)/r.height*2+1);ray.setFromCamera(pointer,camera);return ray.intersectObjects(hits)[0]?.object.userData.place;}
 function pointerDown(event){if(event.button===0)down={x:event.clientX,y:event.clientY};}
 function pointerUp(event){if(down&&Math.hypot(down.x-event.clientX,down.y-event.clientY)<7){const key=pick(event);if(key)onSelect(key);}down=null;}
 const pointerCancel=()=>{down=null;};const pointerMove=event=>{if(event.pointerType==='mouse')canvas.style.cursor=pick(event)?'pointer':'default';};
 canvas.addEventListener('pointerdown',pointerDown,{passive:true});canvas.addEventListener('pointerup',pointerUp,{passive:true});canvas.addEventListener('pointercancel',pointerCancel,{passive:true});canvas.addEventListener('pointermove',pointerMove,{passive:true});
 const contextLost=event=>{event.preventDefault();setVisible(false);onFallback();};canvas.addEventListener('webglcontextlost',contextLost);
 resize();setTheme(document.documentElement.dataset.theme==='dark');select('overview',true);renderer.shadowMap.needsUpdate=true;
 return {select,setTheme,setVisible,reproject:()=>{if(visible){cameraUpdate();project();}},setReduced(value){reduced=value;if(reduced)select(selected,true);},dispose(){if(dead)return;dead=true;cancelAnimationFrame(frame);resizeObserver.disconnect();for(const [name,fn]of [['pointerdown',pointerDown],['pointerup',pointerUp],['pointercancel',pointerCancel],['pointermove',pointerMove],['webglcontextlost',contextLost]])canvas.removeEventListener(name,fn);for(const g of geometries)g.dispose();for(const m of Object.values(materials))m.dispose();for(const texture of textures)texture.dispose();sun.shadow.map?.dispose();renderer.dispose();renderer.forceContextLoss();scene.clear();}};
}
