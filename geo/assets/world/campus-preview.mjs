import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Original manually authored Grangegorman models are the authoritative visual
// layer here. The city owns the rest of Dublin, not a second copy of this area.
export const campusBounds=Object.freeze({west:-310,east:235,south:-320,north:235});
export function inCampus(x,n,pad=0){
 return x>=campusBounds.west-pad&&x<=campusBounds.east+pad&&n>=campusBounds.south-pad&&n<=campusBounds.north+pad;
}
export function campusOwns(feature){
 if(!['building','road','barrier','land'].includes(feature.kind)||!feature.coords?.length)return false;
 const a=feature.coords.reduce((p,q)=>[p[0]+q[0],p[1]+q[1]],[0,0]);
 return inCampus(a[0]/feature.coords.length,a[1]/feature.coords.length);
}

// Use actual locally-authored surfaces and material colours, retaining texture,
// vertex colour, opacity, lights and signage. Matte materials are inexpensive;
// no replacement textures or generic facade patterns are assigned to landmarks.
export function compileCampusLayer(scene,sourceRoots,{mobile=false}={}){
 scene.updateMatrixWorld(true);
 const root=new THREE.Group();root.name='Grangegorman · authored campus';
 const sectors=new Map(),materials=new Map(),bins=new Map(),temps=[];
 const audit={sourceMeshes:0,batches:0,instances:0,preserved:0,sectorCount:0,triangles:0,visibleSectors:0};
 const pos=new THREE.Vector3(),box=new THREE.Box3();
 const cell=mobile?56:72;
 const sector=(x,z)=>{
  const k=Math.floor(x/cell)+':'+Math.floor(z/cell);
  if(!sectors.has(k)){
   const group=new THREE.Group(),cx=(Math.floor(x/cell)+.5)*cell,cz=(Math.floor(z/cell)+.5)*cell;
   group.name='Campus sector '+k;root.add(group);sectors.set(k,{group,cx,cz,radius:cell*.72});
  }
  return sectors.get(k);
 };
 const matFor=m=>{
  if(materials.has(m.id))return materials.get(m.id);
  // A real-time physical glass material is costly and visually unstable on
  // phones. Preserve the authored tint and translucency with a diffuse shader.
  const mat=m.isMeshBasicMaterial?m:new THREE.MeshLambertMaterial({
   color:m.color||0xffffff,map:m.map,alphaMap:m.alphaMap,vertexColors:m.vertexColors,
   transparent:m.transparent,opacity:m.opacity,alphaTest:m.alphaTest,depthWrite:m.depthWrite,
   depthTest:m.depthTest,side:m.side,polygonOffset:m.polygonOffset,polygonOffsetFactor:m.polygonOffsetFactor,
   polygonOffsetUnits:m.polygonOffsetUnits,emissive:m.emissive||0x000000,emissiveMap:m.emissiveMap,
   emissiveIntensity:m.emissiveIntensity??1,visible:m.visible,toneMapped:m.toneMapped
  });
  // Consolidate identical authored plain finishes that were created per object.
  const key=[mat.type,mat.color?.getHex(),mat.map?.id,mat.alphaMap?.id,mat.vertexColors,mat.transparent,mat.opacity,
   mat.alphaTest,mat.depthWrite,mat.depthTest,mat.side,mat.polygonOffset,mat.polygonOffsetFactor,
   mat.polygonOffsetUnits,mat.emissive?.getHex(),mat.emissiveMap?.id,mat.emissiveIntensity,mat.toneMapped].join('|');
  const resolved=materials.get(key)||mat;if(resolved!==mat&&mat!==m)mat.dispose();
  materials.set(key,resolved);materials.set(m.id,resolved);return resolved;
 };
 const register=(sec,mesh)=>{
  sec.group.add(mesh);
  mesh.geometry?.computeBoundingBox();
  if(mesh.isInstancedMesh)mesh.computeBoundingBox();
  const b=(mesh.isInstancedMesh?mesh.boundingBox:mesh.geometry?.boundingBox);
  if(b&&!b.isEmpty()){
   box.copy(b).applyMatrix4(mesh.matrix);
   sec.radius=Math.max(sec.radius,Math.hypot(Math.max(Math.abs(box.min.x-sec.cx),Math.abs(box.max.x-sec.cx)),Math.max(Math.abs(box.min.z-sec.cz),Math.abs(box.max.z-sec.cz))));
  }
 };
 const copy=(obj,sec)=>{
  const mesh=obj.clone(false);mesh.material=Array.isArray(obj.material)?obj.material.map(matFor):matFor(obj.material);
  mesh.matrix.copy(obj.matrixWorld);mesh.matrixAutoUpdate=false;mesh.castShadow=false;mesh.receiveShadow=false;
  register(sec,mesh);audit.preserved++;
 };
 const insert=(obj)=>{
  if(!obj.geometry||!obj.isMesh||obj.isSkinnedMesh)return;
  if(obj.isInstancedMesh){
   // Spatially partition instancing; far-away batches no longer force all
   // identical windows, hedges and rails to be drawn on every frame.
   const byCell=new Map(),m=new THREE.Matrix4(),world=new THREE.Matrix4(),color=new THREE.Color();
   for(let i=0;i<obj.count;i++){
    obj.getMatrixAt(i,m);world.multiplyMatrices(obj.matrixWorld,m);pos.setFromMatrixPosition(world);
    if(!inCampus(pos.x,-pos.z,35))continue;
    const sec=sector(pos.x,pos.z);if(!byCell.has(sec))byCell.set(sec,[]);byCell.get(sec).push({i,m:world.clone()});
   }
   for(const [sec,items] of byCell){
    const material=Array.isArray(obj.material)?obj.material.map(matFor):matFor(obj.material);
    const mesh=new THREE.InstancedMesh(obj.geometry,material,items.length);
    items.forEach(({i,m},j)=>{mesh.setMatrixAt(j,m);if(obj.instanceColor){obj.getColorAt(i,color);mesh.setColorAt(j,color);}});
    mesh.instanceMatrix.needsUpdate=true;mesh.castShadow=false;mesh.receiveShadow=false;register(sec,mesh);
    audit.instances+=items.length;audit.triangles+=(obj.geometry.index?.count||obj.geometry.attributes.position.count)/3*items.length;
   }
   audit.sourceMeshes++;return;
  }
  obj.geometry.computeBoundingBox();box.copy(obj.geometry.boundingBox).applyMatrix4(obj.matrixWorld);box.getCenter(pos);
  if(!inCampus(pos.x,-pos.z,36))return;
  const sec=sector(pos.x,pos.z);audit.sourceMeshes++;
  const count=obj.geometry.index?.count||obj.geometry.attributes.position.count;
  audit.triangles+=count/3;
  const m=obj.material;
  // Transparent signage, alpha surfaces and multi-material models retain
  // their individual draw order and exact original group assignments.
  if(Array.isArray(m)||!m||m.transparent||obj.renderOrder!==0||count>120000){copy(obj,sec);return;}
  const mat=matFor(m);
  const g=obj.geometry.index?obj.geometry.toNonIndexed():obj.geometry.clone();
  g.applyMatrix4(obj.matrixWorld);
  const p=g.attributes.position;
  if(!g.attributes.normal)g.computeVertexNormals();
  if(!g.attributes.uv)g.setAttribute('uv',new THREE.BufferAttribute(new Float32Array(p.count*2),2));
  if(mat.vertexColors&&!g.attributes.color)g.setAttribute('color',new THREE.BufferAttribute(new Float32Array(p.count*3).fill(1),3));
  for(const name of Object.keys(g.attributes))if(!['position','normal','uv',...(mat.vertexColors?['color']:[])].includes(name))g.deleteAttribute(name);
  for(const name of Object.keys(g.attributes)){
   const a=g.attributes[name];if(a.isInterleavedBufferAttribute||a.normalized||!(a.array instanceof Float32Array)){
    const v=new Float32Array(a.count*a.itemSize);for(let i=0;i<a.count;i++){v[i*a.itemSize]=a.getX(i);if(a.itemSize>1)v[i*a.itemSize+1]=a.getY(i);if(a.itemSize>2)v[i*a.itemSize+2]=a.getZ(i);if(a.itemSize>3)v[i*a.itemSize+3]=a.getW(i);}
    g.setAttribute(name,new THREE.BufferAttribute(v,a.itemSize));
   }
  }
  g.clearGroups();
  const k=sec.group.name+'|'+mat.id+'|'+(g.attributes.color?.itemSize||0);
  if(!bins.has(k))bins.set(k,{sec,mat,geoms:[],count:0});
  const b=bins.get(k);b.geoms.push(g);b.count+=p.count;temps.push(g);
 };
 for(const o of sourceRoots){
  // Respect visibility prior to compiling, e.g. hidden interactive doors.
  o.traverseVisible(insert);
 }
 for(const {sec,mat,geoms} of bins.values()){
  let list=[],count=0;
  const flush=()=>{if(!list.length)return;const geometry=mergeGeometries(list);if(geometry){const mesh=new THREE.Mesh(geometry,mat);mesh.updateMatrix();register(sec,mesh);audit.batches++;}list=[];count=0;};
  for(const g of geoms){if(count+g.attributes.position.count>180000)flush();list.push(g);count+=g.attributes.position.count;}flush();
 }
 for(const g of temps)g.dispose();
 audit.sectorCount=sectors.size;
 scene.add(root);
 function update(x,n){
  let count=0;
  const radius=mobile?155:255;
  for(const s of sectors.values()){
   s.group.visible=Math.hypot(s.cx-x,s.cz+n)<=radius+s.radius;
   if(s.group.visible)count++;
  }
  audit.visibleSectors=count;
 }
 return {root,audit,update};
}
