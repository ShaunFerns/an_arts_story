import * as THREE from 'three';
import {boundaryStoneMaterial} from './campus.mjs';
import {groundFinish} from './surfaces.mjs';

const stoneCap=new THREE.MeshStandardMaterial({color:0x696966,roughness:.97});
const roadPaint=new THREE.MeshStandardMaterial({color:0xd8d5c9,roughness:.96});
const rackSteel=new THREE.MeshStandardMaterial({color:0x929996,metalness:.46,roughness:.45});
const kerbStone=new THREE.MeshStandardMaterial({color:0xa6a39a,roughness:.95});
const gateSteel=new THREE.MeshStandardMaterial({color:0x56605a,metalness:.28,roughness:.72});

const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
const length=(a,b)=>Math.hypot(b[0]-a[0],b[1]-a[1]);
const normal=(a,b)=>{
 const d=length(a,b);
 return [(b[1]-a[1])/d,(a[0]-b[0])/d];
};

export function alignment(coords){
 const points=coords.filter((p,i)=>i===0||length(coords[i-1],p)>.025);
 const stations=[];
 let distance=0;
 for(let i=1;i<points.length;i++){
  const a=points[i-1],b=points[i],span=length(a,b),out=normal(a,b);
  const before=i>1?normal(points[i-2],a):out;
  const sum=out.map((v,j)=>v+before[j]);
  const scale=Math.max(1.25,1+out[0]*before[0]+out[1]*before[1]);
  stations.push({p:a,out:sum.map(v=>v/scale),distance});
  const pieces=Math.ceil(span/2);
  for(let j=1;j<pieces;j++)stations.push({p:mix(a,b,j/pieces),out,distance:distance+span*j/pieces});
  distance+=span;
 }
 if(points.length>1)stations.push({p:points.at(-1),out:normal(points.at(-2),points.at(-1)),distance});
 return stations;
}

export function ribbon(scene,coords,profile,material,heightAt,name){
 const stations=alignment(coords);
 const vertices=[],uv=[];
 const shape=stations.map(({p,out,distance})=>profile.map(([width,lift])=>{
  const [x,n]=p.map((v,i)=>v+out[i]*width);
  return {x,n,y:heightAt(x,n)+lift,distance,lift};
 }));
 function face(a,b,c,d,top=false){
  for(const {x,n,y,distance,lift} of [a,b,c,a,c,d]){
   vertices.push(x,y,-n);
   uv.push(...(top?[x,n]:[distance,lift]));
  }
 }
 for(let i=1;i<shape.length;i++){
  const a=shape[i-1],b=shape[i];
  for(let j=1;j<profile.length;j++)
   face(a[j-1],b[j-1],b[j],a[j],profile[j-1][1]===profile[j][1]);
 }
 if(!vertices.length)return;
 if(profile.length===4){
  const first=shape[0],last=shape.at(-1);
  face(first[0],first[1],first[2],first[3]);
  face(last[3],last[2],last[1],last[0]);
 }
 const geometry=new THREE.BufferGeometry();
 geometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
 geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
 geometry.computeVertexNormals();
 const mesh=new THREE.Mesh(geometry,material);
 mesh.name=name;
 mesh.receiveShadow=true;
 scene.add(mesh);
 return mesh;
}

// The existing OSM ways on both sides of Grangegorman Lower and around the
// former entrance lane. Appendix 2a.12 shows flat and upright-stone coping.
const historicWalls=new Map([
 ['way/1331021999','flat'],
 ['way/1308293956','upright'],['way/1308293958','upright'],
 ['way/1308293960','upright'],['way/1308293965','upright'],
 ['way/1308293967','upright'],
]);

export function addHistoricBoundary(scene,feature,width,height,heightAt){
 if(feature.id==='way/1308293959'){
  const stone=boundaryStoneMaterial();
  ribbon(scene,feature.coords,[[.28,0],[.28,.6],[-.28,.6],[-.28,0]],
   stone,heightAt,'East Quad · railings on low stone boundary');
  for(const height of [.74,1.66])
   ribbon(scene,feature.coords,[[.02,height],[-.02,height],[-.02,height-.04],[.02,height-.04]],
    gateSteel,heightAt,'East Quad · iron railing crossbar');
  const stations=alignment(feature.coords);
  const posts=new THREE.InstancedMesh(new THREE.BoxGeometry(.035,1.24,.035),gateSteel,
   stations.slice(1).reduce((count,{p},i)=>count+Math.ceil(length(stations[i].p,p)/.16),0));
  let index=0;
  for(const [i,{p}] of stations.slice(1).entries()){
   const a=stations[i].p,count=Math.ceil(length(a,p)/.16);
   for(let j=0;j<count;j++){
    const [x,n]=mix(a,p,j/count);
    posts.setMatrixAt(index++,new THREE.Matrix4().makeTranslation(x,heightAt(x,n)+1.2,-n));
   }
  }
  posts.name='East Quad · iron railing pickets';scene.add(posts);
  return true;
 }
 const style=historicWalls.get(feature.id);
 if(!style)return false;
 const half=width/2,cap=style==='flat'?.15:.28;
 const stone=boundaryStoneMaterial();
 ribbon(scene,feature.coords,[[half,0],[half,height-cap],[-half,height-cap],[-half,0]],
  stone,heightAt,'Historic masonry · '+feature.id);
 if(style==='flat'){
  ribbon(scene,feature.coords,[[half,height-cap],[half,height],[-half,height],[-half,height-cap]],
   stoneCap,heightAt,'Flat coping · '+feature.id);
 }else{
  ribbon(scene,feature.coords,[[half,height-cap],[half*.72,height],[-half*.72,height],[-half,height-cap]],
   stone,heightAt,'Upright stone coping · '+feature.id);
 }
 return true;
}

let streetAsphalt;
export function grangegormanAsphalt(){
 if(!streetAsphalt){
  streetAsphalt=groundFinish('asphalt').clone();
  streetAsphalt.color.setHex(0xa9adb1);
 }
 return streetAsphalt;
}

export const campusStreetWays=new Set(['way/64270039','way/1099938546','way/542640386']);
const parkingWays=new Set(['way/1129967347','way/1129967324','way/1129967325']);
const parkingGates=new Map([
 ['way/1308293962',.30],
 ['way/1308293963',-1.42],
]);
function gateLeaf(feature){
 const angle=parkingGates.get(feature.id);
 if(angle===undefined)return null;
 const [hinge,closedEnd]=feature.coords;
 const [x,n]=closedEnd.map((v,i)=>v-hinge[i]);
 return [hinge,[hinge[0]+x*Math.cos(angle)-n*Math.sin(angle),hinge[1]+x*Math.sin(angle)+n*Math.cos(angle)]];
}

export function parkingGateCollision(feature){
 const coords=gateLeaf(feature);
 return coords?{...feature,coords,tags:{barrier:'fence',width:.09,height:2.08}}:feature;
}

const gateMeshSteel=new THREE.MeshStandardMaterial({color:0x232527,metalness:.22,roughness:.72});
const gateMeshBox=new THREE.BoxGeometry(1,1,1);
function gatePart(parent,material,x,y,z,width,height,depth){
 const mesh=new THREE.Mesh(gateMeshBox,material);
 mesh.position.set(x,y,z);
 mesh.scale.set(width,height,depth);
 parent.add(mesh);
}

function meshGatePanel(scene,a,b,heightAt,name){
 const span=length(a,b),panel=new THREE.Group();
 panel.name=name;
 panel.position.set(a[0],heightAt(...a),-a[1]);
 panel.rotation.y=Math.atan2(b[1]-a[1],b[0]-a[0]);
 const height=2.05,bottom=.15,top=bottom+height,mid=(top+bottom)/2;
 for(const x of [.045,span/2,span-.045])gatePart(panel,gateMeshSteel,x,mid,0,.074,height,.066);
 for(const y of [bottom,top])gatePart(panel,gateMeshSteel,span/2,y,0,span,.067,.067);
 const columns=Math.ceil(span/.07),rows=19;
 const wires=new THREE.InstancedMesh(gateMeshBox,gateMeshSteel,columns+rows);
 const matrix=new THREE.Matrix4();
 for(let i=0;i<columns;i++){
  matrix.makeScale(.009,height,.011).setPosition((i+.5)*span/columns,mid,0);
  wires.setMatrixAt(i,matrix);
 }
 for(let i=0;i<rows;i++){
  matrix.makeScale(span,.009,.012).setPosition(span/2,bottom+(i+.5)*height/rows,0);
  wires.setMatrixAt(columns+i,matrix);
 }
 panel.add(wires);
 scene.add(panel);
 return panel;
}

// The fence along the Luas approach reads as open wire against the planting.
export function addEastQuadApproachFence(scene,feature,heightAt){
 if(!['way/1312396981','way/1331021996'].includes(feature.id))return false;
 const pieces=[];
 const box=(x,y,n,w,h,d)=>pieces.push(new THREE.Matrix4().makeScale(w,h,d).setPosition(x,y,-n));
 const rail=(a,b,height)=>{
  const start=new THREE.Vector3(a[0],heightAt(...a)+height,-a[1]);
  const end=new THREE.Vector3(b[0],heightAt(...b)+height,-b[1]);
  const delta=end.clone().sub(start);
  const mid=start.lerp(end,.5);
  const rotation=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1,0,0),delta.clone().normalize());
  pieces.push(new THREE.Matrix4().compose(mid,rotation,new THREE.Vector3(delta.length(),.010,.012)));
 };
 for(const [i,b] of feature.coords.slice(1).entries()){
  const a=feature.coords[i],sections=Math.ceil(length(a,b)/3.35);
  for(let j=0;j<sections;j++){
   const start=mix(a,b,j/sections),end=mix(a,b,(j+1)/sections);
   const posts=Math.ceil(length(start,end)/.095);
   box(start[0],heightAt(...start)+1,start[1],.066,2,.066);
   for(let k=1;k<posts;k++){
    const [x,n]=mix(start,end,k/posts);
    box(x,heightAt(x,n)+1.04,n,.009,1.90,.009);
   }
   for(let k=0;k<12;k++)rail(start,end,.14+k*.162);
  }
 }
 const [x,n]=feature.coords.at(-1);
 box(x,heightAt(x,n)+1,n,.066,2,.066);
 const fence=new THREE.InstancedMesh(gateMeshBox,gateMeshSteel,pieces.length);
 for(const [i,piece] of pieces.entries())fence.setMatrixAt(i,piece);
 fence.computeBoundingSphere();
 fence.name='East Quad · Luas approach wire fence';
 scene.add(fence);
 return true;
}

export function addParkingGate(scene,feature,heightAt){
 if(['way/1308293955','way/1308293964'].includes(feature.id)){
  for(const [i,b] of feature.coords.slice(1).entries())
   meshGatePanel(scene,feature.coords[i],b,heightAt,'Grangegorman Lower · steel mesh gate return');
  return true;
 }
 const leaf=gateLeaf(feature);
 if(!leaf)return false;
 const [hinge,end]=leaf;
 const gate=meshGatePanel(scene,hinge,end,heightAt,'Grangegorman Lower · steel mesh gate leaf');
 gatePart(gate,gateMeshSteel,length(hinge,end)-.12,1,0,.16,.12,.11);
 const brick=boundaryStoneMaterial().clone();
 brick.color.setHex(0xa08273);
 const pier=new THREE.Group();
 pier.position.copy(gate.position);
 const opposite=feature.id==='way/1308293962';
 pier.rotation.y=1.29;
 const pierHeight=opposite?2.45:2.77;
 gatePart(pier,brick,0,pierHeight/2,0,.66,pierHeight,.74);
 gatePart(pier,stoneCap,0,pierHeight+.07,0,.79,.14,.87);
 pier.name='Grangegorman Lower · masonry gate pier and coping';
 scene.add(pier);
 return true;
}

export function addMappedSurface(scene,feature,width,heightAt,centre){
 if(campusStreetWays.has(feature.id))return true;
 const [x,n]=centre;
 const {surface}=feature.tags;
 if(x<-110||x>170||n<-280||n>5)return false;
 if(parkingWays.has(feature.id))return true; // Covered by the aerial-traced road and lot below.
 const finish={asphalt:'asphalt',paving_stones:'setts',compacted:'compacted'}[surface];
 if(!finish||feature.tags.highway==='steps')return false;
 const material=feature.name==='Grangegorman Lower'&&finish==='asphalt'?grangegormanAsphalt():groundFinish(finish);
 ribbon(scene,feature.coords,[[width/2,.075],[-width/2,.075]],
  material,heightAt,'Mapped '+finish+' · '+feature.id);
 return true;
}

// Aerial trace keyed to the mapped Grangegorman Lower junction and service
// ways. Bay dimensions and edges are read from imagery, at visual accuracy.
const access=[
 [17.5,-145.2],[21.1,-143.7],[24.6,-144.6],[43.0,-152.4],[48.0,-157.2],[51.0,-163.6],
 [54.4,-169.1],[56.3,-177.2],[56.1,-181.6],[44.8,-181.9],[45.1,-175.7],[43.5,-168.8],
 [41.4,-162.6],[37.1,-157.8],[20.9,-153.3],[17.5,-151.5],
];
const parking=[
 [44.8,-180.6],[55.9,-180.6],[57.6,-185],[72.5,-185.7],[74.9,-187.3],[72.7,-195.1],
 [70.9,-244.2],[40.3,-242.3],[34,-245.3],[36.5,-232],[40.8,-206.9],
];
const crossings=[
 [[41.5,-160.2],[49.4,-157.0],[51.2,-160.1],[43.7,-163.8]],
 [[44.9,-169.7],[54.7,-171.3],[56.1,-177.7],[46.0,-175.7]],
];

const lowerHouseStands={id:'lower-house-cycle-racks',a:[63.4,-250.1],b:[69.1,-252.2],count:7,spacing:.92,baseLift:.03,collisionWidth:1.35};
// GDA December 2021 aerial, p. 8: the stands sit between Bradogue's
// east gable and the row of street trees, clear of the entrance.
const bradogueStands={id:'bradogue-cycle-racks',a:[30.55,-63.9],b:[32.35,-59.4],count:6};

function cycleStandObstacle({id,a,b,collisionWidth=1.04}){
 return {id,kind:'barrier',coords:[a,b],tags:{barrier:'fence',width:collisionWidth,height:.8}};
}
export const parkingFurnitureObstacles=[cycleStandObstacle(lowerHouseStands),cycleStandObstacle(bradogueStands)];

function addCycleStands(scene,heightAt,{a,b,count,spacing=length(a,b)/(count-1),baseLift=.09},name){
 const frameAngle=Math.atan2(b[1]-a[1],b[0]-a[0]);
 const tubeShape=new THREE.CatmullRomCurve3([
  new THREE.Vector3(0,0,-.39),new THREE.Vector3(0,.68,-.39),
  new THREE.Vector3(0,.78,-.29),new THREE.Vector3(0,.78,.29),
  new THREE.Vector3(0,.68,.39),new THREE.Vector3(0,0,.39),
 ],false,'centripetal');
 const racks=new THREE.InstancedMesh(new THREE.TubeGeometry(tubeShape,20,.025,6,false),rackSteel,count);
 const matrix=new THREE.Matrix4().makeRotationY(frameAngle);
 const span=length(a,b);
 for(let i=0;i<count;i++){
  const [x,n]=mix(a,b,i*spacing/span);
  matrix.setPosition(x,heightAt(x,n)+baseLift,-n);
  racks.setMatrixAt(i,matrix);
 }
 racks.name=name;
 scene.add(racks);
}

export function addBradogueCycleStands(scene,heightAt,pavedArea){
 pavedArea([[30.9,-57.7],[33.6,-58.8],[31.15,-65.1],[28.7,-64.25]],
  groundFinish('setts'),.076,'Bradogue · cycle stand paving');
 addCycleStands(scene,heightAt,bradogueStands,'Bradogue · cycle stands');
}

export function addLowerHouseParking(scene,heightAt,pavedArea){
 const asphalt=groundFinish('asphalt');
 pavedArea(access,asphalt,.082,'Lower House car park · access from Grangegorman Lower');
 pavedArea(parking,asphalt,.079,'Lower House car park · surface');
 const marks=[];
 function band(a,b,width){
  const [dx,dn]=normal(a,b).map(v=>v*width/2);
  const around=([x,n],side)=>[x+dx*side,n+dn*side];
  marks.push(...[around(a,1),around(b,1),around(b,-1),around(a,1),around(b,-1),around(a,-1)]);
 }
 for(const [a,b,c,d] of crossings){
  for(let i=0;i<10;i++)band(mix(a,b,(i+.5)/10),mix(d,c,(i+.5)/10),.31);
 }
 function row(frontStart,frontEnd,backStart,backEnd,count){
  band(backStart,backEnd,.085);
  for(let i=0;i<=count;i++)band(mix(frontStart,frontEnd,i/count),mix(backStart,backEnd,i/count),.092);
 }
 row([52.4,-188.8],[46.7,-236.5],[56.0,-189.4],[50.0,-237.1],14);
 row([59.7,-190.0],[54.3,-237.4],[56.0,-189.4],[50.0,-237.1],14);
 row([67.3,-188],[66.8,-243],[72.0,-188.4],[70.8,-243.3],16);
 const stripeGeometry=new THREE.BufferGeometry();
 stripeGeometry.setAttribute('position',new THREE.Float32BufferAttribute(
  marks.flatMap(([x,n])=>[x,heightAt(x,n)+.094,-n]),3));
 stripeGeometry.computeVertexNormals();
 const stripes=new THREE.Mesh(stripeGeometry,roadPaint);
 stripes.name='Lower House car park · bay lines and crossings';
 stripes.receiveShadow=true;
 scene.add(stripes);

 // Discontinuous edging follows the planted margins and stops before both crossings.
 for(const edge of [
  [[26.4,-145.4],[42.9,-152.2],[47.7,-156.7]],
  [[22.2,-153.7],[37.1,-157.8],[40.6,-160.9]],
  [[43.8,-164.0],[44.8,-169.0]],
  [[75.0,-187.8],[72.9,-195.8],[71.1,-243.5]],
 ]){
  ribbon(scene,edge,[[.09,.07],[.09,.16],[-.09,.16],[-.09,.07]],kerbStone,heightAt,'Lower House car park · stone edging');
 }

 addCycleStands(scene,heightAt,lowerHouseStands,'Lower House · cycle stands');
}

const eastQuadCycleShelters=[
 {a:[30.6,-143.3],b:[44.3,-147.6],spaces:23},
 {a:[40.8,-137.7],b:[48.3,-139.8],spaces:12},
];
export const eastQuadCycleRacks=eastQuadCycleShelters.map(({a,b},i)=>({
 id:'east-quad-cycle-rack-'+i,kind:'barrier',coords:[mix(a,b,.02),mix(a,b,.98)],
 tags:{barrier:'fence',width:.27,height:.43},
}));

export function addEastQuadCycleEntrance(scene,heightAt){
 const shelterSteel=new THREE.MeshStandardMaterial({color:0x454239,roughness:.65});
 const shelterRoof=new THREE.MeshStandardMaterial({
  color:0xb1a78d,roughness:.62,transparent:true,opacity:.77,depthWrite:false,
 });
 const repairRed=new THREE.MeshStandardMaterial({color:0xbc2727,roughness:.58});
 const beam=new THREE.BoxGeometry(1,1,1);
 function part(group,material,x,y,z,w,h,d){
  const mesh=new THREE.Mesh(beam,material);
  mesh.position.set(x,y,z);mesh.scale.set(w,h,d);mesh.receiveShadow=true;group.add(mesh);
 }
 function shelter(a,b,count){
  const group=new THREE.Group(),span=length(a,b),centre=mix(a,b,.5);
  group.name='East Quad · covered cycle parking';
  group.position.set(centre[0],heightAt(...centre),-centre[1]);
  group.rotation.y=Math.atan2(b[1]-a[1],b[0]-a[0]);
  for(const z of [-1.12,1.12]){
   part(group,shelterSteel,0,2.52,z,span,.11,.09);
   for(const x of [-(span/2-.2),0,span/2-.2])
    part(group,shelterSteel,x,1.29,z,.092,2.59,.092);
  }
  const pitch=span/Math.ceil(span/1.35);
  for(let x=-span/2+pitch/2;x<span/2;x+=pitch){
   part(group,shelterRoof,x,2.57,0,pitch-.045,.065,2.42);
   part(group,shelterSteel,x-pitch/2,2.52,0,.065,.09,2.42);
  }
  const rack=new THREE.InstancedMesh(new THREE.TorusGeometry(.24,.022,6,12,Math.PI),rackSteel,count);
  for(let i=0;i<count;i++)rack.setMatrixAt(i,new THREE.Matrix4().makeTranslation((i+.5-count/2)*(span-.3)/count,.19,0));
  group.add(rack);scene.add(group);
  return group;
 }
 const [west]=eastQuadCycleShelters.map(({a,b,spaces})=>shelter(a,b,spaces));
 part(west,repairRed,-6.25,.78,.9,.13,1.50,.14);
 part(west,repairRed,-6.25,1.53,.61,.09,.08,.56);
 const crossingStart=[33.0,-150.7],crossingEnd=[34.87,-145.16];
 for(let i=0;i<7;i++){
  const a=mix(crossingStart,crossingEnd,(i+.16)/7),b=mix(crossingStart,crossingEnd,(i+.64)/7);
  ribbon(scene,[a,b],[[1.04,.104],[-1.04,.104]],
   roadPaint,heightAt,'East Quad · cycle entrance zebra crossing');
 }
}
