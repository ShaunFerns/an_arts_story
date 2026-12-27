import * as THREE from 'three';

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
function wallTexture(style,ground=false){
 const palettes={
  red:['#925849','#a56a58','#c2a48c','#6e4a42'],
  brown:['#a07858','#b58f70','#dcc8b3','#795e4e'],
  stone:['#b8b2a1','#c4bdab','#e2dccb','#80796b'],
  render:['#d4c6ae','#d9cdb7','#ede4d2','#9a8d7a'],
  modern:['#9da6aa','#aab4b8','#d0d4d1','#54646b']
 };
 const [base,brick,trim,shade]=palettes[style];
 return texture((x,r)=>{
  x.fillStyle=base;x.fillRect(0,0,256,256);
  if(style==='red'||style==='brown'){
   for(let j=0;j<20;j++){x.fillStyle=shade;x.fillRect(0,j*13,256,1);
    for(let i=-1;i<9;i++){const a=i*34+(j%2)*17;x.fillStyle=r()<.35?brick:base;x.fillRect(a+1,j*13+2,32,10);x.fillStyle=shade;x.fillRect(a,j*13,1,13);}}
  }else if(style==='stone'){
   for(let j=0;j<8;j++){x.fillStyle=shade;x.fillRect(0,j*32,256,1);for(let i=-1;i<5;i++){x.fillStyle=r()<.5?base:brick;x.fillRect(i*64+(j%2)*32+1,j*32+2,62,29);}}
  }else if(style==='modern'){
   x.fillStyle='#849094';x.fillRect(0,0,2,256);x.fillRect(0,0,256,3);
  }
  noise(x,r,1450,.10);
  if(ground){
   x.fillStyle=shade;x.fillRect(0,239,256,17);
   x.fillStyle=trim;x.fillRect(72,73,112,183);
   x.fillStyle='#303c40';x.fillRect(80,82,96,174);
   x.fillStyle='#586469';x.fillRect(87,90,82,83);
   x.fillStyle='#91a5a9';x.fillRect(92,95,34,32);x.fillRect(133,95,31,32);
   x.fillStyle='#47585d';x.fillRect(89,180,77,76);
   x.fillStyle='#9b8e73';x.fillRect(151,207,5,4);
  }else{
   const w=style==='modern'?174:104, left=(256-w)/2,top=39,bottom=203;
   x.fillStyle=shade;x.fillRect(left-8,top-5,w+16,bottom-top+10);
   x.fillStyle=trim;x.fillRect(left-5,top-2,w+10,bottom-top+4);
   const g=x.createLinearGradient(0,top,0,bottom);g.addColorStop(0,'#91a6b0');g.addColorStop(.52,'#5d7681');g.addColorStop(1,'#344950');x.fillStyle=g;x.fillRect(left+3,top+4,w-6,bottom-top-8);
   x.fillStyle='rgba(235,245,242,.23)';x.beginPath();x.moveTo(left+4,top+5);x.lineTo(left+w*.6,top+5);x.lineTo(left+4,bottom-5);x.fill();
   x.fillStyle=trim;x.fillRect(126,top,5,bottom-top);x.fillRect(left,top+50,w,5);
   x.fillStyle=shade;x.fillRect(left-11,bottom+1,w+22,5);x.fillStyle=trim;x.fillRect(left-11,bottom-4,w+22,5);
  }
  x.fillStyle='rgba(40,40,35,.23)';x.fillRect(0,249,256,7);
 },hashString(style+(ground?'door':'window')));
}
export function createCityMaterials(){
 const out={};
 for(const style of ['red','brown','stone','render','modern']){
  out['facade-'+style]=material(wallTexture(style));
  out['entry-'+style]=material(wallTexture(style,true));
 }
 const grain=(base,count,opacity)=>texture((x,r)=>{x.fillStyle=base;x.fillRect(0,0,256,256);noise(x,r,count,opacity);});
 const paving=texture((x,r)=>{x.fillStyle='#b9b3a5';x.fillRect(0,0,256,256);for(let i=0;i<4;i++)for(let j=0;j<4;j++){x.fillStyle=['#b9b3a6','#c4beb0','#b1ada1'][Math.floor(r()*3)];x.fillRect(i*64+1,j*64+1,62,62);}noise(x,r,1900,.09);});
 const slate=texture((x,r)=>{x.fillStyle='#777981';x.fillRect(0,0,256,256);for(let i=0;i<16;i++){x.fillStyle='#575b61';x.fillRect(0,i*16,256,1);for(let j=-1;j<8;j++)x.fillRect(j*36+(i%2)*18,i*16,1,16);}noise(x,r,1500,.14);});
 Object.assign(out,{asphalt:material(grain('#62676b',8500,.19)),paving:material(paving),slate:material(slate),grass:material(grain('#72845c',5200,.19)),cycle:material(grain('#71847c',5200,.15)),blank:material(grain('#a39d90',1800,.13)),curb:new THREE.MeshStandardMaterial({color:0xb9b5a9,roughness:.93}),mark:new THREE.MeshStandardMaterial({color:0xe9e3ce,roughness:.9}),steel:new THREE.MeshStandardMaterial({color:0x747c7c,metalness:.5,roughness:.45}),lamp:new THREE.MeshStandardMaterial({color:0x39464a,roughness:.75}),lampglass:new THREE.MeshStandardMaterial({color:0xf4ebcf,roughness:.6}),trunk:new THREE.MeshStandardMaterial({color:0x655445}),leaf:new THREE.MeshStandardMaterial({color:0x6a8850,flatShading:true}),leaf2:new THREE.MeshStandardMaterial({color:0x547646,flatShading:true})});
 return out;
}
export function facadeStyle(f){
 const t=f.tags||{},seed=hashString(f.sourceId||f.id);
 if(['industrial','warehouse','garage','garages','shed','roof','service'].includes(t.building))return 'blank';
 if(['commercial','office','university','college','school','retail'].includes(t.building))return seed%4===0?'stone':'modern';
 return ['red','red','brown','stone','render'][seed%5];
}
export function worldUV(g,scale=.48){if(!g)return g;const p=g.attributes.position,u=g.attributes.uv;for(let i=0;i<p.count;i++)u.setXY(i,p.getX(i)*scale,-p.getZ(i)*scale);return g;}
// Quads share procedural UVs. One pattern = one architectural bay and floor.
// Use separate lower-floor entry texture without creating per-window geometry.
export function facadeGeometry(points,base,height,style){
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
   if(len>=longest-.01&&bays>1){const j=Math.floor((bays-1)/2),at=f=>[a[0]+(b[0]-a[0])*f/bays,a[1]+(b[1]-a[1])*f/bays];if(j>0)push(wall,wallUV,a,at(j),0,ground,j,1);push(entry,entryUV,at(j),at(j+1),0,ground,1,1);if(j+1<bays)push(wall,wallUV,at(j+1),b,0,ground,bays-j-1,1);}
   else push(wall,wallUV,a,b,0,ground,bays,1);
  }
  push(wall,wallUV,a,b,ground,height,bays,floors);
 }
 const mesh=(pos,uv)=>{if(!pos.length)return null;const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.computeVertexNormals();return g;};
 return {wall:mesh(wall,wallUV),entry:mesh(entry,entryUV)};
}
export function createBicycle(){
 const bike=new THREE.Group(),body=new THREE.Group();bike.add(body);
 const mat=(color,roughness=.75,metalness=0)=>new THREE.MeshStandardMaterial({color,roughness,metalness});
 const rubber=mat(0x24262a),metal=mat(0x246e79,.48,.2),chrome=mat(0xa6b1b5,.38,.55),black=mat(0x32383d),skin=mat(0xc69b7e),jacket=mat(0x356988),jeans=mat(0x323c50),bag=mat(0x5b625b),helmet=mat(0x3c474c);
 const p=(x,y,z)=>new THREE.Vector3(x,y,z),up=p(0,1,0);
 const wheelGeom=new THREE.TorusGeometry(.355,.034,8,32);
 const rimGeom=new THREE.TorusGeometry(.31,.011,5,32),rodGeom=new THREE.CylinderGeometry(1,1,1,7);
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
 const legs=[-1,1].map(side=>({side,thigh:link(rider,p(0,0,0),p(0,1,0),.078,jeans),shin:link(rider,p(0,0,0),p(0,1,0),.059,jeans),shoe:box(rider,.10,.08,.23,0,0,0,black),pedal:box(body,.15,.035,.12,0,0,0,chrome)}));
 let phase=0,spin=0;
 function animate(dt,speed,steer=0,pedalling=true,firstPerson=false){
  spin-=speed*dt/.355;if(pedalling)phase+=speed*dt*1.35;
  for(const w of wheels)w.rotation.x=spin;
  front.rotation.y=THREE.MathUtils.lerp(front.rotation.y,-steer*.22,Math.min(1,dt*9));
  body.rotation.z=THREE.MathUtils.lerp(body.rotation.z,steer*Math.min(speed/5,.95)*.14,Math.min(1,dt*7));
  for(const l of legs){const a=phase+(l.side===1?Math.PI:0),foot=p(l.side*.13,.43+Math.cos(a)*.17,-.08+Math.sin(a)*.17),h=p(l.side*.11,1.08,.27),k=p(l.side*.14,(h.y+foot.y)/2+.05,(h.z+foot.z)/2-.22);poseLink(l.thigh,h,k,.075);poseLink(l.shin,k,foot,.058);l.shoe.position.copy(foot);l.shoe.position.z-=.06;l.pedal.position.copy(foot);l.pedal.position.y-=.055;}
  rider.visible=!firstPerson;
 }
 animate(0,0);bike.visible=false;return {bike,animate};
}
