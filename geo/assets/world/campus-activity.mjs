import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {loadWalkingCommuter} from './rigged-walker.mjs';
import {loadRiggedCyclist} from './rigged-cyclist.mjs';
import {activityPaths,samplePath,advancePath} from './campus-activity-logic.mjs';
const palette=[0x446b76,0x972d4b,0x78764b,0x555d78,0xb87e43,0x334c44,0x775b6e,0x47658a];
const d=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
function shadowMap(){
 const c=document.createElement('canvas');c.width=c.height=64;const ctx=c.getContext('2d'),g=ctx.createRadialGradient(32,32,1,32,32,31);
 g.addColorStop(0,'rgba(24,30,27,.45)');g.addColorStop(.55,'rgba(24,30,27,.23)');g.addColorStop(1,'rgba(24,30,27,0)');ctx.fillStyle=g;ctx.fillRect(0,0,64,64);return new THREE.CanvasTexture(c);
}
function vary(model,i){
 model.traverse(o=>{if(!o.isMesh)return;o.castShadow=false;o.receiveShadow=true;o.frustumCulled=true;if(o.isSkinnedMesh)o.computeBoundingSphere();
  const old=Array.isArray(o.material)?o.material:[o.material];
  const mats=old.map(m=>{
   if(!m)return m;
   // Only clothing and bag materials are varied: skin, face, helmet and bike
   // hardware preserve the original Blender authoring and rig.
   if(!/jacket|shirt|hoodie|coat|torso|cloth|top|sleeve|pack|bag|jean|trouser/i.test(m.name))return m;
   const a=m.clone();a.color.setHex(palette[(i+(m.name.toLowerCase().includes('bag')?3:0))%palette.length]);return a;
  });
  o.material=Array.isArray(o.material)?mats:mats[0];
 });
}
// Parked bicycles: four instanced material batches, spoke wheels, triangular
// frame and saddle, at existing recovered bicycle racks (not on walkways).
function parkedBikes(root,groundHeight){
 const batches=[[],[],[],[]],mats=[new THREE.MeshStandardMaterial({color:0x252928,roughness:.88}),new THREE.MeshStandardMaterial({color:0x8e9ba0,metalness:.55,roughness:.36}),new THREE.MeshStandardMaterial({color:0xffffff,metalness:.25,roughness:.52}),new THREE.MeshStandardMaterial({color:0x303935,roughness:.79})];
 const v=(x,y,z)=>new THREE.Vector3(x,y,z),rod=(a,b,r,k)=>{let g=new THREE.CylinderGeometry(r,r,a.distanceTo(b),6);g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(v(0,1,0),b.clone().sub(a).normalize()));g.translate(...a.clone().add(b).multiplyScalar(.5).toArray());batches[k].push(g);};
 const tire=new THREE.TorusGeometry(.343,.029,6,24),rim=new THREE.TorusGeometry(.309,.009,4,24);
 for(const z of [-.65,.65]){
  for(const [g,k] of [[tire,0],[rim,1]]){const q=g.clone();q.rotateY(Math.PI/2);q.translate(0,.35,z);batches[k].push(q);}
  for(let j=0;j<10;j++){let a=j*Math.PI/5;rod(v(0,.35,z),v(0,.35+Math.sin(a)*.307,z+Math.cos(a)*.307),.0035,1);}
 }
 tire.dispose();rim.dispose();const rear=v(0,.35,.65),seat=v(0,.84,.23),drive=v(0,.39,-.07),head=v(0,.83,-.43);
 for(const [a,b,r] of [[rear,seat,.023],[rear,drive,.023],[drive,seat,.03],[drive,head,.027],[seat,head,.023],[seat,v(0,.98,.28),.018],[head,v(0,.35,-.65),.027]])rod(a,b,r,2);
 rod(v(0,.83,-.43),v(0,1.04,-.48),.019,1);rod(v(-.28,1.04,-.48),v(.28,1.04,-.48),.016,3);
 batches[3].push(new THREE.BoxGeometry(.15,.06,.27).translate(0,.99,.28));
 rod(v(-.14,.39,-.07),v(.14,.39,-.07),.016,1);
 const placements=[];
 for(const [a,b,spaces,used] of [[[30.6,-143.3],[44.3,-147.6],23,8],[[40.8,-137.7],[48.3,-139.8],12,4],[[30.8,-63.8],[32.1,-59.5],6,3],[[63.4,-250.1],[69.1,-252.2],7,4]]){
  const angle=Math.atan2(b[1]-a[1],b[0]-a[0]);
  for(let i=0;i<used;i++){const t=(Math.floor((i+.5)*spaces/used)+.5)/spaces,x=a[0]+(b[0]-a[0])*t,n=a[1]+(b[1]-a[1])*t;placements.push({x,n,angle:angle+(i%3-1)*.025});}
 }
 const dummy=new THREE.Object3D();
 for(let k=0;k<batches.length;k++){
  const g=mergeGeometries(batches[k]);batches[k].forEach(q=>q.dispose());const inst=new THREE.InstancedMesh(g,mats[k],placements.length);inst.name='Parked cycles · '+k;
  placements.forEach(({x,n,angle},i)=>{dummy.position.set(x,groundHeight(x,n)+.065,-n);dummy.rotation.set(0,angle,(i%2?1:-1)*.045);dummy.updateMatrix();inst.setMatrixAt(i,dummy.matrix);if(k===2)inst.setColorAt(i,new THREE.Color(palette[i%palette.length]));});inst.instanceMatrix.needsUpdate=true;root.add(inst);
 }return placements.length;
}
export function createCampusActivity(scene,city,core,groundHeight,clear,{mobile=false}={}){
 const root=new THREE.Group();root.name='Campus life · mapped paths and cycle racks';scene.add(root);
 const groundShadow=shadowMap(),shadowMat=new THREE.MeshBasicMaterial({map:groundShadow,transparent:true,opacity:.8,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-3});
 const parking=parkedBikes(root,groundHeight),actors=[];
 const cap=mobile?6:11,cycles=mobile?1:2;
 function actor(c,i,mode){
  vary(c.model,i);const g=new THREE.Group();g.name='Campus '+mode+' '+i;g.add(c.model);g.visible=false;root.add(g);
  const shade=new THREE.Mesh(new THREE.PlaneGeometry(mode==='cycle'?.85:.78,mode==='cycle'?1.85:.75),shadowMat);shade.rotation.x=-Math.PI/2;shade.position.y=.018;g.add(shade);
  actors.push({mode,controller:c,g,path:null,dir:i%2?1:-1,distance:0,speed:mode==='cycle'?3.4+(i%2)*.5:1.04+(i%5)*.11,index:i,elapsed:0,turn:0,retry:0});
 }
 let failure=0;
 // Serialize clone creation; no new model fetches per NPC.
 (async()=>{for(let i=0;i<cap;i++)try{actor(await loadWalkingCommuter(),i,'walk');}catch(e){failure++;break;}
  for(let i=0;i<cycles;i++)try{actor(await loadRiggedCyclist(),i+cap,'cycle');}catch(e){failure++;break;}
 })();
 let last=[Infinity,Infinity],timer=1,paths=[],bikePaths=[],moved=0,visible=0,liveCycles=0;
 const allowed=(x,n)=>city.readyFor(x,n)&&!city.blocked(x,n)&&clear(x,n);
 function refresh(x,n){
  const source=[...core,...city.features()];paths=activityPaths(source,x,n,allowed,'walk',mobile?78:110);bikePaths=activityPaths(source,x,n,allowed,'cycle',mobile?95:125);last=[x,n];
 }
 function spawn(a,x,n){
  const all=a.mode==='cycle'?bikePaths:paths;
  const options=[];
  for(const p of all){
   for(let q=4;q<p.length-3;q+=6){
    const sample=samplePath(p,q),dist=d(sample.point,[x,n]);
    if(dist<8||dist>(mobile?63:85)||!allowed(...sample.point))continue;
    if(actors.some(b=>b!==a&&b.g.visible&&d(sample.point,[b.g.position.x,-b.g.position.z])<6))continue;
    // Favor the closest open paths, with varied positions and direction.
    options.push({p,q,dist});
   }
  }
  options.sort((a,b)=>a.dist-b.dist);if(!options.length)return false;
  const o=options[Math.min(options.length-1,((a.index*7)%Math.min(9,options.length)))];a.path=o.p;a.distance=o.q;
  const sample=samplePath(a.path,a.distance);a.g.position.set(sample.point[0],groundHeight(...sample.point)+.05,-sample.point[1]);a.g.rotation.y=sample.angle+(a.dir<0?Math.PI:0);a.g.visible=true;return true;
 }
 function update(dt,x,n){
  timer+=dt;const radius=mobile?95:130;
  if(timer>2.2&&(d(last,[x,n])>16||paths.length===0||timer>8)){refresh(x,n);timer=0;}
  visible=liveCycles=0;
  for(const a of actors){
   if(a.path&&d([a.g.position.x,-a.g.position.z],[x,n])>radius){a.path=null;a.g.visible=false;}
   if(!a.path){a.retry-=dt;if(a.retry<=0){spawn(a,x,n);a.retry=1.6;}if(!a.path)continue;}
   const previous=a.distance;const next=advancePath(a.distance,a.dir,a.path.length,a.speed*Math.min(dt,.1));a.distance=next.distance;a.dir=next.dir;
   const sample=samplePath(a.path,a.distance),p=sample.point;
   // Avoid the player and other walkers. The original collision world still
   // controls the player; the population yields rather than trapping the user.
   const near=d(p,[x,n])<(a.mode==='cycle'?2.1:1.05);
   const other=actors.some(b=>b!==a&&b.g.visible&&d(p,[b.g.position.x,-b.g.position.z])<.85);
   if(near||other||!allowed(...p)){a.distance=previous;a.elapsed+=dt;if(a.elapsed>2.5){a.dir*=-1;a.elapsed=0;}a.controller.animate(dt,0,0,false);continue;}a.elapsed=0;
   a.g.position.set(p[0],groundHeight(...p)+.05,-p[1]);const target=sample.angle+(a.dir<0?Math.PI:0),diff=Math.atan2(Math.sin(target-a.g.rotation.y),Math.cos(target-a.g.rotation.y));a.g.rotation.y+=diff*Math.min(1,dt*6);
   a.controller.animate(dt,a.speed,a.mode==='cycle'?Math.max(-1,Math.min(1,-diff)):0,true);moved+=Math.abs(previous-a.distance);visible++;if(a.mode==='cycle')liveCycles++;
  }
 }
 return {root,update,stats:()=>({walkers:actors.filter(a=>a.mode==='walk'&&a.g.visible).length,cyclists:actors.filter(a=>a.mode==='cycle'&&a.g.visible).length,parkedCycles:parking,movedMetres:Math.round(moved*10)/10,active:visible,paths:paths.length,cyclePaths:bikePaths.length,loaded:actors.length,failures:failure})};
}
