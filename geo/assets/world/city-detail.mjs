import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {createRiggedCyclist} from './rigged-cyclist.mjs';

// Original, repeatable street-scale materials. The mapped footprint never
// changes; window rhythms and finishes are illustrative, not survey data.
export function hashString(s){let h=2166136261;for(const c of String(s)){h^=c.charCodeAt(0);h=Math.imul(h,16777619);}return h>>>0;}
export function randomFrom(seed){return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};}
function texture(draw,seed=12){
 const c=document.createElement('canvas');c.width=c.height=256;
 const x=c.getContext('2d');draw(x,randomFrom(seed));
 const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=4;return t;
}
const material=(map,extra={})=>new THREE.MeshStandardMaterial({map,roughness:.92,...extra});
function noise(x,r,n,opacity=.13){
 for(let i=0;i<n;i++){const a=r(),b=r();x.fillStyle=r()<.5?'rgba(0,0,0,'+opacity+')':'rgba(255,255,255,'+opacity+')';x.fillRect(a*256,b*256,.5+r()*2,.5+r()*2);}
}
// City palette: warm masonry, deep blue-green glazing, slate roofs, sage
// vegetation and cool road surfaces. Deliberately matte and graphic, not
// photographic. Textures are small, original reusable architectural modules.
const PALETTES={
 red:['#bc7764','#a85f50','#f1d0ad','#854f48','#314c50'],
 brown:['#c39a72','#ae835e','#f2d9b8','#8a6957','#314c50'],
 stone:['#c3c0ab','#b0aa95','#e6e1cc','#8d8777','#3d585d'],
 render:['#e4d7b9','#d0bfa1','#fff1d2','#ad9a81','#3d585d'],
 modern:['#9eafb0','#82989b','#d3dfd8','#627b80','#28474e'],
 teal:['#8fae9f','#719286','#d9e3ce','#5d796e','#2f494b']
};
function wallTexture(style,mode='window'){
 const [base,brick,trim,shade,glass]=PALETTES[style];
 return texture((x,r)=>{
  x.fillStyle=base;x.fillRect(0,0,256,256);
  if(style==='red'||style==='brown'){
   for(let j=0;j<12;j++){x.fillStyle=brick;x.fillRect(0,j*22,256,1);
    for(let i=-1;i<6;i++){x.fillStyle=brick;x.fillRect(i*52+(j%2)*26,j*22,1,22);}}
  }else if(style==='stone'){
   x.fillStyle=brick;for(let j=0;j<6;j++)x.fillRect(0,j*43,256,1.4);
  }else if(style==='modern'){
   x.fillStyle=brick;x.fillRect(0,0,4,256);x.fillRect(0,0,256,5);
  }
  // Strong silhouette lines and small recesses make the windows legible at
  // cycling distance, without adding meshes for thousands of panes.
  const rect=(a,b,w,h,c)=>{x.fillStyle=c;x.fillRect(a,b,w,h);};
  if(mode==='shop'){
   rect(8,28,240,200,shade);rect(12,33,232,185,trim);
   rect(18,44,220,35,style==='red'?'#53776e':'#647f85');
   rect(22,86,212,122,glass);rect(26,90,80,113,'#779a9e');rect(112,90,118,113,'#547679');
   rect(109,86,7,122,trim);rect(185,86,5,122,trim);
   rect(22,210,212,9,shade);
   rect(8,224,240,10,trim);
  }else if(mode==='door'){
   rect(0,221,256,35,shade);rect(83,51,90,205,shade);rect(89,47,78,209,trim);
   rect(96,60,64,196,style==='red'?'#476f68':'#50636b');rect(102,68,52,55,glass);
   rect(102,135,52,52,'#6c8c84');rect(102,194,52,49,'#6c8c84');rect(146,172,5,5,'#e6c376');
   rect(81,43,94,8,trim);
  }else{
   const modern=style==='modern',w=modern?176:style==='teal'?120:92,left=(256-w)/2,top=modern?41:46,bt=modern?208:198;
   rect(left-8,top-5,w+16,bt-top+13,shade);
   rect(left-4,top-2,w+8,bt-top+4,trim);
   rect(left+3,top+4,w-6,bt-top-8,glass);
   rect(left+7,top+8,(w-14)*.45,bt-top-18,'#77969a');
   rect(left+7,top+8,w-14,12,'#9bb2ad');
   rect(126,top,5,bt-top,trim);rect(left,top+(modern?76:65),w,5,trim);
   if(!modern){rect(left-10,top-8,w+20,7,trim);rect(left-11,bt,w+22,7,trim);}
  }
  rect(0,247,256,9,shade);rect(0,247,256,3,trim);
 },hashString(style+mode));
}
export function createCityMaterials(){
 const out={};
 for(const style of Object.keys(PALETTES)){
  out['facade-'+style]=material(wallTexture(style));
  out['entry-'+style]=material(wallTexture(style,'door'));
  out['shop-'+style]=material(wallTexture(style,'shop'));
 }
 const flat=(color,extra={})=>new THREE.MeshStandardMaterial({color,roughness:.96,...extra});
 const pavement=texture(x=>{x.fillStyle='#c4c1ad';x.fillRect(0,0,256,256);x.fillStyle='#b7b4a1';for(let i=0;i<4;i++){x.fillRect(0,i*64,256,1.4);for(let j=-1;j<5;j++)x.fillRect(j*64+(i%2)*32,i*64,1.3,64);}});
 const slate=texture(x=>{x.fillStyle='#596c73';x.fillRect(0,0,256,256);x.fillStyle='#4b6067';for(let i=0;i<8;i++){x.fillRect(0,i*32,256,1);for(let j=-1;j<7;j++)x.fillRect(j*48+(i%2)*24,i*32,1,32);}});
 Object.assign(out,{asphalt:flat(0x52666e),paving:material(pavement),slate:material(slate),roofwarm:flat(0x826b63),grass:flat(0x8eaa76),cycle:flat(0x72998c),blank:flat(0xb7b5a4),curb:flat(0xe4deca),mark:flat(0xf4e8cc),steel:flat(0x788b91),lamp:flat(0x425d62),lampglass:flat(0xffe6b3),trunk:flat(0x8b6a51),leaf:flat(0x85a76f,{flatShading:true}),leaf2:flat(0x6a925e,{flatShading:true}),water:flat(0x659aa3),wall:flat(0xa6a99a),cornice:flat(0xc9c1ac),gable:flat(0xffffff,{vertexColors:true})});
 return out;
}
export function facadeStyle(f){
 const t=f.tags||{},seed=hashString(f.sourceId||f.id);
 if(['industrial','warehouse','garage','garages','shed','roof','service'].includes(t.building))return 'blank';
 if(['commercial','office','university','college','school','retail'].includes(t.building))return ['stone','modern','modern','teal'][seed%4];
 return ['red','red','brown','stone','render','teal'][seed%6];
}
export function worldUV(g,scale=.48){if(!g)return g;const p=g.attributes.position,u=g.attributes.uv;for(let i=0;i<p.count;i++)u.setXY(i,p.getX(i)*scale,-p.getZ(i)*scale);return g;}
// Quads share procedural UVs. One pattern = one architectural bay and floor.
// Use separate lower-floor entry texture without creating per-window geometry.
export function facadeGeometry(points,base,height,style,{shop=false}={}){
 const wall=[],entry=[],wallUV=[],entryUV=[];
 let signed=0;for(let i=1;i<points.length;i++)signed+=points[i-1][0]*points[i][1]-points[i][0]*points[i-1][1];
 const ground=height>=5.6&&style!=='blank'?Math.min(3.2,height*.42):0;
 const push=(p,uv,a,b,lo,hi,ru,rv)=>{
  if(hi-lo<.05)return;
  const aa=[a[0],base+lo,-a[1]],bb=[b[0],base+lo,-b[1]],cc=[b[0],base+hi,-b[1]],dd=[a[0],base+hi,-a[1]];
  const v=[aa,bb,cc,aa,cc,dd],tc=[[0,0],[ru,0],[ru,rv],[0,0],[ru,rv],[0,rv]];
  for(const i of signed>=0?[0,1,2,3,4,5]:[0,2,1,3,5,4]){p.push(...v[i]);uv.push(...tc[i]);}
 };
 for(let i=1;i<points.length;i++){
  const a=points[i-1],b=points[i],len=Math.hypot(b[0]-a[0],b[1]-a[1]);if(len<.08)continue;
  const bays=Math.max(1,Math.round(len/(style==='modern'?3.4:2.65))),floors=Math.max(1,Math.round((height-ground)/3.12));
  if(ground){
   // A single entrance on the longest frontage; other ground-floor bays
   // use the same glazed rhythm as the upper storeys instead of repeated doors.
   const longest=Math.max(...points.slice(1).map((q,j)=>Math.hypot(q[0]-points[j][0],q[1]-points[j][1])));
   if(shop&&len>=longest-.01)push(entry,entryUV,a,b,0,ground,bays,1);
   else if(len>=longest-.01&&bays>1){const j=Math.floor((bays-1)/2),at=f=>[a[0]+(b[0]-a[0])*f/bays,a[1]+(b[1]-a[1])*f/bays];if(j>0)push(wall,wallUV,a,at(j),0,ground,j,1);push(entry,entryUV,at(j),at(j+1),0,ground,1,1);if(j+1<bays)push(wall,wallUV,at(j+1),b,0,ground,bays-j-1,1);}
   else push(wall,wallUV,a,b,0,ground,bays,1);
  }
  push(wall,wallUV,a,b,ground,height,bays,floors);
 }
 const mesh=(pos,uv)=>{if(!pos.length)return null;const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.computeVertexNormals();return g;};
 return {wall:mesh(wall,wallUV),entry:mesh(entry,entryUV)};
}
// Roofs: rectangular residential footprints receive low pitched roofs,
// all other footprints retain their actual outline and flat/parapet finish.
export function roofDesign(f,height,style){
 const p=f.coords.slice(0,-1),t=f.tags||{};
 if(p.length!==4||style==='modern'||style==='teal'||style==='blank'||height>14||
  ['university','college','office','commercial','retail','school','apartments'].includes(t.building))return null;
 const lengths=p.map((q,i)=>Math.hypot(q[0]-p[(i+1)%4][0],q[1]-p[(i+1)%4][1]));
 if(Math.min(...lengths)<3||Math.max(...lengths)>32||Math.abs(lengths[0]-lengths[2])>1.3||Math.abs(lengths[1]-lengths[3])>1.3)return null;
 const ab=p[1].map((v,i)=>v-p[0][i]),bc=p[2].map((v,i)=>v-p[1][i]);
 if(Math.abs((ab[0]*bc[0]+ab[1]*bc[1])/(lengths[0]*lengths[1]))>.15)return null;
 const q=lengths[0]>=lengths[1]?p:[p[1],p[2],p[3],p[0]];
 const rise=Math.min(2.5,Math.min(...lengths)*.29,height*.26);
 return {q,rise,eaves:height-rise};
}
export function pitchedRoof(design,base,style){
 const {q:[a,b,c,d],rise,eaves}=design,lo=base+eaves,hi=lo+rise;
 const A=[a[0],lo,-a[1]],B=[b[0],lo,-b[1]],C=[c[0],lo,-c[1]],D=[d[0],lo,-d[1]];
 const E=[(a[0]+d[0])/2,hi,-(a[1]+d[1])/2],F=[(b[0]+c[0])/2,hi,-(b[1]+c[1])/2];
 const roof=[],gable=[];
 const tri=(arr,u,v,w,up=false)=>{const n=new THREE.Vector3(...v).sub(new THREE.Vector3(...u)).cross(new THREE.Vector3(...w).sub(new THREE.Vector3(...u)));arr.push(...u,...(up&&n.y<0?w:v),...(up&&n.y<0?v:w));};
 tri(roof,A,B,F,true);tri(roof,A,F,E,true);tri(roof,D,E,F,true);tri(roof,D,F,C,true);
 // Outward ends use polygon winding; double sided roof cap is not needed.
 const sign=(b[0]-a[0])*(c[1]-b[1])-(b[1]-a[1])*(c[0]-b[0]);
 if(sign>0){tri(gable,A,E,D);tri(gable,B,C,F);}else{tri(gable,A,D,E);tri(gable,B,F,C);}
 const geom=arr=>{const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(arr,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(new Float32Array(arr.length/3*2),2));g.computeVertexNormals();return worldUV(g,.34);};
 const g=geom(gable),c0=new THREE.Color(PALETTES[style]?.[0]||'#b7b5a4');const colors=[];for(let i=0;i<g.attributes.position.count;i++)colors.push(c0.r,c0.g,c0.b);g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));return {roof:geom(roof),gable:g};
}
const LANDMARKS={'way/310375422':'Rathdown House','way/294345896':'Linenhall','way/32866856':'Bolton Street','way/491225681':'Aungier Street'};
export function landmarkPanel(f,base){
 const label=LANDMARKS[f.sourceId||f.id];if(!label)return null;
 const points=f.coords;let edge=null;
 for(let i=1;i<points.length;i++){const a=points[i-1],b=points[i],len=Math.hypot(b[0]-a[0],b[1]-a[1]);if(!edge||len>edge.len)edge={a,b,len};}
 if(!edge||edge.len<2)return null;
 const {a,b,len}=edge,w=Math.min(5.5,len*.7),h=.74;
 let area=0;for(let i=1;i<points.length;i++)area+=points[i-1][0]*points[i][1]-points[i][0]*points[i-1][1];
 const ux=(b[0]-a[0])/len,un=(b[1]-a[1])/len,s=area>=0?1:-1,ox=un*s*.035,on=-ux*s*.035;
 const x=(a[0]+b[0])/2+ox,n=(a[1]+b[1])/2+on,y=base+2.7;
 const g=new THREE.BufferGeometry(),l=[x-ux*w/2,y-h/2,-n+un*w/2],r=[x+ux*w/2,y-h/2,-n-un*w/2],rt=[r[0],y+h/2,r[2]],lt=[l[0],y+h/2,l[2]];
 g.setAttribute('position',new THREE.Float32BufferAttribute([...l,...r,...rt,...l,...rt,...lt],3));g.setAttribute('uv',new THREE.Float32BufferAttribute([0,0,1,0,1,1,0,0,1,1,0,1],2));g.computeVertexNormals();
 const c=document.createElement('canvas');c.width=512;c.height=96;const ctx=c.getContext('2d');ctx.fillStyle='#42625c';ctx.fillRect(0,0,512,96);ctx.fillStyle='#e7d9ba';ctx.fillRect(0,0,512,4);ctx.fillRect(0,92,512,4);ctx.fillStyle='#fff0cd';ctx.font='bold 34px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText('TU Dublin · '+label,256,49,478);
 const map=new THREE.CanvasTexture(c);map.colorSpace=THREE.SRGBColorSpace;
 const mat=new THREE.MeshBasicMaterial({map,side:THREE.DoubleSide});return {label,geometry:g,material:mat};
}
export function createBicycle(){
 const bike=new THREE.Group(),body=new THREE.Group();bike.add(body);
 const sh=document.createElement('canvas');sh.width=sh.height=64;const sx=sh.getContext('2d'),sg=sx.createRadialGradient(32,32,3,32,32,31);sg.addColorStop(0,'rgba(24,43,44,.48)');sg.addColorStop(1,'rgba(24,43,44,0)');sx.fillStyle=sg;sx.fillRect(0,0,64,64);const st=new THREE.CanvasTexture(sh);
 const shadow=new THREE.Mesh(new THREE.PlaneGeometry(1.05,2),new THREE.MeshBasicMaterial({map:st,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1}));shadow.rotation.x=-Math.PI/2;shadow.position.y=.045;bike.add(shadow);
 const mat=(color,roughness=.75,metalness=0)=>new THREE.MeshStandardMaterial({color,roughness,metalness});
 const rubber=mat(0x24262a),metal=mat(0x3e827b,.7,.08),chrome=mat(0xa6b1b5,.38,.55),black=mat(0x32383d),skin=mat(0xc69b7e),jacket=mat(0xc87853),jeans=mat(0x4c6169),bag=mat(0x395b57),helmet=mat(0xe7d9bd);
 const p=(x,y,z)=>new THREE.Vector3(x,y,z),up=p(0,1,0);
 const wheelGeom=new THREE.TorusGeometry(.355,.034,6,24);
 const rimGeom=new THREE.TorusGeometry(.31,.011,4,24),rodGeom=new THREE.CylinderGeometry(.88,1,1,8);
 function link(parent,a,b,r,m){const obj=new THREE.Mesh(rodGeom,m);parent.add(obj);poseLink(obj,a,b,r);return obj;}
 function poseLink(o,a,b,r){const d=b.clone().sub(a);o.position.copy(a).add(b).multiplyScalar(.5);o.scale.set(r,d.length(),r);o.quaternion.setFromUnitVectors(up,d.normalize());}
 const box=(parent,w,h,d,x,y,z,m)=>{const o=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);o.position.set(x,y,z);parent.add(o);return o;};
 const front=new THREE.Group();front.position.set(0,.36,-.65);body.add(front);
 const back=new THREE.Group();back.position.set(0,.36,.65);body.add(back);
 const wheels=[];
 for(const hub of [front,back]){
  const wheel=new THREE.Group();hub.add(wheel);wheels.push(wheel);
  const tire=new THREE.Mesh(wheelGeom,rubber);tire.rotation.y=Math.PI/2;wheel.add(tire);
  const rim=new THREE.Mesh(rimGeom,chrome);rim.rotation.y=Math.PI/2;wheel.add(rim);
  for(let i=0;i<8;i++){const a=i*Math.PI/4;link(wheel,p(0,0,0),p(0,Math.sin(a)*.31,Math.cos(a)*.31),.005,chrome);}
  link(hub,p(-.047,0,0),p(.047,0,0),.035,chrome);
 }
 const rear=p(0,.36,.65),seat=p(0,.85,.25),drive=p(0,.40,-.08),head=p(0,.84,-.43);
 for(const [a,b,r] of [[rear,seat,.023],[rear,drive,.026],[drive,seat,.032],[drive,head,.032],[seat,head,.027],[seat,p(0,1.02,.29),.021]])link(body,a,b,r,metal);
 const saddle=box(body,.18,.07,.29,0,1.02,.29,black);saddle.rotation.x=-.06;
 for(const side of [-1,1])link(front,p(side*.048,0,0),p(0,.48,.20),.021,metal);
 link(front,p(0,.48,.20),p(0,.79,.19),.022,chrome);link(front,p(-.31,.79,.19),p(.31,.79,.19),.018,black);
 for(const side of [-1,1]){link(front,p(side*.21,.79,.19),p(side*.31,.79,.19),.028,black);}
 box(body,.07,.06,.045,0,.92,.44,mat(0xc94739));box(front,.07,.065,.044,0,.66,-.13,mat(0xf6e8cc));
 // Articulated seated figure. The pedal orbit drives knee and ankle targets.
 const rider=new THREE.Group();body.add(rider);
 const hip=p(0,1.08,.27),shoulder=p(0,1.54,-.04),neck=p(0,1.65,-.07);
 const torso=new THREE.Mesh(new THREE.CapsuleGeometry(.145,.26,6,12),jacket);torso.position.copy(hip).add(shoulder).multiplyScalar(.5);torso.scale.set(1.34,1.12,.84);torso.quaternion.setFromUnitVectors(up,shoulder.clone().sub(hip).normalize());rider.add(torso);
 link(rider,shoulder,neck,.058,skin);
 const pack=new THREE.Mesh(new THREE.CapsuleGeometry(.13,.14,5,12),bag);pack.position.set(0,1.39,.22);pack.scale.set(1.1,1,.48);pack.rotation.x=-.39;rider.add(pack);
 const packZip=box(rider,.12,.012,.014,0,1.38,.29,chrome);packZip.rotation.x=-.39;
 const headMesh=new THREE.Mesh(new THREE.SphereGeometry(.115,16,12),skin);headMesh.position.set(0,1.76,-.10);headMesh.scale.set(.88,1.06,1.04);rider.add(headMesh);
 const helmetMesh=new THREE.Mesh(new THREE.SphereGeometry(.13,16,12,0,Math.PI*2,0,Math.PI*.57),helmet);helmetMesh.position.set(0,1.79,-.105);helmetMesh.scale.set(.98,.92,1.12);rider.add(helmetMesh);const visor=box(rider,.19,.026,.13,0,1.80,-.21,black);visor.rotation.x=.12;
 for(const side of [-1,1]){const hand=p(side*.29,1.15,-.46),elbow=p(side*.24,1.32,-.22);link(rider,p(side*.16,1.53,-.04),elbow,.052,jacket);link(rider,elbow,hand,.043,jacket); const h=new THREE.Mesh(new THREE.SphereGeometry(.047,8,6),skin);h.position.copy(hand);rider.add(h);}
 const pelvis=new THREE.Mesh(new THREE.SphereGeometry(.14,9,7),jeans);pelvis.scale.set(1.28,.78,1);pelvis.position.copy(hip);rider.add(pelvis);
 const legs=[-1,1].map(side=>({side,thigh:link(rider,p(0,0,0),p(0,1,0),.078,jeans),shin:link(rider,p(0,0,0),p(0,1,0),.059,jeans),shoe:box(rider,.10,.08,.23,0,0,0,black),pedal:box(body,.15,.035,.12,0,0,0,chrome)}));
 let phase=0,spin=0,rigged=null;
 bike.userData.cyclistAsset='loading';
 // Load the Blender skin asynchronously. Retain the proven primitive fallback if loading fails.
 new GLTFLoader().loadAsync(new URL('../campus-cyclist.glb?v=2',import.meta.url).href).then(gltf=>{
  const candidate=createRiggedCyclist(gltf);bike.add(candidate.model);rigged=candidate;body.visible=false;bike.userData.cyclistAsset='rigged-v2';
 }).catch(e=>{bike.userData.cyclistAsset='fallback';console.warn('Rigged cyclist unavailable; retaining legacy bicycle',e);});
 function animate(dt,speed,steer=0,pedalling=true,firstPerson=false){
  if(rigged){rigged.animate(dt,speed,steer,pedalling,firstPerson);return;}
  spin-=speed*dt/.355;if(pedalling)phase+=speed*dt*1.35;
  for(const w of wheels)w.rotation.x=spin;
  front.rotation.y=THREE.MathUtils.lerp(front.rotation.y,-steer*.22,Math.min(1,dt*9));
  body.rotation.z=THREE.MathUtils.lerp(body.rotation.z,steer*Math.min(speed/5,.95)*.14,Math.min(1,dt*7));
  for(const l of legs){const a=phase+(l.side===1?Math.PI:0),foot=p(l.side*.13,.43+Math.cos(a)*.17,-.08+Math.sin(a)*.17),h=p(l.side*.11,1.08,.27),k=p(l.side*.14,(h.y+foot.y)/2+.05,(h.z+foot.z)/2-.22);poseLink(l.thigh,h,k,.075);poseLink(l.shin,k,foot,.058);l.shoe.position.copy(foot);l.shoe.position.z-=.06;l.pedal.position.copy(foot);l.pedal.position.y-=.055;}
  rider.visible=!firstPerson;
 }
 animate(0,0);bike.visible=false;return {bike,animate};
}
