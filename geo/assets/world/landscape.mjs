import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {ribbon} from './exterior.mjs';
import {groundFinish} from './surfaces.mjs';

const bark=new THREE.MeshStandardMaterial({color:0x645042,roughness:1});
const foliage=new THREE.MeshStandardMaterial({roughness:.93,side:THREE.DoubleSide});
const wood=new THREE.CylinderGeometry(.57,1,1,7);
const leaf=new THREE.BufferGeometry();
leaf.setAttribute('position',new THREE.Float32BufferAttribute([
 0,0,0,-.43,.55,0,0,1,.07,.43,.55,-.07,
],3));
leaf.setIndex([0,1,2,0,2,3]);
leaf.computeVertexNormals();
const leafCluster=mergeGeometries([
 leaf.clone().scale(.57,.62,.64).rotateZ(-.62).rotateY(.2).translate(-.19,.30,.12),
 leaf.clone().scale(.55,.74,.55).rotateZ(.53).rotateY(1.16).translate(.22,.22,-.19),
 leaf.clone().scale(.69,.66,.67).rotateZ(.1).rotateY(-1.4).translate(.09,.63,.13),
 leaf.clone().scale(.57,.68,.53).rotateZ(-.46).rotateY(-.83).translate(-.22,-.16,-.22),
]);

function generator(seed) {
 return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
}
const vector=(x,y,z)=>new THREE.Vector3(x,y,z);
const vertical=vector(0,1,0);
const hues=[0x354923,0x47602d,0x586b33,0x6a7337,0x788443,0x72613a].map(c=>new THREE.Color(c));
const shrubHues=[0x454d2f,0x59623b,0x62623c,0x77704b,0x9a895b].map(c=>new THREE.Color(c));
const dryPlantHues=[0x88754b,0x94835a,0x756841,0x5e653e].map(c=>new THREE.Color(c));

export function addPlanting(parent,plants,name) {
 const branches=[],leaves=[];
 function branch(a,b,r){
  const delta=b.clone().sub(a);
  const rotation=new THREE.Quaternion().setFromUnitVectors(vertical,delta.clone().normalize());
  branches.push(new THREE.Matrix4().compose(a.clone().lerp(b,.5),rotation,vector(r,delta.length(),r)));
 }
 function spray(centre,radius,size,count,palette,random) {
  for(let i=0;i<count;i++){
   const angle=random()*Math.PI*2,span=random()**.5*radius;
   const point=centre.clone().add(vector(Math.cos(angle)*span,(random()-.46)*radius,Math.sin(angle)*span));
   const rotation=new THREE.Quaternion().setFromEuler(new THREE.Euler(random()*2.8-1.4,angle,random()*1.8-.9));
   const length=size*(.58+random()*.76);
   leaves.push([new THREE.Matrix4().compose(point,rotation,vector(.83*length,length,length)),
    palette[Math.floor(random()*palette.length)]]);
  }
 }
 for(const {x,y,z,height,width,young=false,shrub=false,winter=false,seed} of plants){
  const random=generator(seed),ground=vector(x,y,z);
  if(shrub){
   const spread=width/2;
   if(shrub==='grasses'){
    for(let i=0;i<18;i++){
     const angle=i*2.39996,reach=spread*(.24+random()*.82);
     const tip=ground.clone().add(vector(Math.cos(angle)*reach,height*(.64+random()*.42),Math.sin(angle)*reach));
     branch(ground,tip,.005);
     spray(tip,spread*.10,height*.19,2,dryPlantHues,random);
    }
    continue;
   }
   for(let i=0;i<5;i++){
    const angle=random()*Math.PI*2,span=spread*(.18+random()*.5);
    const tip=ground.clone().add(vector(Math.cos(angle)*span,height*(.57+random()*.37),Math.sin(angle)*span));
    branch(ground,tip,.013);
    spray(tip,spread*.54,spread*(winter?.41:.63),23,shrubHues,random);
    spray(ground.clone().lerp(tip,.57),spread*.45,spread*(winter?.40:.6),12,shrubHues,random);
   }
   continue;
  }
  const radius=width/2,leanX=radius*(random()-.44)*.3,leanZ=radius*(random()-.44)*.3;
  const trunk=t=>ground.clone().add(vector(leanX*t*t,height*t,leanZ*t*t));
  branch(ground,trunk(.48),height*(young?.018:.023));
  branch(trunk(.48),trunk(.79),height*.013);
  branch(trunk(.79),trunk(.97),height*.008);
  const limbs=winter?(young?13:19):young?10:16;
  for(let i=0;i<limbs;i++){
   const angle=(i+random()*.55)*2.39996;
   const level=i/(limbs-1);
   const origin=trunk(.38+.47*level);
   const span=radius*(.44+.55*Math.sin(Math.PI*(.08+.92*level)));
   const tip=origin.clone().add(vector(Math.cos(angle)*span,height*(.12+.08*random()),Math.sin(angle)*span));
   branch(origin,tip,height*(.0105-.006*level));
   for(const direction of [-1,1]){
    const a=angle+direction*(.35+random()*.39);
    const twig=tip.clone().add(vector(Math.cos(a)*span*.28,height*.061,Math.sin(a)*span*.28));
    branch(origin.clone().lerp(tip,.61),twig,height*.0035);
    if(winter){
     const fork=tip.clone().lerp(twig,.47);
     for(const side of [-1,1]){
      const angle=a+side*.48;
      const end=fork.clone().add(vector(Math.cos(angle)*span*.21,height*(.075+.03*random()),Math.sin(angle)*span*.21));
      branch(fork,end,height*.0018);
      branch(end,end.clone().add(vector(Math.cos(angle+.44)*span*.09,height*.045,Math.sin(angle+.44)*span*.09)),height*.0009);
     }
    }else{
     spray(twig,radius*(young?.24:.33),height*(young?.067:.079),young?29:47,hues,random);
    }
   }
  }
 }
 const limbs=new THREE.InstancedMesh(wood,bark,branches.length);
 branches.forEach((matrix,i)=>limbs.setMatrixAt(i,matrix));
 limbs.name=name+' · trunks and branches';limbs.castShadow=true;limbs.receiveShadow=true;parent.add(limbs);
 if(!leaves.length)return;
 const crowns=new THREE.InstancedMesh(leafCluster,foliage,leaves.length);
 leaves.forEach(([matrix,color],i)=>{crowns.setMatrixAt(i,matrix);crowns.setColorAt(i,color);});
 crowns.name=name+' · foliage';crowns.castShadow=true;crowns.receiveShadow=true;parent.add(crowns);
}

const finish=(color)=>new THREE.MeshStandardMaterial({color,roughness:.94});
const soil=finish(0x514537),stone=finish(0x9a978a),seatConcrete=finish(0x62615b);
const rust=finish(0x774f3c),poleMetal=finish(0x343d46),lampGlass=finish(0xc0caca);
const seatTimber=[0x756c57,0x645d4e,0x6c6654].map(finish);
let winterGround;
function winterGroundFinish(){
 if(winterGround)return winterGround;
 const canvas=document.createElement('canvas');
 canvas.width=128;canvas.height=128;
 const ctx=canvas.getContext('2d'),random=generator(314);
 const tones=['#4a462e','#504a32','#5b5837','#625e39','#5f6039','#44482e'];
 ctx.fillStyle=tones[0];ctx.fillRect(0,0,128,128);
 for(let i=0;i<2000;i++){
  ctx.fillStyle=tones[Math.floor(random()*tones.length)];
  ctx.fillRect(Math.floor(random()*128),Math.floor(random()*128),1+random()*5,1+random()*3);
 }
 const map=new THREE.CanvasTexture(canvas);
 map.colorSpace=THREE.SRGBColorSpace;
 map.wrapS=map.wrapT=THREE.RepeatWrapping;
 map.repeat.set(.70,.70);
 winterGround=new THREE.MeshStandardMaterial({map,roughness:.98});
 return winterGround;
}


function contains(poly,x,n){
 return poly.reduce((hit,[a,b],i)=>{
  const [c,d]=poly[(i+1)%poly.length];
  return (b>n)!==(d>n)&&x<a+(n-b)*(c-a)/(d-b)?!hit:hit;
 },false);
}

function plantBed(scene,bed,heightAt,pavedArea,{trees,count,seed,name,winter=false,level=.125,blocked=()=>false}){
 const poly=bed.coords;
 pavedArea(poly,winter?winterGroundFinish():soil,level,name+' soil',winter?2:0);
 ribbon(scene,poly,[[.075,level-.06],[.075,level+.035],[-.075,level+.035],[-.075,level-.06]],
  stone,heightAt,name+' edge');
 const east=poly.map(p=>p[0]),north=poly.map(p=>p[1]);
 const [a,b]=[Math.min(...east),Math.min(...north)];
 const [w,d]=[Math.max(...east)-a,Math.max(...north)-b];
 const random=generator(seed),plants=[];
 const add=(x,n,height,width,shrub)=>{
  const margin=shrub?width*.38:.5;
  if(blocked(x,n)||![[x-margin,n],[x+margin,n],[x,n-margin],[x,n+margin]].every(p=>contains(poly,...p)))return;
  plants.push({x,y:heightAt(x,n)+level-.02,z:-n,height,width,shrub,young:height<6,winter,seed:Math.floor(random()*1e8)});
 };
 for(const [x,n,height,width] of trees)add(x,n,height,width,false);
 for(let i=0,added=0;i<count*12&&added<count;i++){
  const before=plants.length;
  const x=a+w*random(),n=b+d*random(),growth=random();
  const height=winter?.12+.47*growth**2:.24+.52*growth;
  const grass=winter&&growth>.70;
  add(x,n,height,grass?.45+.32*random():.52+.64*random(),grass?'grasses':true);
  added+=plants.length-before;
 }
 addPlanting(scene,plants,name);
}

function addPaving(pavedArea){
 const canvas=document.createElement('canvas');
 canvas.width=512;canvas.height=512;
 const ctx=canvas.getContext('2d');
 ctx.fillStyle='#938e85';ctx.fillRect(0,0,512,512);
 const colours=['#bfb9af','#c4bcb1','#b6afa5','#bbb5ad','#c5c0b5'];
 const bands=['#a39790','#aa9e96','#a69c96','#a89b94','#a49791'];
 for(let row=0;row<20;row++){
  const palette=row>=6&&row<11?bands:colours;
  for(let col=-1;col<16;col++){
   ctx.fillStyle=palette[(row*7+col*3+palette.length)%palette.length];
   ctx.fillRect(col*32+(row%2)*16+.7,row*25.6+.7,30.6,24.2);
  }
 }
 const map=new THREE.CanvasTexture(canvas);
 map.colorSpace=THREE.SRGBColorSpace;
 map.wrapS=map.wrapT=THREE.RepeatWrapping;
 map.anisotropy=4;
 const material=new THREE.MeshStandardMaterial({map,roughness:1});
 // Follow the mapped footway and the setbacks along the East Quad facade.
 const mesh=pavedArea([[55,-61.8],[73,-62.8],[112,-74.7],[150,-85.5],[163,-89.7],[162,-98],[150,-109.6],
  [132,-104.5],[131.7,-108.2],[86,-105.6],[87.5,-91],[63,-83],[57,-75]],
  material,.101,'East Quad · banded forecourt paving',4);
 const uv=mesh.geometry.attributes.uv;
 const tx=.956,tn=-.293;
 for(let i=0;i<uv.count;i++){
  const x=uv.getX(i)-55,n=uv.getY(i)+62.7;
  uv.setXY(i,(x*tx+n*tn)/3.2,(-x*tn+n*tx)/3.55);
 }
 uv.needsUpdate=true;
}

const blockGeometry=new THREE.BoxGeometry(1,1,1);
function addBlock(group,material,x,y,z,width,height,depth){
 const block=new THREE.Mesh(blockGeometry,material);
 block.position.set(x,y,z);
 block.scale.set(width,height,depth);
 block.castShadow=block.receiveShadow=true;
 group.add(block);
 return block;
}

function addSeat(scene,heightAt,{id,edge,sections},entrance){
 // The concrete follows the bed edge and turns back at the rounded end.
 const curve=new THREE.CatmullRomCurve3(edge.map(([x,n])=>vector(x,0,n)));
 const outline=curve.getPoints(32).map(p=>[p.x,p.z]);
 const rim=ribbon(scene,outline,[[.40,.08],[.40,.43],[.33,.51],[-.35,.51],[-.40,.43],[-.40,.08]],
  seatConcrete,heightAt,'East Quad · concrete seating edge '+id);
 rim.castShadow=true;
 let slats=0;
 for(const [from,to] of sections){
  const count=Math.floor(curve.getLength()*(to-from)/.111);
  const a=curve.getPointAt(from),b=curve.getPointAt(to);
  const group=new THREE.Group();
  group.name='East Quad · timber seat and backrest';
  group.position.set((a.x+b.x)/2,heightAt((a.x+b.x)/2,(a.z+b.z)/2),-(a.z+b.z)/2);
  group.rotation.y=Math.atan2(b.z-a.z,b.x-a.x);
  for(let i=0;i<count;i++){
   const x=(i-(count-1)/2)*.111;
   addBlock(group,seatTimber[i%3],x,.548,.02,.094,.069,.51);
   const back=addBlock(group,seatTimber[i%3],x,.739,.23,.094,.37,.056);
   back.rotation.x=.18;
  }
  slats+=count;
  scene.add(group);
 }
 const centre=curve.getPointAt(.48),position=[centre.x,centre.z];
 return {edge:outline,info:{
  kind:'concrete_planting_edge_with_timber_seating',bed:id,position,sections:sections.length,slats,
  entranceDistance:Math.hypot(position[0]-entrance.mainWallMidpoint[0],position[1]-entrance.mainWallMidpoint[1]),
 }};
}

const eastQuadBeds=[
  {id:'way/1208522273',trees:[[82,-74.7,5.5,2.4],[87.6,-77.2,5,2.1]],count:51,
   edge:[[78.8,-71],[81,-71.7],[85.5,-73],[89.1,-74.1],[91.4,-74.6],[92.3,-75.6],[92.1,-77]],
   sections:[[.12,.33],[.38,.61]]},
  {id:'way/1208522270',trees:[[102.5,-83.6,5.9,2.6],[107.3,-82.4,5,2.2]],count:59,
   edge:[[98.2,-77.6],[100,-76.9],[104.2,-78.2],[108.4,-79.7]],sections:[[.24,.49]],
   returnEdge:[[109.2,-86.91],[106.5,-89.12],[105.2,-89.86],[103.2,-88.85],
    [101,-87.77],[98.6,-86.59],[97.25,-85.35]]},
  {id:'way/1208522272',trees:[[126.1,-94.8,11.6,8.5],[134.7,-94.2,10.5,7.3],[139,-93,5.5,2.8]],count:80},
  {id:'way/1208522271',trees:[[149,-95.5,5.1,2.4]],count:30},
];
export const eastQuadBedIds=new Set(eastQuadBeds.map(bed=>bed.id));

function addEastQuadIngroundLights(scene,footprint,entrance,heightAt){
 const [right,left]=entrance.face;
 const rightIndex=footprint.indexOf(right),leftIndex=footprint.indexOf(left);
 const runs=[
  [footprint[leftIndex+1],footprint[leftIndex+2],16],
  [footprint[rightIndex-2],footprint[rightIndex-1],10],
 ];
 const bezel=finish(0x807d72);
 const diffuser=new THREE.MeshStandardMaterial({color:0xe9e0ca,emissive:0xffe6bc,emissiveIntensity:.42,roughness:.65});
 let total=0;
 for(const [a,b,count] of runs){
  const span=Math.hypot(b[0]-a[0],b[1]-a[1]);
  const dx=(b[0]-a[0])/span,dn=(b[1]-a[1])/span;
  for(let i=0;i<count;i++){
   const along=(i+.5)*span/count;
   const x=a[0]+along*dx-dn*.80,n=a[1]+along*dn+dx*.80;
   const y=heightAt(x,n)+.105;
   const length=i%2===0?.85:1.55;
   const rim=addBlock(scene,bezel,x,y,-n,length+.045,.035,.086);
   const lens=addBlock(scene,diffuser,x,y+.015,-n,length,.012,.057);
   rim.rotation.y=lens.rotation.y=Math.atan2(dn,dx);
   rim.castShadow=lens.castShadow=false;
   total++;
  }
 }
 return total;
}

export function addEastQuadForecourt(scene,features,entrance,heightAt,pavedArea){
 addPaving(pavedArea);
 const footprint=features.find(f=>f.id===entrance.source)?.coords;
 const ingroundLights=footprint?addEastQuadIngroundLights(scene,footprint,entrance,heightAt):0;
 // Larger stone flags fill the recessed doorway before meeting the banded paving.
 pavedArea([[87.82,-90.68],[96.14,-91.22],[96.14,-103.31],[95.73,-105.19],[86.34,-104.01]],
  groundFinish('granite'),.118,'East Quad · stone entrance apron',3);
 const seating=[],outlines=[];
 for(const [i,layout] of eastQuadBeds.entries()){
  const bed=features.find(f=>f.id===layout.id);
  if(!bed)continue;
  outlines.push(bed.coords);
  const seat=layout.edge?addSeat(scene,heightAt,layout,entrance):null;
  const insideSeat=layout.returnEdge?addSeat(scene,heightAt,{...layout,edge:layout.returnEdge,
   sections:[[.28,.55]]},entrance):null;
  if(seat)seating.push(insideSeat?{...seat.info,entranceFacingSeat:insideSeat.info.position}:seat.info);
  const benchEdge=[...(seat?.edge??[]),...(insideSeat?.edge??[])];
  plantBed(scene,bed,heightAt,pavedArea,{...layout,name:'East Quad · planted bed '+layout.id,seed:17+i*91,
   winter:true,blocked:(x,n)=>benchEdge.some(([a,b])=>Math.hypot(a-x,b-n)<.91)});
 }
 ribbon(scene,[[130.7,-84.4],[134.3,-85.6],[140.4,-87.5],[142.7,-88.5]],
  [[.04,.086],[.25,.47],[-.06,.47],[-.10,.086]],rust,heightAt,'East Quad · weathering steel garden edge');

 const poles=[[77,-67.8],[92,-71.8],[109.4,-76.3],[127.9,-82.1],[143.1,-87],[105,-94.3]];
 const shaft=new THREE.CylinderGeometry(.077,.102,3.8,10);
 const lens=new THREE.CylinderGeometry(.076,.076,.31,10);
 const cap=new THREE.CylinderGeometry(.082,.082,.14,10);
 for(const [x,n] of poles){
  const y=heightAt(x,n)+.085;
  for(const [geometry,material,lift] of [[shaft,poleMetal,1.90],[lens,lampGlass,3.955],[cap,poleMetal,4.18]]){
   const mesh=new THREE.Mesh(geometry,material);
   mesh.position.set(x,y+lift,-n);
   mesh.castShadow=true;
   scene.add(mesh);
  }
 }
 return {paving:{created:true,lightMarkers:poles.length,ingroundLights},seating,
  blocks:(x,n)=>outlines.some(poly=>contains(poly,x,n))};
}

export function addBroadstoneWalkLandscape(scene,features,heightAt){
 const feature=id=>features.find(f=>f.id===id);
 const path=feature('way/645497388').coords.slice(0,3);
 const paved=groundFinish('asphalt').clone();
 paved.color.setHex(0x8c939a);
 ribbon(scene,path,[[3.65,.089],[-3.65,.089]],paved,heightAt,'Broadstone Walk · asphalt approach');
 const approach=feature('way/998610131').coords.slice(1).concat([[345.9,-129.0],[350.4,-126.1]]);
 for(const offset of [-2.7,.0,2.7]){
  ribbon(scene,approach,[[offset+.16,.115],[offset-.16,.115]],groundFinish('band'),heightAt,
   'Broadstone Walk · warm paving band');
 }

 const concrete=finish(0x817e73),random=generator(603);
 const ivyColors=[0x304c2e,0x405e35,0x5b6b40,0x78814e,0x4c5136].map(c=>new THREE.Color(c));
 const vines=[],plants=[];
 for(const [id,xmin,xmax] of [
  ['way/998785438',279,347],
  ['way/998785437',281,332],
 ]){
  const coords=feature(id).coords.filter(([x])=>x>=xmin&&x<=xmax);
  for(let i=1;i<coords.length;i++){
   const a=coords[i-1],b=coords[i],dx=b[0]-a[0],dn=b[1]-a[1],span=Math.hypot(dx,dn);
   const nx=dn/span,nn=-dx/span;
   const bed=[a,b].map(([x,n])=>[x+nx*.65,n+nn*.65]);
   ribbon(scene,bed,[[.13,.09],[.13,.31],[-.13,.31],[-.13,.09]],concrete,heightAt,'Broadstone Walk · raised planter edge');
   const patches=Math.ceil(span/4.3);
   for(let j=0;j<patches;j++){
    const t=(j+.37)/patches;
    const originX=a[0]+t*dx,originN=a[1]+t*dn;
    const height=(id==='way/998785438'?2.9:1.55)+random()*.78;
    for(let k=0;k<57;k++){
     const along=(random()-.5)*(1.12+random()*.83),distance=(random()**1.7)*height;
     const x=originX+along*dx/span+nx*(.48+random()*.12);
     const n=originN+along*dn/span+nn*(.48+random()*.12);
     const size=.13+random()*.19;
     const tilt=new THREE.Quaternion().setFromEuler(new THREE.Euler((random()-.5)*1.5,Math.atan2(nx,-nn),random()*1.9));
     const matrix=new THREE.Matrix4().compose(vector(x,heightAt(x,n)+height-distance,-n),tilt,vector(size,size,size));
     vines.push([matrix,ivyColors[Math.floor(random()*ivyColors.length)]]);
    }
   }
  }
 }

 const verge=feature('way/1279653065').coords;
 for(let i=0;i<230&&plants.length<35;i++){
  const x=203+71*random(),n=-121+27*random();
  if(!contains(verge,x,n))continue;
  plants.push({x,y:heightAt(x,n),z:-n,height:.24+random()*.40,width:.55+random()*.55,shrub:true,seed:Math.floor(random()*1e8)});
 }
 addPlanting(scene,plants,'Broadstone Walk · verge ground cover');

 const ivy=new THREE.InstancedMesh(leafCluster,foliage,vines.length);
 vines.forEach(([matrix,color],i)=>{ivy.setMatrixAt(i,matrix);ivy.setColorAt(i,color);});
 ivy.name='Broadstone Walk · retaining-wall ivy';
 ivy.receiveShadow=true;
 scene.add(ivy);
}

export function addCampusLandscape(scene,features,heightAt,blocked,pavedArea){
 const bed=features.find(f=>f.id==='way/1126932695');
 if(bed)plantBed(scene,bed,heightAt,pavedArea,{trees:[[390,-139,4.5,1.95],[401,-141.4,4.9,2.2]],
  count:33,seed:284,level:.119,name:'Broadstone Plaza · planted bed',blocked});
}
