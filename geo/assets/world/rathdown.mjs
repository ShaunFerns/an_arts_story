import * as THREE from 'three';
import {groundFinish} from './surfaces.mjs';
import {addPlanting} from './landscape.mjs';

export const rathdownFenceIds=new Set(['way/1355378351','way/1355378352','way/1355378353']);
const foot=[44.55,-55.4],head=[33.85,-51.0];
const run=Math.hypot(head[0]-foot[0],head[1]-foot[1]);
const [east,north]=head.map((v,i)=>(v-foot[i])/run);
const rise=.66;
const along=(x,n)=>(x-foot[0])*east+(n-foot[1])*north;
const across=(x,n)=>(x-foot[0])*north-(n-foot[1])*east;
const clamp=t=>Math.max(0,Math.min(1,t));

export function rathdownRise(x,n) {
 const distance=along(x,n),side=across(x,n);
 const spread=3.75+Math.max(0,distance-run)*.63;
 return rise*clamp(distance/run)*clamp((spread+7-side)/7)*clamp((side+10)/6)*clamp((86-distance)/22);
}

// Traced from the aerial paving edge and matched to the mapped gateway
// rails and footprints. Paving reaches the Bradogue side of the forecourt.
const court=[[-45,-6],[-34,2],[-22,-2],[-18,-4.5],[-7.4,-8.7],[-6.5,-6.4],[3.1,-10.3],[-2.4,-23.8],[6.4,-27.4],[11.7,-14],[25.3,-19.4],[24,-21],
 [34,-24],[42,-30],[46,-39],[45.3,-48],[45.6,-51.8],[44.6,-51.8],
 [45.7,-55.8],[43.1,-59.3],[29.5,-57.8],[22.25,-55.16],[7.12,-51.07],
 [-2.14,-45.73],[-14.24,-42.7],[-26.7,-35.05],[-39.6,-33],[-45,-25]];
const island=[.4,-31.5];
export const rathdownTreeObstacle={id:'rathdown-forecourt-tree',kind:'building',
 coords:[[-.01,-31.90],[.81,-31.90],[.81,-31.10],[-.01,-31.10],[-.01,-31.90]]};
const contains=(polygon,x,n)=>polygon.reduce((inside,[ax,an],i)=>{
 const [bx,bn]=polygon[(i+1)%polygon.length];
 return (an>n)!==(bn>n)&&x<ax+(n-an)*(bx-ax)/(bn-an)?!inside:inside;
},false);

export function addRathdownApproach(scene,heightAt,stone,features,blocked) {
 const rails=features.filter(f=>rathdownFenceIds.has(f.id));
 const islandShape=features.find(f=>f.id==='way/1208632446')?.coords??[];
 // Photos 74–85: warm grey rectangular setts, with darker transverse bands.
 const grey=new THREE.MeshStandardMaterial({color:0x858078,roughness:.94});
 const steel=new THREE.MeshStandardMaterial({color:0x424746,roughness:.7});
 const vertices=[],uv=[],inlay=[],inlayUv=[];
 const pitch=.25;
 function put(x,n,y,points,texture){
  points.push(x,heightAt(x,n)+y,-n);
  texture.push(across(x,n),along(x,n));
 }
 for(let x=-45;x<46;x+=pitch)for(let n=-60;n<3;n+=pitch){
  const ex=x+pitch/2,no=n+pitch/2;
  if(!contains(court,ex,no)||contains(islandShape,ex,no)||blocked(ex,no))continue;
  const s=across(ex,no);
  const band=Math.abs(s/3.65-Math.round(s/3.65))<.045;
  for(const [p,q] of [[x,n],[x+pitch,n],[x+pitch,n+pitch],[x,n],[x+pitch,n+pitch],[x,n+pitch]]){
   put(p,q,.111,band?inlay:vertices,band?inlayUv:uv);
  }
 }
 for(const [points,texture,material] of [[vertices,uv,groundFinish('granite')],[inlay,inlayUv,grey]]){
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
  geometry.setAttribute('uv',new THREE.Float32BufferAttribute(texture,2));
  geometry.computeVertexNormals();
  const mesh=new THREE.Mesh(geometry,material);
  mesh.name=points===vertices?'Entrance paving · Rathdown House':'Rathdown House · paving inlay';
  mesh.receiveShadow=true;scene.add(mesh);
 }

 const box=new THREE.BoxGeometry(1,1,1),batches=new Map();
 function beam(a,b,w,d,finish){
  const dir=b.clone().sub(a);
  const rotation=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),dir.clone().normalize());
  const matrix=new THREE.Matrix4().compose(a.clone().lerp(b,.5),rotation,new THREE.Vector3(w,dir.length(),d));
  if(!batches.has(finish))batches.set(finish,[]);
  batches.get(finish).push(matrix);
 }
 const at=([x,n],h)=>new THREE.Vector3(x,heightAt(x,n)+h,-n);
 for(const feature of rails){
  const retaining=feature.id==='way/1355378351';
  for(let i=1;i<feature.coords.length;i++){
   const a=feature.coords[i-1],b=feature.coords[i],span=Math.hypot(b[0]-a[0],b[1]-a[1]);
   const plinth=retaining?.49:.10;
   beam(at(a,plinth-.37),at(b,plinth-.37),.36,.74,retaining?grey:stone);
   beam(at(a,plinth),at(b,plinth),.38,.095,grey);
   const top=retaining?1.34:1.02;
   for(const h of [retaining?.63:.52,top])beam(at(a,h),at(b,h),.056,.053,steel);
   const count=Math.ceil(span/(retaining?.16:1.9));
   for(let j=0;j<=count;j++){
    const p=a.map((v,k)=>v+(b[k]-v)*j/count);
    const w=retaining&&j%12!==0?.027:.067;
    beam(at(p,plinth),at(p,top+.015),w,w,steel);
   }
  }
 }
 for(const [material,matrices] of batches){
  const mesh=new THREE.InstancedMesh(box,material,matrices.length);
  matrices.forEach((matrix,i)=>mesh.setMatrixAt(i,matrix));
  mesh.name='Grangegorman Lower · mapped gateway railings';mesh.receiveShadow=true;scene.add(mesh);
 }
 const sign=new THREE.Group();
 const [sx,sn]=[46.15,-52.2];
 sign.position.copy(at([sx,sn],0));
 sign.rotation.y=Math.atan2(-east,north);
 // Square-section wayfinding pillar, per the user's correction.
 const width=.53,depth=.53,height=3.18;
 const body=new THREE.MeshStandardMaterial({color:0x706d5e,roughness:.8});
 const panel=new THREE.Mesh(new THREE.BoxGeometry(width,height,depth),body);
 panel.position.y=height/2;sign.add(panel);
 const plinth=new THREE.Mesh(new THREE.BoxGeometry(.61,.085,.61),steel);
 plinth.position.y=.045;sign.add(plinth);
 const canvas=document.createElement('canvas');canvas.width=256;canvas.height=1024;
 const ctx=canvas.getContext('2d');
 ctx.translate(128,512);ctx.rotate(-Math.PI/2);
 ctx.textAlign='center';ctx.textBaseline='middle';
 ctx.fillStyle='#f1eee2';ctx.font='bold 43px sans-serif';
 ctx.fillText('GRÁINSEACH GHORMÁIN',0,-32,880);
 ctx.font='34px sans-serif';ctx.fillText('GRANGEGORMAN',0,32,880);
 const map=new THREE.CanvasTexture(canvas);map.colorSpace=THREE.SRGBColorSpace;
 const letters=new THREE.MeshBasicMaterial({map,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1});
 for(const angle of [0,Math.PI/2,-Math.PI/2]){
  const lettering=new THREE.Mesh(new THREE.PlaneGeometry(width-.04,2.7),letters);
  lettering.rotation.y=angle;
  lettering.position.set(Math.sin(angle)*(depth/2+.004),1.70,Math.cos(angle)*(depth/2+.004));
  sign.add(lettering);
 }
 sign.name='Grangegorman Lower · wayfinding pillar';scene.add(sign);

 // The forecourt island follows its mapped irregular outline, not an
 // ellipse. Keep the existing tree landmark and low underplanting.
 const tree=new THREE.Group();
 tree.name='Rathdown House · forecourt tree and planted island';
 tree.position.copy(at(island,.07));
 addPlanting(tree,[
  {x:0,y:.18,z:0,height:10.2,width:9.8,seed:38},
  ...[[-2.8,-.4],[-2.4,-1.2],[-1.8,-1.8],[-1,-2.1],[0,-2.4],
   [1,-2.2],[2,-1.8],[2.8,-1.1],[3,-.1],[2.7,.8],[2,1.4],[1.2,1.8],
   [.2,2.1],[-.8,1.7],[-1.7,1.1],[-2.5,.5]].map(([x,z],i)=>({
   x,y:.19,z,height:.35+(i%3)*.10,width:.94,shrub:'mound',seed:41+i,
  })),
 ],'Rathdown House · forecourt tree and underplanting');
 scene.add(tree);
 if(islandShape.length>3){
  const soil=new THREE.MeshStandardMaterial({color:0x514b3c,roughness:1});
  const pts=islandShape.slice(0,-1);
  const tris=THREE.ShapeUtils.triangulateShape(pts.map(p=>new THREE.Vector2(...p)),[]);
  const positions=[];
  for(const tri of tris){
   const [a,b,c]=tri.map(i=>pts[i]);
   const cc=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
   for(const p of cc>0?[a,b,c]:[a,c,b])positions.push(...at(p,.22).toArray());
  }
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geo.computeVertexNormals();
  const fill=new THREE.Mesh(geo,soil);fill.name='Rathdown · mapped planted island soil';fill.receiveShadow=true;scene.add(fill);
  for(let i=1;i<islandShape.length;i++){
   const a=islandShape[i-1],b=islandShape[i],span=Math.hypot(b[0]-a[0],b[1]-a[1]);
   const kerb=new THREE.Mesh(new THREE.BoxGeometry(span+.04,.19,.16),grey);
   kerb.position.copy(at(a,.16)).lerp(at(b,.16),.5);kerb.rotation.y=Math.atan2(b[1]-a[1],b[0]-a[0]);kerb.receiveShadow=true;scene.add(kerb);
  }
 }
 return {foot,head,rise,rails:rails.map(f=>f.coords),railSources:rails.map(f=>f.id)};
}

export const retiredCoffeeTrailerId='way/1349551189';

const furnitureBox=new THREE.BoxGeometry(1,1,1);
const metal=new THREE.MeshStandardMaterial({color:0x444b49,roughness:.83});
const timber=new THREE.MeshStandardMaterial({color:0x8e613b,roughness:.94});
const cabinet=new THREE.MeshStandardMaterial({color:0x737b70,roughness:.9});
const soil=new THREE.MeshStandardMaterial({color:0x575041,roughness:1});

function block(parent,material,x,y,z,w,h,d){
 const mesh=new THREE.Mesh(furnitureBox,material);
 mesh.position.set(x,y,z);mesh.scale.set(w,h,d);parent.add(mesh);
}

function fixture(scene,heightAt,x,n,yaw,name){
 const item=new THREE.Group();
 item.name=name;
 item.position.set(x,heightAt(x,n)+.10,-n);
 item.rotation.y=yaw;
 scene.add(item);
 return item;
}

const benches=[
 [-35.0,9.5,-.38],[-27.0,6.0,-.38],[-12.0,-11.3,-.03],[-7.4,-12.1,-.38],[10.9,-28.3,-.32],
];
const utility=[-44.65,-16.9,.37];

export const rathdownStreetObstacles=[...benches.map(([x,n,yaw],i)=>footprint('rathdown-bench-'+i,x,n,yaw,1.86,.52)),
 footprint('rathdown-utility-cabinet',...utility,.86,.54)];
function footprint(id,x,n,yaw,w,d){
 const c=Math.cos(yaw),s=Math.sin(yaw);
 const coords=[[-1,-1],[1,-1],[1,1],[-1,1],[-1,-1]].map(([u,v])=>
  [x+c*u*w/2+s*v*d/2,n+s*u*w/2-c*v*d/2]);
 return {id,kind:'building',coords};
}

export function addRathdownStreetscape(scene,heightAt,pavedArea){
 // Timber seats stand clear of doorways, following the Rathdown side.
 for(const [x,n,yaw] of benches){
  const seat=fixture(scene,heightAt,x,n,yaw,'Rathdown · timber bench');
  for(const z of [-.17,-.059,.052,.163])block(seat,timber,0,.43,z,1.86,.052,.097);
  for(const y of [.64,.77,.90])block(seat,timber,0,y,-.217,1.86,.09,.045);
  for(const side of [-1,1]){
   block(seat,metal,side*.73,.20,0,.061,.41,.38);
   block(seat,metal,side*.73,.67,-.23,.05,.51,.063);
  }
 }
 const cabinetGroup=fixture(scene,heightAt,...utility,'An Croí · electrical cabinet');
 block(cabinetGroup,metal,0,.06,0,.96,.12,.62);
 block(cabinetGroup,cabinet,0,.53,0,.86,.94,.54);
 block(cabinetGroup,cabinet,0,1.017,0,.91,.052,.58);
 for(const x of [-.21,.21])block(cabinetGroup,metal,x,.60,.279,.035,.075,.016);
 block(cabinetGroup,metal,0,.53,.276,.014,.91,.012);

 // Low planting follows the lawn edge by the café and beside the paved route.
 const beds=[
  [[-49.4,-12.7],[-46.6,-11.6],[-46.2,-9.6],[-49.2,-9.5],[-51.0,-11.0],[-49.4,-12.7]],
  [[-57.9,1.1],[-56.2,2.0],[-61.8,7.0],[-63.1,5.9],[-57.9,1.1]],
 ];
 for(const outline of beds)pavedArea(outline,soil,.11,'An Croí · planted verge',1);
 const plants=[
  [-49.6,-11.2,.51,1.36,'mound'],[-48.5,-10.65,.57,1.27,'evergreen'],[-47.4,-10.3,.52,1.05,'grasses'],
  [-58.2,2.1,.55,1.18,'grasses'],[-59.35,3.0,.48,1.19,'mound'],
  [-60.4,4.0,.50,1.19,'evergreen'],[-61.5,5.0,.46,1.17,'mound'],
  [-62.1,5.7,.58,1.13,'grasses'],
 ];
 addPlanting(scene,plants.map(([x,n,height,width,shrub],i)=>({x,y:heightAt(x,n)+.12,z:-n,height,width,shrub,seed:683+i})),
  'An Croí · mixed evergreen and grass planting');
}
