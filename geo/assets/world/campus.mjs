import {academicFrontId,addAcademicFront} from './academic-front.mjs';
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {addBuildingRoof,buildingDesign,roofLevel} from './roofs.mjs';
export {buildingDesign} from './roofs.mjs';

const materials = {
  greenwayCladding:new THREE.MeshStandardMaterial({color:0x9cc3c2,roughness:.72}),
  greenwayBrick:new THREE.MeshStandardMaterial({color:0xa09180,roughness:.95}),
  centralBrick:new THREE.MeshStandardMaterial({color:0xc9beb0,roughness:.92}),
  harling:new THREE.MeshStandardMaterial({color:0xc5c2b7,roughness:1}),
  lowerStone:new THREE.MeshStandardMaterial({color:0xb5a38b,roughness:.96}),
  rathdownStone:new THREE.MeshStandardMaterial({color:0xc2b7a3,roughness:.96}),
  rathdownPlinth:new THREE.MeshStandardMaterial({color:0x777368,roughness:.95}),
  wardStone:new THREE.MeshStandardMaterial({color:0xa9a69a,roughness:.96}),
  infirmaryStone:new THREE.MeshStandardMaterial({color:0x959698,roughness:.96}),
  chapelStone:new THREE.MeshStandardMaterial({color:0x817f7a,roughness:.96}),
  clockStone:new THREE.MeshStandardMaterial({color:0xa9a593,roughness:.96}),
  boundaryStone:new THREE.MeshStandardMaterial({color:0x8f8e85,roughness:1}),
  sash:new THREE.MeshStandardMaterial({color:0x70716d,roughness:.75}),
  terracotta:new THREE.MeshStandardMaterial({color:0x9d7850,roughness:.85}),
  polishedStone:new THREE.MeshStandardMaterial({color:0x858a86,roughness:.73}),
  shade:new THREE.MeshStandardMaterial({color:0x33393d,roughness:.78}),
  precast:new THREE.MeshStandardMaterial({color:0xb9b4a7,roughness:.85}),
  limestone:new THREE.MeshStandardMaterial({color:0x696d68,roughness:.9}),
  render:new THREE.MeshStandardMaterial({color:0xc0bbac,roughness:1}),
  glass:new THREE.MeshStandardMaterial({color:0x395764,metalness:.28,roughness:.25}),
  glassLight:new THREE.MeshStandardMaterial({color:0x69828b,metalness:.16,roughness:.33}),
  historic:new THREE.MeshStandardMaterial({color:0x9a8e7d,roughness:.95}),
  slate:new THREE.MeshStandardMaterial({color:0x50575a,roughness:.91}),
  bradoguePaint:new THREE.MeshStandardMaterial({color:0xd6d6c9,roughness:.79}),
  bradogueLimestone:new THREE.MeshStandardMaterial({color:0x9d947e,roughness:.94}),
  brickTrim:new THREE.MeshStandardMaterial({color:0x8b7163,roughness:.87}),
  steel:new THREE.MeshStandardMaterial({color:0x454b4a,roughness:.57}),
};

export function buildingPalette(feature) {
  const name = feature.name || '';
  if (/central quad/i.test(name)) return 'central';
  if (/academic hub/i.test(name) || ['way/1361416599','way/1457282385'].includes(feature.id)) return 'library';
  if (/greenway hub|goirtín/i.test(name)) return 'contemporary';
  if (feature.id==='way/281880562'||/laurence|glassmanogue|rathdown|clocktower|orchard|all saints|north house|bradogue|stanhope|grianán|lower house/i.test(name) ||
      feature.id==='way/307799384') return 'heritage';
  return 'context';
}

const masonryTypes={
 greenwayBrick:[32,8,22,2], centralBrick:[32,8,5,2], harling:[100,62,20,1],
 lowerStone:[19,11,14,4], rathdownStone:[12,10,30,1.3], wardStone:[18,9,18,4],
 infirmaryStone:[20,10,22,4], chapelStone:[18,11,20,4], clockStone:[16,9,20,4],
 boundaryStone:[12,10,26,2.5],
};
function setMasonryMap(key,material){
 if(material.map||!masonryTypes[key])return;
 const [courses,bays,variation,joint]=masonryTypes[key];
 const canvas=document.createElement('canvas');canvas.width=512;canvas.height=256;
 const ctx=canvas.getContext('2d');
 ctx.fillStyle=key==='rathdownStone'?'#b4aea0':'#98938c';ctx.fillRect(0,0,512,256);
 let seed=7301;
 const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
 const rubble=['wardStone','rathdownStone','infirmaryStone','chapelStone','boundaryStone'].includes(key);
 const rows=Array.from({length:courses},()=>rubble?.70+random()*.60:1);
 const height=256/rows.reduce((sum,h)=>sum+h,0),width=512/bays;
 let y=0;
 for(const [row,scale] of rows.entries()){
  let x=-width*(row%2)*.5;
  while(x<512){
   const cut=width*(key==='harling'?1:rubble?.48+random()*.98:.78+random()*.42);
   const tone=Math.round(231+(random()-.5)*variation*2);
   ctx.fillStyle=`rgb(${tone},${tone},${tone})`;
   const end=y+scale*height;
   if(rubble){
    ctx.beginPath();
    ctx.moveTo(x+joint*.4,y+random()*2);
    ctx.lineTo(x+cut-joint*.35,y+random()*2);
    ctx.lineTo(x+cut-joint*.45,end-joint*.42);
    ctx.lineTo(x+joint*.36,end-joint*.50);
    ctx.closePath();ctx.fill();
   }else ctx.fillRect(x+joint/2,y,cut-joint,scale*height-joint/2);
   if(joint>1){
    ctx.fillStyle='#ffffff19';
    ctx.fillRect(x+joint,y+.5,Math.max(0,cut-joint*2.3),1.0);
   }
   x+=cut;
  }
  y+=scale*height;
 }
 material.map=new THREE.CanvasTexture(canvas);
 material.map.colorSpace=THREE.SRGBColorSpace;
 material.map.wrapS=material.map.wrapT=THREE.RepeatWrapping;
 material.map.repeat.set(.34,.39);
 material.map.anisotropy=8;
}
export function shellMaterial(palette,feature,height) {
 const design=buildingDesign(feature,palette,height);
 const key=feature.id==='way/516821744'?'greenwayBrick':design.stone||{heritage:'historic',contemporary:'steel',context:'precast'}[palette];
 const material=materials[key];
 setMasonryMap(key,material);
 return material;
}

export function boundaryStoneMaterial(){
 const material=materials.boundaryStone;
 setMasonryMap('boundaryStone',material);
 material.map.repeat.set(.23,.39);
 return material;
}

export function outsideNormal(a,b,orientation) {
  const dx=b[0]-a[0], dn=b[1]-a[1], length=Math.hypot(dx,dn);
  return [orientation*dn/length,-orientation*dx/length];
}

export function winding(poly) {
  return Math.sign(poly.slice(1).reduce((area,b,i)=>{
    const a=poly[i];
    return area+a[0]*b[1]-b[0]*a[1];
  },0));
}

function addRathdownReception(scene,door,base,design,finish) {
 const gable=new THREE.Group();
 const [x,n]=door.door,[ox,on]=door.outward;
 gable.position.set(x+ox*.49,base,-n-on*.49);
 gable.rotation.y=Math.atan2(ox,-on);
 const span=5.0,eaves=design.eaves,rise=2.62;
 const limestone=materials.historic;
 function block(w,h,d,x,y,z,material){
  const mesh=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),material);
  mesh.position.set(x,y,z);mesh.receiveShadow=true;gable.add(mesh);
  return mesh;
 }
 const body=block(span,eaves,.61,0,eaves/2,-.27,finish);
 const uv=body.geometry.attributes.uv;
 for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*span,uv.getY(i)*eaves);
 const shape=new THREE.Shape();
 shape.moveTo(-span/2,-.08);shape.lineTo(span/2,-.08);
 shape.lineTo(0,rise);shape.closePath();
 const pediment=new THREE.Mesh(new THREE.ExtrudeGeometry(shape,{depth:2.60,bevelEnabled:false}),finish);
 pediment.position.set(0,eaves,-2.59);gable.add(pediment);
 for(const side of [-1,1]){
  const rake=block(Math.hypot(span/2,rise)+.20,.14,2.74,-side*span/4,eaves+rise/2,-1.26,materials.slate);
  rake.rotation.z=side*Math.atan2(rise,span/2);
  for(let row=0;row<12;row++)
   block(row%2?.22:.39,.43,.13,side*(span/2-.18),.46+row*.50,.101,limestone);
 }
 block(5.11,.17,.255,0,eaves-.13,.08,limestone);
 block(5.15,.16,.26,0,3.49,.10,limestone);
 const oculus=new THREE.Mesh(new THREE.CircleGeometry(.35,24),materials.glassLight);
 oculus.position.set(0,eaves+1.12,.022);gable.add(oculus);
 const ring=new THREE.Mesh(new THREE.RingGeometry(.34,.49,24),limestone);
 ring.position.set(0,eaves+1.12,.036);gable.add(ring);
 for(const [sx,width] of [[-1.25,.65],[0,1.19],[1.25,.65]]){
  block(width+.23,1.88,.19,sx,5.03,.12,limestone);
  block(width,1.66,.043,sx,5.03,.23,materials.glassLight);
  block(width,.049,.043,sx,5.22,.262,materials.sash);
  block(width+.31,.105,.26,sx,4.12,.18,limestone);
 }
 gable.name='Rathdown House · courtyard reception gable';
 scene.add(gable);
}

const secondaryRathdownDoor=[19.1,-16.94];
function addRathdownCourtDoor(scene,base) {
 // The small timber hood is on the rear wall of the photographed entrance court.
 const a=[11.7,-14],b=[25.3,-19.4],length=Math.hypot(b[0]-a[0],b[1]-a[1]);
 const outward=[(b[1]-a[1])/length,-(b[0]-a[0])/length];
 const gable=new THREE.Group();
 gable.name='Rathdown House · secondary courtyard entrance';
 const [x,n]=secondaryRathdownDoor;
 gable.position.set(x+outward[0]*.10,base,-n-outward[1]*.10);
 gable.rotation.y=Math.atan2(outward[0],-outward[1]);
 const wood=new THREE.MeshStandardMaterial({color:0xc7b8a0,roughness:.92});
 const door=new THREE.MeshStandardMaterial({color:0x6a6358,roughness:.77});
 function block(w,h,d,x,y,z,finish){
  const mesh=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),finish);
  mesh.position.set(x,y,z);mesh.receiveShadow=true;gable.add(mesh);
  return mesh;
 }
 block(1.46,2.43,.12,0,1.22,.047,materials.historic);
 block(1.09,2.19,.055,0,1.09,.12,door);
 block(.06,.33,.05,.32,1.07,.16,materials.steel);
 for(const side of [-1,1]){
  block(.09,2.44,.10,side*.82,1.23,.69,wood);
  const roof=block(1.27,.13,.82,-side*.46,2.93,.43,materials.slate);
  roof.rotation.z=side*.65;
  const brace=block(.62,.075,.085,side*.56,2.35,.69,wood);
  brace.rotation.z=side*.82;
 }
 block(1.84,.10,.10,0,2.48,.69,wood);
 scene.add(gable);
}

// December photographs 70–71: mapped six-sided bandstand, not a solid building.
export function addBandstand(scene,feature,heightAt){
 const pts=feature.coords.slice(0,-1),cx=pts.reduce((s,p)=>s+p[0],0)/pts.length,cn=pts.reduce((s,p)=>s+p[1],0)/pts.length;
 const g=new THREE.Group();g.name='Historic bandstand · open ornamental pavilion';
 g.position.set(cx,heightAt(cx,cn),-cn);scene.add(g);
 const local=pts.map(([x,n])=>new THREE.Vector3(x-cx,0,cn-n));
 const mat=(color,metalness=0)=>new THREE.MeshStandardMaterial({color,metalness,roughness:.65});
 const stone=mat(0xc9c3ae),inset=mat(0xa6a08d),gold=mat(0xb69a60,.48),roof=mat(0x9e8d67,.48),wood=mat(0x735035);
 const box=new THREE.BoxGeometry(1,1,1);
 function block(w,h,d,x,y,z,m){const o=new THREE.Mesh(box,m);o.scale.set(w,h,d);o.position.set(x,y,z);g.add(o);return o;}
 function rod(a,b,r,m=gold){const delta=b.clone().sub(a);const o=new THREE.Mesh(new THREE.CylinderGeometry(r,r,delta.length(),8),m);o.position.copy(a).lerp(b,.5);o.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),delta.normalize());g.add(o);}
 function at(p,y){return new THREE.Vector3(p.x,y,p.z);}
 function edge(a,b,y,w,h,d,m,t=.5){const p=a.clone().lerp(b,t);const o=block(w,h,d,p.x,y,p.z,m);o.rotation.y=-Math.atan2(b.z-a.z,b.x-a.x);return o;}
 function fan(points,y,m){const v=[];for(let i=0;i<points.length;i++){const a=points[i],b=points[(i+1)%points.length];v.push(0,y,0,a.x,y,a.z,b.x,y,b.z);}const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(v,3));geo.computeVertexNormals();const mm=m.clone();mm.side=THREE.DoubleSide;g.add(new THREE.Mesh(geo,mm));}
 fan(local,.78,stone);fan(local.map(p=>p.clone().multiplyScalar(1.06)),3.82,wood);
 const eaves=local.map(p=>p.clone().multiplyScalar(1.14)),apex=new THREE.Vector3(0,5.08,0),vertices=[];
 for(let i=0;i<local.length;i++){
  const a=local[i],b=local[(i+1)%local.length],span=a.distanceTo(b),ea=eaves[i],eb=eaves[(i+1)%local.length];
  edge(a,b,.38,span,.76,.25,stone);
  for(let j=0;j<3;j++){const t=(j+.5)/3;edge(a,b,.38,span/3-.17,.48,.28,inset,t);edge(a,b,.38,span/3-.35,.34,.31,stone,t);edge(a,b,.38,span/3-.48,.21,.33,inset,t);}
  rod(at(a,.76),at(a,3.8),.065);
  for(const y of [.83,3.67]){const p=at(a,y);block(.22,.15,.22,p.x,p.y,p.z,gold);}
  edge(ea,eb,3.83,ea.distanceTo(eb),.22,.16,gold);
  vertices.push(...at(ea,3.98).toArray(),...at(eb,3.98).toArray(),...apex.toArray());
  for(let j=0;j<5;j++)rod(at(ea.clone().lerp(eb,j/5),4.0),apex,.018,roof);
  // One side is left open towards the mapped lawn approach.
  if(i!==3){
   for(const y of [.91,1.76])rod(at(a,y),at(b,y),.027);
   const count=Math.ceil(span/.48);
   for(let j=0;j<count;j++){
    const p=a.clone().lerp(b,(j+.5)/count);
    rod(at(p,.94),at(p,1.72),.018);
    const tangent=b.clone().sub(a).normalize();
    for(const sign of [-1,1]){
     const curve=[];for(let k=0;k<=24;k++){const t=k/24,angle=t*Math.PI*2;const q=p.clone().addScaledVector(tangent,sign*(.09+.085*Math.cos(angle)));q.y=1.33+.23*Math.sin(angle);curve.push(q);}
     const mesh=new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(curve),24,.012,5,false),gold);g.add(mesh);
    }
   }
  }
  for(let j=0;j<8;j++){
   const p=ea.clone().lerp(eb,(j+.5)/8),tangent=eb.clone().sub(ea).normalize(),curve=[];
   for(let k=0;k<=18;k++){const t=k/18*Math.PI*2;const q=p.clone().addScaledVector(tangent,.13*Math.cos(t));q.y=4.08+.10*Math.sin(t);curve.push(q);}
   g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(curve),18,.012,5,false),gold));
  }
 }
 const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));geo.computeVertexNormals();roof.side=THREE.DoubleSide;g.add(new THREE.Mesh(geo,roof));
 rod(apex,new THREE.Vector3(0,5.58,0),.035);
 const bird=new THREE.Mesh(new THREE.SphereGeometry(.12,8,6),gold);bird.scale.set(.65,1,1.8);bird.position.set(0,5.56,0);g.add(bird);
 for(const sign of [-1,1])rod(new THREE.Vector3(0,5.55,0),new THREE.Vector3(sign*.29,5.84,.08),.035);
 // Static material batches preserve every vertex and local transform.
 const groups=new Map();
 for(const mesh of [...g.children]){
  if(!mesh.isMesh||Array.isArray(mesh.material))continue;
  mesh.updateMatrix();
  const geometry=mesh.geometry.index?mesh.geometry.toNonIndexed():mesh.geometry.clone();
  geometry.applyMatrix4(mesh.matrix);
  // All components use positions and normals; these untextured finishes need no UV.
  for(const key of Object.keys(geometry.attributes))if(!['position','normal'].includes(key))geometry.deleteAttribute(key);
  if(!geometry.hasAttribute('normal'))geometry.computeVertexNormals();
  if(!groups.has(mesh.material))groups.set(mesh.material,[]);
  groups.get(mesh.material).push({mesh,geometry});
 }
 for(const [material,items] of groups){
  if(items.length<2){items[0].geometry.dispose();continue;}
  const merged=mergeGeometries(items.map(item=>item.geometry));
  if(merged){
   const part=new THREE.Mesh(merged,material);part.name='Bandstand · static material batch';
   for(const {mesh} of items)g.remove(mesh);
   g.add(part);
  }
  for(const {geometry} of items)geometry.dispose();
 }
}

// Rathdown's later four-bay west range and the shorter returns seen from
// Central Quad. Opening centres are approximate on the mapped outline.
// Grangegorman Planning Scheme, Appendix 2a.9 and survey Fig. A2a.8.
const rathdownWestOpenings={
 // September 2022 Street View from St Brendan's Way. The projecting
 // wings have close-set triplets with broader central lights.
 10:{lower:[.31,.50,.69],upper:[.31,.50,.69],lowerArches:true,upperArches:true,triplet:true,oculus:8.95},
 11:{lower:[.19,.44,.55,.66,.85],upper:[.19,.44,.55,.66,.85],lowerArches:true,oculus:8.28},
 12:{lower:[.21,.50,.79],upper:[.21,.50,.79],lowerArches:true},
 19:{lower:[.064,.153,.245,.374,.464,.554,.687,.779,.867,.951],
     upper:[.064,.153,.245,.374,.464,.554,.687,.779,.867,.951],lowerArches:true},
 20:{lower:[.15,.38,.62,.85],upper:[.15,.38,.62,.85],brickHeads:true},
 21:{lower:[.27,.73],upper:[.27,.73]},
 22:{lower:[],upper:[]},
 23:{lower:[.18,.50,.82],upper:[.18,.50,.82],brickHeads:true},
 24:{lower:[.50],upper:[]},
 26:{lower:[.26,.74],upper:[.26,.74]},
 27:{lower:[.18,.50,.82],upper:[.18,.50,.82]},
 28:{lower:[.29,.70],upper:[.29,.70]},
 29:{lower:[.24,.76],upper:[.24,.76]},
 30:{lower:[],upper:[.50]},
 31:{lower:[.18,.50,.82],upper:[.18,.50,.82]},
 32:{lower:[],upper:[]},
 33:{lower:[.52],upper:[.52]},
};

function addRathdownWestWindows(part,len,{lower,upper,lowerArches,upperArches,brickHeads,triplet}){
 for(const [row,centres] of [lower,upper].entries()){
  const y=row===0?1.98:5.22;
  const h=row===0?2.16:1.55;
  for(const t of centres){
   const w=triplet?(t===.50?1.20:.83):row===0?1.23:1.06;
   const arched=row===0?lowerArches||brickHeads:upperArches;
   const opening=arched?'segmental ':'';
   part(opening+'bradogueLimestone',t,.079,y,w+.40,h+.37,opening?1:.17);
   part(opening+'shade',t,.181,y,w+.065,h+.065,opening?1:.047);
   part(opening+'glass',t,.208,y,w,h,opening?1:.036);
   if(row===0&&brickHeads)part('brickTrim',t,.147,y+h*.54,w+.41,.20,.13);
   for(const dx of [-w*.475,0,w*.475])
    part('bradoguePaint',t+dx/len,.252,y-.03,.042,h*.91,.043);
   for(const dy of [-h*.45,.09])
    part('bradoguePaint',t,.254,y+dy,w,.053,.045);
   part('bradogueLimestone',t,.154,y-h*.54,w+.41,.16,.32);
  }
 }
 return lower.length+upper.length;
}

// December photos 84–85, ordered from the eastern end of the west range.
const kitchenWindowLabels=new Map([[0,''],[1,'Hot Food'],[2,'Deli Bar'],[4,'Restaurant']]);

function kitchenWindowMaterial(label){
 const canvas=document.createElement('canvas');
 canvas.width=256;canvas.height=256;
 const ctx=canvas.getContext('2d');
 ctx.fillStyle='#b9c9bf';ctx.fillRect(0,0,canvas.width,canvas.height);
 ctx.fillStyle='#172720';ctx.font='800 44px Arial, sans-serif';
 ctx.fillText('KITCHEN',28,89);
 ctx.fillText('WORKS.',28,128);
 if(label){
  ctx.font='25px Georgia, serif';
  ctx.textAlign='center';
  ctx.fillText(label,canvas.width/2,195);
 }
 const map=new THREE.CanvasTexture(canvas);
 map.colorSpace=THREE.SRGBColorSpace;
 map.anisotropy=4;
 return new THREE.MeshBasicMaterial({map,toneMapped:false});
}

export function addCampusFacades(scene, buildings, groundHeight, entrances) {
  const box = new THREE.BoxGeometry(1,1,1);
  const rounded=new THREE.Shape();
  rounded.moveTo(-.5,-.5);rounded.lineTo(.5,-.5);rounded.lineTo(.5,.34);
  rounded.quadraticCurveTo(.21,.57,0,.5);rounded.quadraticCurveTo(-.21,.57,-.5,.34);
  rounded.closePath();
  const segmental=new THREE.ShapeGeometry(rounded);
  const windowFilm=segmental.clone();
  const filmUvs=windowFilm.attributes.uv;
  for(let i=0;i<filmUvs.count;i++)filmUvs.setXY(i,filmUvs.getX(i)+.5,filmUvs.getY(i)+.5);
  const oculus=new THREE.CircleGeometry(.5,24);
  const oculusRim=new THREE.RingGeometry(.34,.5,24);
  const prototype = new THREE.Object3D();
  const batches = {};
  const labels = [];
  function panel(key,x,y,n,w,h,d,yaw) {
    prototype.position.set(x,y,-n);
    prototype.rotation.y=yaw;
    prototype.scale.set(w,h,d);
    prototype.updateMatrix();
    (batches[`${key}|${Math.floor(x/40)},${Math.floor(n/40)}`]??=[]).push(prototype.matrix.clone());
  }
  for (const {feature,height,base,palette,design} of buildings) {
    const poly=feature.coords, orientation=winding(poly);
    const door=entrances.find(e=>e.source===feature.id);
    const historic=palette==='heritage';
    const rathdown=feature.id==='way/310375422',glassmanogue=feature.id==='way/516821746';
    const bradogue=feature.id==='way/516821745';
    const broadstone=feature.id==='way/281880562';
    const roof=addBuildingRoof(scene,feature,design,base,shellMaterial(palette,feature,height));
    const levels=design.levels||Math.max(1,Math.min(5,Math.floor(height/3.1)));
    const floor=(historic?design.eaves:height)/levels;
    if(rathdown&&door){
     addRathdownReception(scene,door,base,design,shellMaterial(palette,feature,height));
     addRathdownCourtDoor(scene,base);
    }
    let windowCount=rathdown&&door?3:0;
    for(let i=1;i<poly.length;i++) {
      const a=poly[i-1], b=poly[i], [ox,on]=outsideNormal(a,b,orientation);
      const len=Math.hypot(a[0]-b[0],a[1]-b[1]);
      if(len<2.8)continue;
      const yaw=Math.atan2(ox,-on);
      const point=(s,offset)=>[a[0]+(b[0]-a[0])*s+ox*offset,a[1]+(b[1]-a[1])*s+on*offset];
      const part=(key,s,offset,y,w,h,d)=>{
       const [x,n]=point(s,offset);
       panel(key,x,base+y,n,w,h,d,yaw);
      };
      // Greenway Hub west elevation, December photos 68–72. The long
      // brick range has three upper rows and two lower curtain-wall levels.
      if(feature.id==='way/516821744'&&ox<-.65&&len>30){
       const bays=[1.80,.65,.82,1.85,.64,.92,1.85,.68,.93,1.85,.65,1.10];
       const brickSpan=len*.76, start=.055*len, total=bays.reduce((s,v)=>s+v,0)+.60*(bays.length-1);
       const ratio=brickSpan/total;
       let cursor=start;
       for(const w of bays){
        const width=w*ratio,t=(cursor+width/2)/len;
        for(let k=0;k<3;k++){
         const y=height*(.49+k*.158),h=height*.132;
         part('shade',t,.08,y,width+.17,h+.17,.20);
         part('glass',t,.195,y,width,h,.05);
         for(let j=1;j<Math.ceil(width/.72);j++)part('steel',t+(j/Math.ceil(width/.72)-.5)*width/len,.24,y,.047,h,.06);
         for(const v of [-.22,.12])part('steel',t,.245,y+v*h,width,.055,.07);
         windowCount++;
        }
        cursor+=width+.60*ratio;
       }
       const glassHeight=height*.365;
       part('shade',.5,.105,glassHeight/2,len-.12,glassHeight,.18);
       part('glass',.5,.215,glassHeight/2,len-.23,glassHeight-.13,.06);
       const grids=Math.ceil(len/.95);
       for(let j=0;j<=grids;j++)part('steel',j/grids,.265,glassHeight/2,.055,glassHeight,.075);
       for(let j=0;j<=5;j++)part('steel',.5,.27,j*glassHeight/5,len,.067,.08);
       // South end of this wall is photographed with projecting blue-green
       // cladding and an inset, horizontally shaded glazed opening.
       const end=a[1]<b[1]?0:1,dir=end===0?1:-1;
       const t=end+dir*.125,w=len*.25,h=height*.69,y=height*.625;
       part('greenwayCladding',t,.40,y,w,h,.68);
       part('shade',t,.775,y,w*.76,h*.72,.12);
       part('glassLight',t,.85,y,w*.72,h*.69,.055);
       for(let j=0;j<=7;j++)part('steel',t+(j/7-.5)*w*.72/len,.96,y,.065,h*.69,.11);
       for(let j=0;j<=13;j++)part('steel',t,1.08,y+(j/13-.5)*h*.69,w*.76,.075,.36);
       for(let j=0;j<=12;j++)for(const side of [-1,1])part('shade',t+side*w*.44/len,.75,y+(j/12-.5)*h,w*.12,.025,.02);
       continue;
      }
      if(feature.id===academicFrontId&&ox>.90&&len>30&&door){
       const groundLength=Math.min(len*.36,12.5);
       const centre=a[1]<b[1]?groundLength/(2*len):1-groundLength/(2*len);
       part('shade',centre,.19,2.06,groundLength,4.11,.23);
       part('glass',centre,.325,2.06,groundLength-.16,4.03,.055);
       const mullions=Math.floor(groundLength/.86);
       for(let j=0;j<=mullions;j++){
        part('steel',centre+((j/mullions)-.5)*groundLength/len,.42,2.15,.085,4.26,.20);
       }
      }
      if(feature.id===academicFrontId&&on<-.90&&len>45&&door){
       windowCount+=addAcademicFront(scene,a,b,[ox,on],base,door);
       continue;
      }
      // TU Dublin's current front-entrance photo shows the east gable, with
      // its return court on the right. The west gable beside St Laurence's
      // has a separate entrance with a brick surround.
      const mainBradogueEntry=bradogue&&i===9;
      const gableEntry=mainBradogueEntry||(bradogue&&i===1);
      const historicPorch=bradogue&&i===13;
      if(gableEntry){
       const t=.5;
       const threshold=groundHeight(...point(t,.27))+.075-base;
       const h=2.76,w=1.73;
       const trim=mainBradogueEntry?'bradogueLimestone':'brickTrim';
       const doorPart=(key,side,offset,y,width,height,depth)=>part(key,t+side/len,offset,threshold+y,width,height,depth);
       doorPart('shade',0,.065,h*.5,w+.11,h+.08,.14);
       for(const side of [-1,1]){
        doorPart(trim,side*.985,.120,1.47,.25,2.94,.16);
        doorPart('bradoguePaint',side*.80,.157,h*.50,.087,h,.082);
        doorPart('bradoguePaint',side*.40,.155,.50,.725,1.0,.10);
        doorPart('steel',side*.089,.214,.965,.036,.145,.060);
       }
       doorPart(trim,0,.125,2.91,2.21,.27,.17);
       doorPart('glassLight',0,.137,1.87,1.55,1.69,.034);
       for(const side of [-.59,-.39,-.19,0,.19,.39,.59])
        doorPart('bradoguePaint',side,.171,1.87,side===0?.066:.031,1.69,.044);
       for(const y of [1.01,1.47,1.91,2.16,2.38,2.57,2.73])
        doorPart('bradoguePaint',0,.175,y,1.63,y===2.16?.092:.045,.052);
       doorPart('historic',0,.162,-.027,2.07,.092,.41);
       part(trim,t,.113,5.24,2.10,1.78,.17);
       part('bradoguePaint',t,.214,5.24,1.73,1.48,.072);
       part('glassLight',t,.262,5.24,1.56,1.36,.031);
       for(const x of [-.54,-.27,0,.27,.54])part('bradoguePaint',t+x/len,.287,5.24,x===0?.061:.033,1.37,.036);
       for(const y of [4.76,5.01,5.24,5.47,5.72])part('bradoguePaint',t,.287,y,1.57,.033,.037);
       part('historic',t,.165,4.46,1.99,.129,.30);
       windowCount++;
       continue;
      }
      if(historicPorch){
       const t=.5;
       const paint='historic';
       const height=2.45;
       part('brickTrim',t,.108,height/2,2.22,height+.39,.19);
       part(paint,t,.225,height/2,1.79,height,.15);
       part('glass',t,.315,height-.86,1.57,1.42,.045);
       for(const x of [-.57,-.36,-.16,0,.16,.36,.57]){
        part(paint,t+x/len,.348,height-.86,.037,1.44,.067);
       }
       for(const y of [height-.20,height-.47,height-.73,height-1.03,height-1.43]){
        part(paint,t,.350,y,1.59,.05,.073);
       }
       part(paint,t,.349,height/2,.061,height,.065);
       part('steel',t+.115/len,.388,1.03,.041,.18,.045);
       part('historic',t,.23,.053,2.17,.105,.50);
       const porchX=point(t,.30), hood=new THREE.Group();
       hood.position.set(porchX[0],base,-porchX[1]);hood.rotation.y=yaw;
       hood.name='Bradogue · historic south porch roof';
       for(const side of [-1,1]){
        const slope=new THREE.Mesh(new THREE.BoxGeometry(1.55,.13,.88),materials.slate);
        slope.position.set(-side*.56,2.93,.32);
        slope.rotation.z=side*.70;hood.add(slope);
       }
       scene.add(hood);
      }
      // Rathdown courtyard, photo 84: grouped narrow-wide-narrow windows,
      // pale dressed surrounds, segmental ground-floor heads and square upper lights.
      if(rathdown&&on<-.65&&len>10&&!(door&&Math.hypot(...point(.5,0).map((v,j)=>v-door.door[j]))<4)){
       const groups=Math.max(1,Math.round(len/6.2));
       for(let j=0;j<groups;j++){
        const mid=(j+.5)/groups,groupWidth=Math.min(4.0,len/groups*.83);
        for(const [delta,w] of [[-.35,.20],[0,.32],[.35,.20]]){
         const t=mid+delta*groupWidth/len,width=w*groupWidth;
         if(door&&Math.hypot(...point(t,0).map((v,k)=>v-door.door[k]))<1.6)continue;
         if(Math.hypot(...point(t,0).map((v,k)=>v-secondaryRathdownDoor[k]))<1.1)continue;
         for(const [y,h,arched] of [[1.63,2.38,true],[4.95,1.64,false]]){
          const trim=arched?'segmental bradoguePaint':'bradoguePaint';
          part(trim,t,.105,y,width+.28,h+.24,arched?1:.17);
          part(arched?'segmental glassLight':'glassLight',t,.225,y,width,h,arched?1:.055);
          part('sash',t,.267,y-.21,width,.06,.06);
          part('bradoguePaint',t,.19,y-h/2-.07,width+.32,.105,.28);
          windowCount++;
         }
        }
        if(i===19&&kitchenWindowLabels.has(j)){
         const label=kitchenWindowLabels.get(j);
         const [x,n]=point(mid,.231);
         const film=new THREE.Mesh(windowFilm,kitchenWindowMaterial(label));
         film.position.set(x,base+2.10,-n);
         film.rotation.y=yaw;
         film.scale.set(groupWidth*.30,1.34,1);
         film.name='Rathdown House · Kitchen Works'+(label?' '+label:' window');
         scene.add(film);
        }
        part('steel',Math.min(.99,mid+.49/groups),.17,design.eaves/2,.055,design.eaves,.075);
       }
       part('historic',.5,.12,.19,len,.28,.22);
       continue;
      }
      const westOpenings=rathdown?rathdownWestOpenings[i]:null;
      if(westOpenings){
       windowCount+=addRathdownWestWindows(part,len,westOpenings);
       if(westOpenings.oculus){
        const centre=i===11?.555:.5;
        part('oculus shade',centre,.034,westOpenings.oculus,.91,.91,1);
        part('rim bradogueLimestone',centre,.065,westOpenings.oculus,1.08,1.08,1);
        for(const x of [-.21,-.105,0,.105,.21])
         part('steel',centre+x/len,.078,westOpenings.oculus,.032,.42,.035);
       }
      }
      const count=westOpenings?0:Math.max(1,Math.floor(len/(palette==='central'?3.65:palette==='library'?3.1:3.35)));
      const bay=len/Math.max(1,count);
      const libraryFront=palette==='library'&&on<-.48&&len>14;
      for(let j=0;j<count;j++) {
        const t=(j+.5)/count;
        const [x,n]=point(t,0);
        const doorDistance=door?Math.hypot(x-door.door[0],n-door.door[1]):Infinity;
        if(rathdown&&doorDistance<3.07&&ox>.82)continue;
        const nearDoor=doorDistance<(door?.dimensions.width??0)*.58+1.25;
        const auxiliaryDoor=rathdown&&on<-.80&&Math.hypot(x-secondaryRathdownDoor[0],n-secondaryRathdownDoor[1])<1.62;
        const top=roofLevel(design,point(t,0));
        for(let k=0;k<levels;k++){
          if(k===0&&(nearDoor||auxiliaryDoor||(feature.id===academicFrontId&&ox>.90&&len>30&&n<130)||(historicPorch&&Math.abs(t-.5)*len<2.03)))continue;
          const y=floor*(k+.55);
          if(y+floor*.40>top+.05)continue;
          if(palette==='central'){
            const width=bay*.81,h=floor*.80;
            part('shade',t,.075,y,width,h,.16);
            part((j+k)%5?'glass':'glassLight',t,.19,y,width-.22,h-.19,.07);
            part('steel',t+.10/count,.25,y,.055,h,.07);
            part('steel',t,.25,y-h*.20,width,.06,.05);
            if((j+k)%3===0)part('precast',t-.37/count,.31,y,.17,h,.34);
          }else if(palette==='library'){
            const horizontal=k===2||k===3;
            const wide=libraryFront&&(k===0||k===1);
            const width=bay*(wide?.82:horizontal?.74:k===4?.66:.28);
            const h=floor*(horizontal?.29:wide?.66:.69);
            part('shade',t,.105,y,width+.24,h+.26,.28);
            part((j+k)%4?'glass':'glassLight',t,.262,y,width,h,.052);
            part('polishedStone',t,.25,y-h*.55,width+.27,.16,.40);
            if(wide)part('steel',t+.12/count,.30,y,.045,h,.05);
            if(libraryFront&&(k===0||k===1||k===4))
             part('steel',t-.39/count,.40,y,.11,h+.25,.59);
          }else{
            const lowerHouse=feature.id==='way/307799384';
            const width=rathdown?Math.min(1.48,bay*(k===0?.48:.40)):bay*(historic?(lowerHouse?.32:.36):palette==='contemporary'?.64:.36);
            const h=rathdown?floor*(k===0?.63:.54):floor*(historic?.51:.58);
            if(rathdown&&k===0&&on<-.19){
             part('segmental bradoguePaint',t,.115,y,width+.30,h+.30,1);
             part('segmental shade',t,.155,y,width+.10,h+.09,1);
             part('segmental glass',t,.18,y,width,h,1);
             part('bradoguePaint',t,.248,y-.07,.058,h*.88,.043);
             part('bradoguePaint',t,.249,y+.05,width,.048,.043);
             part('bradoguePaint',t,.14,y-h*.57,width+.33,.12,.28);
            }else if(rathdown){
             part('bradoguePaint',t,.09,y,width+.25,h+.23,.18);
             part('shade',t,.19,y,width+.08,h+.07,.04);
             part('glass',t,.222,y,width,h,.035);
             for(const dx of [-width*.48,0,width*.48])part('bradoguePaint',t+dx/len,.252,y,.045,h,.045);
             for(const dy of [-h*.47,0,h*.47])part('bradoguePaint',t,.254,y+dy,width,.045,.045);
             part('bradoguePaint',t,.15,y-h*.57,width+.30,.12,.28);
            }else{
             part(historic?'historic':'precast',t,.09,y,width+.20,h+.17,.20);
             part(historic?'glass':(j+k+i)%4?'glass':'glassLight',t,.223,y,width,h,.055);
             if(historic){
              part('sash',t,.264,y,.065,h,.053);
              part('sash',t,.267,y+h*.12,width,.06,.055);
              if(!lowerHouse)part('sash',t,.267,y-h*.18,width,.036,.045);
              part('historic',t,.16,y-h*.54,width+.24,.17,.34);
              part(glassmanogue?'brickTrim':'historic',t,.12,y+h*.53,width+.29,glassmanogue?.30:.12,.21);
             }
            }
          }
          windowCount++;
        }
        if(palette==='central'){
          const column=j/count,[east,north]=point(column,0);
          const clearDoor=door&&Math.hypot(east-door.door[0],north-door.door[1])<door.dimensions.width/2+.70;
          const start=clearDoor?door.dimensions.height+1.65:0;
          part('precast',column,.26,(top+start)/2,.43,top-start,.62);
          for(let k=0;k<=levels;k++){
           const level=k*floor;
           if(level<=top-.1)part('precast',t,.30,level+.17,bay,.29,.67);
          }
        }
      }
      if(palette==='library'){
        part('polishedStone',.5,.16,.72,len,1.40,.32);
        if(libraryFront){
          part('harling',.5,.34,5.0,len,.63,.69);
          part('polishedStone',.5,.35,9.66,len,.25,.70);
          part('harling',.5,.21,14.55,len,.29,.40);
        }
      }
      if(broadstone&&on<-.28){
       for(const level of [1.05,floor-.12,design.eaves-.30])part('historic',.5,.24,level,len,.26,.45);
       const count=Math.max(2,Math.round(len/7));
       for(let j=0;j<=count;j++)part('historic',j/count,.21,design.eaves*.51,.56,design.eaves*.88,.36);
      }
      if(westOpenings){
       if(i===19){
        part('segmental bradogueLimestone',.775,.055,8.78,.44,.99,1);
        part('segmental shade',.775,.073,8.78,.25,.79,1);
        part('bradogueLimestone',.775,.118,8.38,.50,.092,.17);
       }
       part('rathdownPlinth',.5,.063,.20,len,.39,.18);
       part('bradogueLimestone',.5,.055,design.eaves-.23,len,.16,.15);
      }
      if(historic){
       part('slate',.5,.13,design.eaves-.06,len,.19,.42);
       for(const side of (rathdown?[Math.min(.12,.26/len),1-Math.min(.12,.26/len)]:[.07,.93])){
        for(let course=0;course<Math.ceil(design.eaves/.58);course++){
         part(feature.id==='way/396704721'?'terracotta':'historic',side,.084,course*.58+.24,
          rathdown?(course%2?.27:.45):(course%2?.34:.53),.47,rathdown?.075:.13);
        }
       }
      }
    }
    const name=feature.name||(palette==='library'?(feature.id==='way/1457282385'?'Academic Hub · north wing':'Academic Hub & Library'):null);
    labels.push({id:feature.id,name,palette,windowCount,wallMaterial:design.stone??palette,roof});
  }
  for (const [key,matrices] of Object.entries(batches)) {
    const [type,finish]=key.split('|')[0].split(' ');
    const geometry={segmental,oculus,rim:oculusRim}[type]??box;
    const mesh=new THREE.InstancedMesh(geometry,materials[finish??type],matrices.length);
    for(const [i,matrix] of matrices.entries())mesh.setMatrixAt(i,matrix);
    mesh.receiveShadow=true;
    mesh.name='Campus façade '+key;
    mesh.computeBoundingSphere();
    scene.add(mesh);
  }
  return labels;
}

// Provisional deck over the mapped track and the adjoining pedestrian corridor.
const bridgeEnds=[[321,-96],[347,-145]];
const [a,b]=bridgeEnds;
const span=Math.hypot(b[0]-a[0],b[1]-a[1]);
const direction=[(b[0]-a[0])/span,(b[1]-a[1])/span];
export const bridgeSupports=bridgeEnds.map(([x,n],i)=>{
  const along=i===0?.36:-.36;
  const [dx,dn]=direction;
  const coords=[[-4.25,-.56],[4.25,-.56],[4.25,.56],[-4.25,.56],[-4.25,-.56]]
    .map(([side,depth])=>[x+dx*(along+depth)+dn*side,n+dn*(along+depth)-dx*side]);
  return {id:'broadstone-bridge-support-'+i,kind:'building',coords};
});
export function addUnderpass(scene, groundHeight) {
  const clear=9;
  const x=(a[0]+b[0])/2,n=(a[1]+b[1])/2;
  const length=span;
  const underside=groundHeight(x,n)+clear;
  const g=new THREE.Group();
  g.name='Broadstone access-road underpass';
  g.position.set(x,underside,-n);
  g.rotation.y=Math.atan2(b[0]-a[0],a[1]-b[1]);
  function add(w,h,d,x,y,z,material) {
    const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),material);
    m.position.set(x,y,z);m.receiveShadow=true;g.add(m);
  }
  add(8.6,1.06,length,0,.53,0,materials.limestone);
  add(7.5,.12,length,0,1.11,0,materials.slate);
  for(const side of [-1,1]){
    add(.18,.22,length,side*4.1,1.12,0,materials.precast);
    const glass=new THREE.MeshPhysicalMaterial({color:0x9ebbc3,transparent:true,opacity:.36,
      roughness:.25,side:THREE.DoubleSide,depthWrite:false});
    const bays=Math.ceil(length/2.18),spacing=length/bays;
    for(let i=0;i<bays;i++)add(.055,1.70,spacing-.045,side*4.1,2.02,(i+.5)*spacing-length/2,glass);
    for(let i=0;i<=bays;i++)add(.16,1.87,.085,side*4.1,1.98,i*spacing-length/2,materials.steel);
    add(.10,.105,length,side*4.1,2.88,0,materials.steel);
    // The abutments sit at the two ends, away from the tram and footway.
    const [px,pn]=side===-1?a:b;
    const pierHeight=underside-groundHeight(px,pn);
    add(8.5,pierHeight,1.12,0,-pierHeight/2,side*(length/2-.36),materials.limestone);
  }
  const canvas=document.createElement('canvas');
  canvas.width=1536;canvas.height=128;
  const ctx=canvas.getContext('2d');
  ctx.fillStyle='#e8efeb';ctx.font='600 92px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
  const letters='GRANGEGORMAN';
  for(const [i,letter] of [...letters].entries())ctx.fillText(letter,(i+.5)*canvas.width/letters.length,68);
  const map=new THREE.CanvasTexture(canvas);map.colorSpace=THREE.SRGBColorSpace;
  const sign=new THREE.Mesh(new THREE.PlaneGeometry(30,1.72),
   new THREE.MeshBasicMaterial({map,transparent:true,depthWrite:false}));
  sign.position.set(4.21,2.03,.9);sign.rotation.y=Math.PI/2;
  sign.name='Grangegorman bridge lettering';
  g.add(sign);
  scene.add(g);
  return {centre:[x,n],ends:[a,b],clearance:clear,underside};
}

// The source snapshot still encloses the Academic Hub site with construction
// fencing. The open library needs one pedestrian passage on its campus side.
export function openLibraryApproach(features) {
  const zone=features.flatMap(feature=>{
    if(feature.id!=='way/1331424721')return [feature];
    const i=feature.coords.findIndex(([x,n])=>x===-195.4&&n===147.3);
    if(i===-1)throw Error('The library fence geometry has changed. Recheck the entrance approach.');
    const a=feature.coords[i],b=feature.coords[i+1];
    const t=(115-a[1])/(b[1]-a[1]),half=2.8/Math.hypot(a[0]-b[0],a[1]-b[1]);
    const edge=fraction=>a.map((value,j)=>value+(b[j]-value)*fraction);
    return [
      {...feature,coords:feature.coords.slice(0,i+1).concat([edge(t-half)])},
      {...feature,id:feature.id+'/open-library',coords:[edge(t+half)].concat(feature.coords.slice(i+1))},
    ];
  });
  zone.push({id:'prototype/library-approach',kind:'road',name:'',
    coords:[[-217,112.7],[-201.7,115],[-188,113]],
    tags:{highway:'footway',surface:'paving_stones'}});
  return zone;
}
