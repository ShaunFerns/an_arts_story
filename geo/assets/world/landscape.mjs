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
const evergreenHues=[0x304b29,0x405e2b,0x587035,0x6f813b].map(c=>new THREE.Color(c));
const dryPlantHues=[0x88754b,0x94835a,0x756841,0x5e653e].map(c=>new THREE.Color(c));


// City reference precinct: retain surveyed/photograph-led plant locations and
// dimensions, but build sculptural crowns instead of thousands of double-sided
// individual leaves. The narrative game's original landscape remains intact.
let cityPlanting=null;
export function setCampusPlantingProfile(profile){cityPlanting=profile;}
const crownMaterial=new THREE.MeshStandardMaterial({color:0xffffff,roughness:.95,flatShading:true});
const crownLow=new THREE.IcosahedronGeometry(1,0),crownHigh=new THREE.IcosahedronGeometry(1,1);
const mobileStem=new THREE.CylinderGeometry(.6,1,1,5);
const leafPalette=[0x718c51,0x809b5c,0x618052,0x8b9b61,0x57754a].map(c=>new THREE.Color(c));
const hedgePalette=[0x63814d,0x79935c,0x567348].map(c=>new THREE.Color(c));
function addStyledPlanting(parent,plants,name,mobile){
 const cells=new Map();
 function cell(x,z){
  const k=Math.floor(x/32)+','+Math.floor(z/32);
  if(!cells.has(k))cells.set(k,{stem:[],crown:[]});return cells.get(k);
 }
 function shape(bucket,x,y,z,sx,sy,sz,r,palette){
  const q=new THREE.Quaternion().setFromEuler(new THREE.Euler((r()-.5)*.24,r()*Math.PI,0));
  bucket.crown.push([new THREE.Matrix4().compose(vector(x,y,z),q,vector(sx,sy,sz)),palette[Math.floor(r()*palette.length)]]);
 }
 function stem(bucket,a,b,w){
  const delta=b.clone().sub(a);if(delta.length()<.015)return;
  bucket.stem.push(new THREE.Matrix4().compose(a.clone().lerp(b,.5),new THREE.Quaternion().setFromUnitVectors(vertical,delta.clone().normalize()),vector(w,delta.length(),w)));
 }
 for(const {x,y,z,height:h,width,young=false,shrub=false,winter=false,seed} of plants){
  if(h<=0||width<=0)continue;
  const r=generator(seed),bucket=cell(x,z),g=vector(x,y,z),w=width/2;
  if(shrub){
   if(shrub==='grasses'||shrub==='multistem'||winter){
    const num=shrub==='multistem'?8:mobile?5:9;
    for(let i=0;i<num;i++){const a=i*2.39996,reach=w*(.3+r()*.65),top=vector(x+Math.cos(a)*reach,y+h*(.6+r()*.4),z+Math.sin(a)*reach);
     stem(bucket,g,top,shrub==='multistem'?.009:.013);
     if(!winter&&shrub!=='multistem')shape(bucket,top.x,top.y-.06,top.z,w*.10,h*.19,w*.11,r,hedgePalette);}
    continue;
   }
   const clipped=['hedge','clipped','mound'].includes(shrub),n=clipped?3:mobile?2:4;
   for(let i=0;i<n;i++){const a=i*2.39996,reach=i===0?0:w*.35;
    shape(bucket,x+Math.cos(a)*reach,y+h*.52,z+Math.sin(a)*reach,w*(i===0?.85:.58),h*(clipped?.53:.47),w*(i===0?.85:.58),r,hedgePalette);}
   continue;
  }
  const top=vector(x+w*(r()-.5)*.13,y+h*.82,z+w*(r()-.5)*.13);
  stem(bucket,g,top,Math.max(.055,h*.024));
  for(let i=0;i<(young?4:6);i++){
   const a=i*2.39996,reach=w*(.45+r()*.22),dy=h*(.57+r()*.23),tip=vector(x+Math.cos(a)*reach,y+dy,z+Math.sin(a)*reach);
   stem(bucket,g.clone().lerp(top,.54+r()*.24),tip,Math.max(.018,h*.007));
   if(!winter)shape(bucket,tip.x,tip.y+.03*h,tip.z,w*.54,h*.18,w*.53,r,leafPalette);
  }
  if(!winter)shape(bucket,top.x,y+h*.81,top.z,w*.59,h*.20,w*.59,r,leafPalette);
 }
 for(const [k,b] of cells){
  if(b.stem.length){const m=new THREE.InstancedMesh(mobileStem,bark,b.stem.length);b.stem.forEach((v,i)=>m.setMatrixAt(i,v));m.name=name+' · sculptural trunks '+k;m.computeBoundingSphere();parent.add(m);}
  if(b.crown.length){const m=new THREE.InstancedMesh(mobile?crownLow:crownHigh,crownMaterial,b.crown.length);b.crown.forEach(([v,c],i)=>{m.setMatrixAt(i,v);m.setColorAt(i,c);});m.name=name+' · sculptural crowns '+k;m.computeBoundingSphere();parent.add(m);}
 }
}

export function addPlanting(parent,plants,name) {
 if(cityPlanting)return addStyledPlanting(parent,plants,name,cityPlanting==='mobile');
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
   if(shrub==='multistem'){
    for(let i=0;i<9;i++){
     const angle=i*2.39996,reach=spread*(.38+random()*.62),tip=ground.clone().add(vector(Math.cos(angle)*reach,height*(.55+random()*.45),Math.sin(angle)*reach));
     branch(ground.clone().add(vector(Math.cos(angle)*.10,0,Math.sin(angle)*.10)),tip,.011+random()*.009);
     for(const side of [-1,1]){const a=angle+side*.65;const fork=ground.clone().lerp(tip,.55);const end=tip.clone().add(vector(Math.cos(a)*spread*.22,height*.12,Math.sin(a)*spread*.22));branch(fork,end,.004);}
    }continue;
   }
   if(shrub==='hedge'){
    // Overlapping crowns keep the hedge continuous with fewer leaf instances
    // than a row of individual specimen shrubs.
    for(let i=0;i<6;i++){
     const angle=i*2.39996,reach=spread*(i===0?0:.45+random()*.23);
     const tip=ground.clone().add(vector(Math.cos(angle)*reach,height*(.57+random()*.21),Math.sin(angle)*reach));
     spray(tip,spread*.44,spread*.26,25,evergreenHues,random);
     if(i%2===0){
      const base=ground.clone().lerp(tip,.53);
      spray(base,spread*.38,spread*.22,16,evergreenHues,random);
     }
    }
    continue;
   }
   if(shrub==='clipped'||shrub==='mound'){
    const palette=evergreenHues;
    for(let i=0;i<11;i++){
     const angle=i*2.39996,reach=spread*(i===0?0:.58+random()*.22);
     const tip=ground.clone().add(vector(Math.cos(angle)*reach,height*(shrub==='clipped'?.72:.48+.35*(1-reach/spread)),Math.sin(angle)*reach));
     branch(ground,tip,.012);spray(tip,spread*.40,spread*.20,35,palette,random);
    }
    continue;
   }
   if(shrub==='grasses'){
    for(let i=0;i<18;i++){
     const angle=i*2.39996,reach=spread*(.24+random()*.82);
     const tip=ground.clone().add(vector(Math.cos(angle)*reach,height*(.64+random()*.42),Math.sin(angle)*reach));
     branch(ground,tip,.005);
     spray(tip,spread*.10,height*.19,2,dryPlantHues,random);
    }
    continue;
   }
   const palette=shrub==='evergreen'?evergreenHues:shrubHues;
   for(let i=0;i<5;i++){
    const angle=random()*Math.PI*2,span=spread*(.18+random()*.5);
    const tip=ground.clone().add(vector(Math.cos(angle)*span,height*(.57+random()*.37),Math.sin(angle)*span));
    branch(ground,tip,.013);
    spray(tip,spread*.54,spread*(winter?.41:.63),23,palette,random);
    spray(ground.clone().lerp(tip,.57),spread*.45,spread*(winter?.40:.6),12,palette,random);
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
 // Separate spatial cells allow frustum culling without changing plant placement.
 const cells=new Map();
 function cell(matrix){
  const [x,,z]=matrix.elements.slice(12,15),key=Math.floor(x/32)+','+Math.floor(z/32);
  if(!cells.has(key))cells.set(key,{branches:[],leaves:[]});
  return cells.get(key);
 }
 for(const matrix of branches)cell(matrix).branches.push(matrix);
 for(const leaf of leaves)cell(leaf[0]).leaves.push(leaf);
 for(const [key,items] of cells){
  if(items.branches.length){
   const limbs=new THREE.InstancedMesh(wood,bark,items.branches.length);
   items.branches.forEach((matrix,i)=>limbs.setMatrixAt(i,matrix));
   limbs.name=name+' · trunks and branches '+key;limbs.castShadow=true;limbs.receiveShadow=true;
   limbs.computeBoundingSphere();parent.add(limbs);
  }
  if(items.leaves.length){
   const crowns=new THREE.InstancedMesh(leafCluster,foliage,items.leaves.length);
   items.leaves.forEach(([matrix,color],i)=>{crowns.setMatrixAt(i,matrix);crowns.setColorAt(i,color);});
   crowns.name=name+' · foliage '+key;crowns.castShadow=true;crowns.receiveShadow=true;
   crowns.computeBoundingSphere();parent.add(crowns);
  }
 }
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

function plantBed(scene,bed,heightAt,pavedArea,{trees,count,seed,name,winter=false,level=.125,grassHeight=1,blocked=()=>false}){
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
  add(x,n,grass?height*grassHeight:height,grass?.45+.32*random():.52+.64*random(),grass?'grasses':true);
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
 // Close the unpaved triangular return between the boundary pillar,
 // the north-west EQ brick corner and the railings. The photographed
 // pedestrian apron is hard surfaced; the mapped flower beds are separate.
 pavedArea([[57,-75],[61,-70.7],[64.1,-74.7],[63.1,-82.7],[58,-98.3],[55.6,-87],[56.5,-84.2],[57.3,-83.6],[57.9,-80]],
  groundFinish('granite'),.113,'East Quad · boundary wall paved return',4);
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

// Photos 76–85 show a continuous block-paved pedestrian realm, with
// contrasting transverse bands and separate grass / hedge islands.
// Approximate surface extents follow mapped paths and building corners;
// the mapped lawn polygons remain above this low backing layer.
function addPhotoCampusSurfaces(scene,features,heightAt,pavedArea){
 const canvas=document.createElement('canvas');canvas.width=512;canvas.height=512;
 const ctx=canvas.getContext('2d');ctx.fillStyle='#77736b';ctx.fillRect(0,0,512,512);
 const tones=['#a6a097','#b0aaa0','#b9b2a7','#a39d92'];
 const dark=['#8c867c','#948d82','#9d968a'];
 for(let row=0;row<32;row++)for(let col=-1;col<16;col++){
  const palette=row>=12&&row<17?dark:tones;
  ctx.fillStyle=palette[((row*7+col*3)%palette.length+palette.length)%palette.length];
  ctx.fillRect(col*32+(row%2)*16+.65,row*16+.65,30.7,14.7);
 }
 const map=new THREE.CanvasTexture(canvas);map.colorSpace=THREE.SRGBColorSpace;
 map.wrapS=map.wrapT=THREE.RepeatWrapping;map.anisotropy=4;
 const material=new THREE.MeshStandardMaterial({map,roughness:1});
 function court(outline,name,origin,direction){
  const mesh=pavedArea(outline,material,.030,name,4);
  if(!mesh)return;
  const uv=mesh.geometry.attributes.uv;
  const [dx,dn]=direction;
  for(let i=0;i<uv.count;i++){
   const x=uv.getX(i)-origin[0],n=uv.getY(i)-origin[1];
   uv.setXY(i,(x*dx+n*dn)/4.8,(-x*dn+n*dx)/5.4);
  }
  uv.needsUpdate=true;
 }
 // Main pedestrian route, from Rathdown toward Central Quad. Width is
 // inferred from the photographed tree pits, mapped path and lawn edges.
 court([[-48,-2],[-61,10],[-76,24],[-91,36],[-108,49],[-125,60],
  [-143,68],[-162,79],[-176,89],[-180,101],[-174,108],[-169,110],
  [-163,102],[-152,97],[-143,91],[-108,78],[-103,72],[-112,62],
  [-97,51],[-83,40],[-69,29],[-56,17],[-43,5]],'Photo-led · Central Quad and Rathdown banded pedestrian plaza',[-48,-2],[.76,-.65]);
 // Central Quad courtyard and southern building frontage, tied to the
 // mapped recessed wings. Keep existing courtyard lawn geometry visible.
 court([[-170,114],[-165,153],[-112.4,146.2],[-112.8,143.5],
  [-122.3,142.3],[-127.4,107.9],[-153.2,111.4]],'Photo-led · Central Quad courtyard block paving',[-170,114],[.985,-.17]);
 // Greenway Hub west approach and bandstand crossing: compacted buff
 // aggregate follows the actual mapped paths, leaving grass islands.
 const compacted=groundFinish('compacted');
 for(const id of ['way/1339513265','way/1339513266','way/1354762385','way/1354762387','way/1354762388','way/1354762389']){
  const path=features.find(f=>f.id===id);
  if(!path)continue;
  const half=id==='way/1339513265'?1.65:1.05;
  ribbon(scene,path.coords,[[half,.090],[-half,.090]],compacted,heightAt,'Photo-led · garden compacted path '+id);
 }
 // Hard-surfaced circulation around the Greenway Hub and lawn islands.
 // Bias the backing away from the mapped lawn to keep the shallow layers
 // from competing at distance.
 const circulation=compacted.clone();
 circulation.polygonOffset=true;
 circulation.polygonOffsetFactor=1;
 circulation.polygonOffsetUnits=2;
 pavedArea([[-107,76],[-109,80.4],[-101,135],[-99.4,141.2],[-85,143.3],[-74,142.7],
  [-65.2,142],[-63.3,118.9],[-58.2,123.7],[-72.7,83.6],[-79,76],[-84,72],[-93.6,72.5]],
  circulation,.023,'Photo-led · Greenway Hub circulation surface',4);
}

function addGreenwayGardens(scene,heightAt,blocked,pavedArea){
 // Trace the missing entrance-side lawn from the aerial view. The open
 // forecourt, approach path and mapped bandstand lawns surround this island.
 const entranceLawn=[[-86.4,72.7],[-84.1,74.6],[-80.5,74.8],[-77.8,73.3],
  [-74.8,71.3],[-72.2,69.9],[-73.2,67.1],[-77.5,68.6],[-82.8,70.5]];
 pavedArea(entranceLawn,groundFinish('grass'),.055,'Greenway Hub · entrance lawn',2);

 // The entrance photos show low broad hedges between the approach and the
 // mature trees. Leave breaks for the cross path and the bandstand.
 const hedges=[
  {line:[[-84.3,72.8],[-81.6,72.2],[-78.7,71.1],[-76.0,69.8]],height:.70,width:1.55},
  {line:[[-98.4,67.1],[-95.8,67.4],[-92.9,66.4],[-89.0,65.2],[-85.2,64.0]],height:.83,width:1.65},
  {line:[[-98.7,78.2],[-97.7,82.5],[-96.8,87.6],[-95.8,92.9]],height:.62,width:1.15},
  {line:[[-100.3,107.8],[-98.9,113.1],[-98.1,118.8],[-97.3,124.4]],height:.82,width:1.42},
  {line:[[-83.2,110.8],[-80.1,111.6],[-77.6,112.4]],height:.58,width:1.12},
 ];
 const plants=[];
 for(const {line,height,width} of hedges){
  for(const [i,[ax,an]] of line.slice(0,-1).entries()){
   const [bx,bn]=line[i+1],steps=Math.ceil(Math.hypot(bx-ax,bn-an)/(.62*width));
   for(let j=0;j<steps;j++){
    const t=j/steps,x=ax+(bx-ax)*t,n=an+(bn-an)*t;
    if(blocked(x,n))continue;
    plants.push({x,y:heightAt(x,n)+.035,z:-n,height,width,shrub:'hedge',
     seed:Math.round((x+220)*173+(n+200)*71)});
   }
  }
 }
 // Full canopies frame the glazed entrance. The bandstand-side lawn remains
 // open between the paths, as in the aerial view.
 for(const [x,n,height,width] of [[-80.1,71.4,10.8,9.3],[-85.3,62.9,10.5,9.2],[-94.6,64.8,10.0,8.0]]){
  if(!blocked(x,n))plants.push({x,y:heightAt(x,n)+.04,z:-n,height,width,
   seed:Math.round((x+220)*173+(n+200)*71)});
 }
 addPlanting(scene,plants,'Greenway Hub · entrance trees and clipped hedges');
}

export function addCampusLandscape(scene,features,heightAt,blocked,pavedArea){
 addPhotoCampusSurfaces(scene,features,heightAt,pavedArea);
 addGreenwayGardens(scene,heightAt,blocked,pavedArea);
 // Photographs 68–81: separate open lawn, staked deciduous trees,
 // mature evergreen crowns, clipped hedge frontage and paved tree row.
 // Coordinates are individually estimated against mapped garden edges;
 // no randomly distributed trees or shrubs across unspecified lawns.
 const gardenPlants=[],support=new THREE.Group();support.name='Photographed garden · tree supports and path lighting';scene.add(support);
 const timber=finish(0x9a8b67),metal=finish(0x666d70),lens=finish(0xc9ceca);
 function tree(x,n,height,width,winter,staked=false){
  if(blocked(x,n))return;
  const y=heightAt(x,n);
  gardenPlants.push({x,y,z:-n,height,width,winter,young:staked,seed:Math.round((x+220)*173+(n+200)*71)});
  if(staked){
   for(const dx of [-.36,.36])addBlock(support,timber,x+dx,y+.59,-n,.072,1.18,.075);
   addBlock(support,timber,x,y+1.02,-n,.79,.075,.075);
  }
 }
 // 68–71: sparse bare trees on the bandstand approach; preserve open grass.
 for(const p of [[-98.8,84.6,4.6,2.4,true,true],[-96.9,93.2,6.8,4.6,true,false],[-90.7,79.8,4.1,2.0,true,true]])tree(...p);
 // 72–78: substantial leafy crowns and trunks behind the clipped hedge.
 for(const p of [[-98.1,110.8,10.8,8.5,false],[-91.9,118.3,11.4,9.3,false],[-80.8,114.2,10.5,8.3,false]])tree(...p);
 // 79–81: regular deciduous row in the paved plaza, not inside shrub beds.
 // Positions inferred along the mapped main pedestrian approach.
 for(const [x,n] of [[-48.7,6.0],[-60.4,17.4],[-72.8,27.7],[-84.4,37.5]]){
  tree(x,n,6.7,4.1,true);
  // Photo 81: circular gravel-filled tree pit in the paving.
  const ring=Array.from({length:33},(_,i)=>[x+.70*Math.cos(i*Math.PI/16),n+.70*Math.sin(i*Math.PI/16)]);
  pavedArea(ring,groundFinish('compacted'),.115,'Plaza · circular tree surround',1);
  ribbon(scene,ring,[[.035,.10],[.035,.13],[-.035,.13],[-.035,.10]],stone,heightAt,'Plaza · tree pit edging');
 }
 // Conventional slim path poles with short projecting flat heads (80,81,85),
 // unlike the decorative East Quad planter lights. Approximate spacing.
 for(const [x,n,yaw] of [[-43.9,1.0,.65],[-58.0,13.8,.65],[-72.2,25.9,.65],[-87.3,38.2,.65]]){
  if(blocked(x,n))continue;
  const post=new THREE.Group();post.position.set(x,heightAt(x,n),-n);post.rotation.y=yaw;support.add(post);
  const shaft=new THREE.Mesh(new THREE.CylinderGeometry(.047,.075,4.65,10),metal);
  shaft.position.y=2.325;post.add(shaft);
  addBlock(post,metal,.20,4.65,0,.49,.075,.13);
  addBlock(post,metal,.44,4.64,0,.40,.09,.19);
  addBlock(post,lens,.44,4.585,0,.32,.022,.13);
 }
 addPlanting(scene,gardenPlants,'Campus · photo-led garden planting');
 const bed=features.find(f=>f.id==='way/1126932695');
 if(bed)plantBed(scene,bed,heightAt,pavedArea,{trees:[[390,-139,4.5,1.95],[401,-141.4,4.9,2.2]],
  count:33,seed:284,level:.119,name:'Broadstone Plaza · planted bed',blocked});
}

function southLawnFinish(){
 const canvas=document.createElement('canvas');
 canvas.width=canvas.height=256;
 const ctx=canvas.getContext('2d'),random=generator(401208);
 ctx.fillStyle='#748754';ctx.fillRect(0,0,256,256);
 for(let i=0;i<1000;i++){
  const x=random()*256,y=random()*256;
  ctx.fillStyle=i%2?'#b8bd7433':'#344a2a3d';
  ctx.beginPath();ctx.ellipse(x,y,1+random()*11,2+random()*7,random()*Math.PI,0,Math.PI*2);ctx.fill();
 }
 for(let i=0;i<14000;i++){
  const x=random()*256,y=random()*256;
  ctx.strokeStyle=['#394e2db8','#718561c8','#8e9b65b8','#acb28396','#d1d1a26d'][i%5];
  ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+random()*2-1,y-1-random()*3.5);ctx.stroke();
 }
 const map=new THREE.CanvasTexture(canvas);
 map.colorSpace=THREE.SRGBColorSpace;
 map.wrapS=map.wrapT=THREE.RepeatWrapping;
 map.repeat.set(.25,.25);
 map.anisotropy=8;
 return new THREE.MeshStandardMaterial({map,roughness:.98});
}

export function addEastQuadSouthLandscape(scene,features,heightAt,pavedArea){
 // Trace the edges from the south approach photographs using the mapped
 // entrance, footways and shelter positions. Bed limits are approximate.
 const beds=[
  {name:'rear apron west',coords:[[58,-149.0],[67.8,-147.6],[69.8,-151.4],[67.9,-153.3],[57.5,-153.8],[55.6,-152.8]],
   trees:[[60.4,-150.7,4.7,2.4],[66.1,-149.6,4.2,2.2]],evergreens:[[58,-152,1.00,1.65],[61,-152.4,.74,1.5],[65,-151.6,.72,1.6],[67.7,-151.2,.65,1.35]]},
  {name:'gold wall planting strip',coords:[[60.4,-138.0],[66.8,-138.8],[68.7,-139.5],[68.65,-140.6],[66.8,-140.25],[60.1,-139.6]],
   trees:[[63.1,-139.12,3.8,1.9],[67.15,-139.59,3.65,1.65]],
   evergreens:[[61.3,-139.05,.50,1.15],[64.2,-139.42,.51,1.25],[66.2,-139.56,.54,1.3]]},
  {name:'rear apron east',coords:[[80.4,-141.3],[85.1,-141.8],[85.0,-144.9],[83.9,-146.5],[81.3,-146.4],[80.4,-145.3]],
   trees:[[83.5,-143.6,4.5,2.4]],evergreens:[[82,-145.5,.76,1.25],[84.1,-144.9,.76,1.44]]},
  {name:'south brick wing lower bed',coords:[[92.2,-154.1],[97.1,-154.8],[96.9,-157.0],[94.7,-158.8],[92.3,-158.2]],
   trees:[[94.1,-156.0,4.78,2.4]],evergreens:[[93.15,-157.4,.74,1.3],[95.0,-157.3,.57,1.35]]},
  {name:'south brick wing long bed',coords:[[102.3,-155.7],[112.9,-157.5],[118.5,-158.5],[117.4,-161.8],[115.7,-164.0],[110.3,-165.0],[104.2,-163.4],[101,-161.5]],
   trees:[[105,-158.4,4.9,2.7],[111.4,-159.5,4.8,2.6],[116.1,-160.9,4.35,2.3]],
   evergreens:[[102.7,-160.7,.77,1.48],[104.3,-162.1,.92,1.68],[106.7,-162.4,1.17,1.93],[108.4,-162.9,1.25,1.91],
    [110.3,-163.7,.91,1.54],[112.1,-162.8,.82,1.4],[114.9,-161.9,.75,1.38]]},
  {name:'south east wing end bed',coords:[[121.0,-158.2],[132.1,-160.1],[134.0,-162.25],[132.9,-164.5],[125.1,-166.2],[120.7,-164.2],[119.0,-162.6]],
   trees:[[124.0,-160.4,4.70,2.4],[130.4,-161.8,5.25,2.6]],
   evergreens:[[120.75,-162.8,.72,1.48],[122.6,-163.7,.97,1.75],[124.8,-164.65,1.1,1.86],
    [127.0,-163.5,.87,1.58],[129.0,-163.5,.71,1.44],[131.1,-162.4,.74,1.5]]},
  {name:'cycle shelter hedge',coords:[[30.8,-140.6],[35.8,-141.7],[41.9,-143.6],[41.4,-144.8],[35.2,-143.5],[30.4,-142.1]],
   trees:[],evergreens:[[31.5,-141.8,.82,1.3],[33,-142.1,.94,1.5],[34.6,-142.5,.93,1.45],[36.2,-142.9,.88,1.4],[37.8,-143.4,.96,1.5],[39.4,-143.8,.91,1.5],[40.6,-144.0,.90,1.35]]},
  {name:'cycle crossing island',coords:[[35.3,-155.1],[41.6,-157.0],[43.0,-158.0],[42.0,-158.6],[35,-157.0],[33.5,-155.0]],
   trees:[[39.6,-157.2,4.1,1.8]],evergreens:[[35.8,-156.0,.66,1.15],[37.6,-156.4,.77,1.3],[40.7,-157.6,.65,1.22]]},
  {name:'cycle court boundary',coords:[[26.4,-153.0],[29.1,-154.1],[32.6,-155.3],[32.6,-158.0],[26.8,-156.1],[24.8,-154.4]],
   trees:[[27.8,-154.9,3.8,1.85]],evergreens:[[26.9,-154.7,.69,1.45],[29.4,-155.2,.90,1.65],[31.3,-156.1,.95,1.44]]},
 ];
 const apron=[[69.4,-138.8],[80.4,-140.25],[80.0,-145.4],[80.9,-152.75],[76.7,-155.6],[70.0,-152.65],[69.1,-148.05]];
 pavedArea(apron,groundFinish('granite'),.118,'East Quad · south entrance apron',2);
 const paving=groundFinish('granite'),asphalt=groundFinish('asphalt');
 const paths=new Map([
  ['way/1354768170',[1.42,paving,.108]],
  ['way/1354768168',[1.44,asphalt,.105]],
  ['way/1354768172',[1.47,asphalt,.105]],
  ['way/1354768173',[1.34,asphalt,.105]],
  ['way/1354768174',[1.34,asphalt,.105]],
  ['way/1354768175',[1.43,asphalt,.105]],
 ]);
 for(const {id,coords} of features){
  const route=paths.get(id);
  if(!route)continue;
  const [width,material,lift]=route;
  ribbon(scene,coords,[[width,lift],[-width,lift]],material,heightAt,'East Quad · south footway '+id);
 }
 const lawn=southLawnFinish();
 for(const [name,outline] of [
  ['west lawn',[[57.3,-163.0],[64.4,-159.5],[73.0,-163.2],[80.7,-163.0],[78.9,-181.9],[62.5,-184.1],[58.5,-181.4]]],
  ['open south lawn',[[86.4,-161.8],[96.8,-172.0],[111.6,-170.1],[123.9,-171.3],[136.3,-169.5],
   [144.4,-169.0],[147.0,-181.0],[147.5,-185.7],[119.3,-186.5],[87.0,-185.4],[84.3,-177.7]]],
 ])pavedArea(outline,lawn,.041,'East Quad · '+name,4);
 const returnPath=[[48.8,-159],[53,-158.7],[67.8,-155.9],[73.1,-159.7],[83.5,-159.6],[84.4,-173.7],
  [81.1,-178.4],[79.7,-176.4],[81.6,-159.9],[74.2,-161.4],[67.4,-156.8],[51,-160.0]];
 pavedArea(returnPath,groundFinish('asphalt'),.094,'East Quad · south lawn path',2);
 pavedArea([[30.4,-144.3],[42.1,-147.7],[44.3,-149.0],[40.1,-150.7],[30.4,-147.5],[28.6,-146.5]],
  groundFinish('asphalt'),.088,'East Quad · cycle shelter standing area',2);
 pavedArea([[52.7,-145.3],[58.4,-144.9],[68.8,-144.7],[68.8,-145.9],[58.7,-147.7],[52.3,-147.4]],
  groundFinish('asphalt'),.092,'East Quad · rear garden cross path',2);
 const plants=[];
 const details=new THREE.Group();
 details.name='East Quad · south landscape fittings';
 scene.add(details);
 const timber=finish(0x75664d),lamp=finish(0x303d46),diffuser=finish(0xcfd4d0);
 const box=new THREE.BoxGeometry(1,1,1);
 function stake(x,n,height){
  const y=heightAt(x,n)+.13;
  for(const off of [-.36,.36])addBlock(details,timber,x+off,y+height/2,-n,.068,height,.077);
  addBlock(details,timber,x,y+height*.81,-n,.76,.072,.077);
 }
 for(const [i,bed] of beds.entries()){
  const coords=[...bed.coords,bed.coords[0]];
  plantBed(scene,{coords},heightAt,pavedArea,{...bed,count:i<6?Math.ceil(25+i*6):14,grassHeight:i<6?1.64:1.04,seed:2315+i*79,winter:true,level:.121,
   name:'East Quad · '+bed.name});
  for(const [x,n] of bed.trees)stake(x,n,1.05);
  for(const [x,n,height,width] of bed.evergreens){
   plants.push({x,y:heightAt(x,n)+.12,z:-n,height,width,shrub:'evergreen',seed:123300+Math.round(x*123)});
  }
 }
 for(const [x,n,height,width] of [[37.4,-132.7,11,7.2],[43.2,-128.8,12.4,8.5],[45.9,-134.1,8.9,6.1],
  [56,-165.0,4.2,2.3],[62.1,-169.4,4.7,2.5],[76,-176.6,4.1,2.1],[89.2,-168.7,4.0,2.0],[96.3,-176.4,4.32,2.24],[108.5,-173.6,4.32,2.22],[127.9,-175.2,4.41,2.24]]){
  plants.push({x,y:heightAt(x,n),z:-n,height,width,winter:true,young:height<6,seed:Math.round(-n*371)});
  if(height<6)stake(x,n,.97);
 }
 addPlanting(scene,plants,'East Quad · rear hedges and boundary trees');

 for(const [x,n,h] of [[69,-148.1,4.4],[86.6,-144,4.8],[43.1,-155.7,4.7],[31.2,-150.4,4.6],[69,-161.8,4.5],[80.1,-170.9,4.6],[95.9,-161.7,4.9],[113.9,-166.4,4.75],[126.3,-170.1,4.75]]){
  const y=heightAt(x,n);
  for(const [length,centre,material] of [[h-.46,(h-.46)/2,lamp],[.40,h-.26,diffuser],[.075,h-.024,lamp]]){
   const mesh=new THREE.Mesh(new THREE.CylinderGeometry(.076,.082,length,10),material);
   mesh.position.set(x,y+centre,-n);
   details.add(mesh);
  }
 }
 for(const [a,b] of [[[59,-141.4],[67.8,-142.6]],[[57.7,-142.8],[67.1,-144.15]],[[88.1,-157.5],[92.3,-157.6]]]){
  ribbon(scene,[a,b],[[.38,.085],[.38,.42],[-.38,.42],[-.38,.085]],seatConcrete,heightAt,'East Quad · rear seating plinth');
  ribbon(scene,[a,b],[[.35,.435],[-.35,.435]],timber,heightAt,'East Quad · rear timber seating cap');
 }
 for(const [x,n] of [[71.1,-152.0],[84.4,-178.6]]){
  const y=heightAt(x,n);
  const bin=new THREE.Mesh(box,lamp);
  bin.position.set(x,y+.51,-n);
  bin.scale.set(.68,.89,.45);details.add(bin);
 }
 return (x,n)=>beds.some(({coords})=>contains(coords,x,n));
}
