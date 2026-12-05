import * as THREE from 'three';
import {groundFinish} from './surfaces.mjs';

const pitches=[
 ['way/549620682','Pitch 1 · grass soccer and rugby',false,false],
 ['way/549620681','Pitch 2 · grass GAA',true,false],
 ['way/516818421','Pitch 3 · synthetic soccer',false,true],
 ['way/1336277231','Pitch 4 · small-sided synthetic',false,true],
];
const fenceWays=new Set(['way/1335910063','way/1335910064','way/1335910066','way/516818425','way/1336277232']);
const steel=new THREE.MeshStandardMaterial({color:0x56605b,roughness:.8});
const wire=new THREE.LineBasicMaterial({color:0x545e58,transparent:true,opacity:.46});
const net=new THREE.LineBasicMaterial({color:0xe1e0cf,transparent:true,opacity:.55});
const enamel=new THREE.MeshStandardMaterial({color:0xe0e1d3,roughness:.74});
const paint=new THREE.MeshStandardMaterial({color:0xd9ddc9,roughness:1,side:THREE.DoubleSide});
const stripeA=new THREE.MeshStandardMaterial({color:0x748459,roughness:1});
const stripeB=new THREE.MeshStandardMaterial({color:0x7d8b63,roughness:1});
const turf=groundFinish('grass').clone();
turf.color.setHex(0x7a9278);
const box=new THREE.BoxGeometry(1,1,1);
const blend=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
const xAxis=new THREE.Vector3(1,0,0);

function point(heightAt,[x,n],lift=0){
 return new THREE.Vector3(x,heightAt(x,n)+lift,-n);
}
function solidSegment(a,b,width){
 const delta=b.clone().sub(a);
 const orientation=new THREE.Quaternion().setFromUnitVectors(xAxis,delta.clone().normalize());
 return new THREE.Matrix4().compose(a.clone().lerp(b,.5),orientation,new THREE.Vector3(delta.length(),width,width));
}
function batch(scene,matrices,material,name){
 const mesh=new THREE.InstancedMesh(box,material,matrices.length);
 matrices.forEach((matrix,i)=>mesh.setMatrixAt(i,matrix));
 mesh.name=name;mesh.computeBoundingSphere();scene.add(mesh);
}
function lines(scene,vertices,material,name){
 const geometry=new THREE.BufferGeometry();
 geometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
 const line=new THREE.LineSegments(geometry,material);
 line.name=name;scene.add(line);
}

export function addPlayingFieldFence(scene,feature,height,heightAt){
 if(!fenceWays.has(feature.id))return false;
 const vertices=[],supports=[];
 for(const [i,b] of feature.coords.slice(1).entries()){
  const a=feature.coords[i],span=Math.hypot(b[0]-a[0],b[1]-a[1]);
  if(span<.06)continue;
  const panels=Math.ceil(span/3);
  for(let j=0;j<panels;j++){
   const start=blend(a,b,j/panels),end=blend(a,b,(j+1)/panels);
   supports.push(solidSegment(point(heightAt,start,.04),point(heightAt,start,height),.079));
   for(const h of [.11,height-.035])supports.push(solidSegment(point(heightAt,start,h),point(heightAt,end,h),.034));
   for(let k=1;k<16;k++){
    const p=blend(start,end,k/16);
    vertices.push(...point(heightAt,p,.14).toArray(),...point(heightAt,p,height-.035).toArray());
   }
   for(let k=1;k<13;k++)vertices.push(...point(heightAt,start,height*k/13).toArray(),...point(heightAt,end,height*k/13).toArray());
  }
 }
 batch(scene,supports,steel,'The Fields · fence posts and rails');
 lines(scene,vertices,wire,'The Fields · open sports fencing');
 return true;
}

export function addPlayingFields(scene,features,heightAt,pavedArea){
 const markings=[],goals=[],nets=[],lights=[];
 for(const [id,name,gaa,synthetic] of pitches){
  const pitch=features.find(f=>f.id===id);
  if(!pitch)continue;
  const outline=pitch.coords.slice(0,-1);
  const direction=outline.map((a,i)=>{
   const b=outline[(i+1)%outline.length];
   return [b[0]-a[0],b[1]-a[1]];
  }).sort((a,b)=>Math.hypot(...b)-Math.hypot(...a))[0];
  const length=Math.hypot(...direction),axis=direction.map(v=>v/length),normal=[-axis[1],axis[0]];
  const project=(p,v)=>p[0]*v[0]+p[1]*v[1];
  const u=outline.map(p=>project(p,axis)),v=outline.map(p=>project(p,normal));
  const mid=(values)=>(Math.min(...values)+Math.max(...values))/2;
  const [u0,v0]=[mid(u),mid(v)];
  const half=(values)=>(Math.max(...values)-Math.min(...values))/2;
  const l=half(u)-1.9,w=half(v)-1.7;
  const loc=(x,z)=>[axis[0]*(x+u0)+normal[0]*(z+v0),axis[1]*(x+u0)+normal[1]*(z+v0)];
  const raised=(x,z,h)=>point(heightAt,loc(x,z),h);
  const rectangle=(a,b,c,d)=>[loc(a,c),loc(b,c),loc(b,d),loc(a,d),loc(a,c)];

  // Subtle mowing bands on natural grass and a separate infill tone on 3G.
  if(synthetic)pavedArea(pitch.coords,turf,.072,'The Fields · '+name,2);
  else for(let j=0;j<12;j++){
   const a=-l+2*l*j/12,b=-l+2*l*(j+1)/12;
   pavedArea(rectangle(a,b,-w,w),j%2?stripeA:stripeB,.069,'The Fields · '+name,2);
  }

  function stroke(a,b,width=.115){
   const dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz);
   const ex=-dz/l*width/2,ez=dx/l*width/2;
   const corners=[[a[0]+ex,a[1]+ez],[b[0]+ex,b[1]+ez],[b[0]-ex,b[1]-ez],[a[0]-ex,a[1]-ez]];
   for(const i of [0,1,2,0,2,3])markings.push(...raised(...corners[i],.105).toArray());
  }
  function polyline(points){
   for(let i=1;i<points.length;i++)stroke(points[i-1],points[i]);
  }
  polyline([[-l,-w],[l,-w],[l,w],[-l,w],[-l,-w]]);
  stroke([0,-w],[0,w]);
  if(!gaa){
   const radius=Math.min(9.15,w*.30);
   polyline(Array.from({length:37},(_,i)=>[Math.cos(i*Math.PI/18)*radius,Math.sin(i*Math.PI/18)*radius]));
  }

  const goalWidth=gaa?6.5:l>36?7.32:4.9;
  for(const end of [-1,1]){
   const line=end*l;
   if(gaa){
    for(const metres of [13,20,45])stroke([line-end*metres,-w],[line-end*metres,w]);
   }else{
    for(const [length,side] of [[Math.min(16.5,l*.33),Math.min(w*.65,20.16)],[Math.min(5.5,l*.14),goalWidth/2+4]]){
     polyline([[line,-side],[line-end*length,-side],[line-end*length,side],[line,side]]);
    }
   }
   const crossbar=gaa?2.5:2.44,post=gaa?6.7:crossbar,z=goalWidth/2;
   const depth=1.6;
   for(const side of [-1,1]){
    goals.push(solidSegment(raised(line,side*z,.06),raised(line,side*z,post),.104));
    goals.push(solidSegment(raised(line,side*z,crossbar),raised(line+end*depth,side*z,.17),.053));
   }
   goals.push(solidSegment(raised(line,-z,crossbar),raised(line,z,crossbar),.104));
   for(let i=0;i<=26;i++){
    const width=-z+2*z*i/26;
    nets.push(...raised(line,width,crossbar).toArray(),...raised(line+end*depth,width,.17).toArray());
   }
   for(let i=1;i<=9;i++){
    const t=i/9,x=line+end*depth*t,h=crossbar+( .17-crossbar)*t;
    nets.push(...raised(x,-z,h).toArray(),...raised(x,z,h).toArray());
   }
  }

  // Floodlights stay on the perimeter and leave the sightline across the turf open.
  if(l>34)for(const side of [-1,1])for(const x of [-l*.58,l*.58]){
   const z=side*(w+3.4),h=12.8;
   lights.push(solidSegment(raised(x,z,.05),raised(x,z,h),.17));
   lights.push(solidSegment(raised(x-.55,z,h),raised(x+.55,z,h),.09));
   for(const offset of [-.40,.0,.40]){
    const position=raised(x+offset,z-side*.06,h+.06);
    const matrix=new THREE.Matrix4().makeScale(.32,.23,.22).setPosition(position);
    goals.push(matrix);
   }
  }
 }
 const geometry=new THREE.BufferGeometry();
 geometry.setAttribute('position',new THREE.Float32BufferAttribute(markings,3));
 geometry.computeVertexNormals();
 const marks=new THREE.Mesh(geometry,paint);marks.name='The Fields · pitch markings';scene.add(marks);
 batch(scene,goals,enamel,'The Fields · goals and floodlight heads');
 batch(scene,lights,steel,'The Fields · floodlight masts');
 lines(scene,nets,net,'The Fields · goal nets');
}
