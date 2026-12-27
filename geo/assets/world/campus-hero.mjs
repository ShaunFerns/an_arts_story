import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

// Original landmark artwork is retained: bake transforms, UV repeats and
// compatible material batches without changing the registered geography.
export function createCampusHeroLayer(scene,sections,{mobile=false,heightAt}={}){
 const root=new THREE.Group();root.name='East Quad | authored landmark district';scene.add(root);
 const groups=[],stats={sourceMeshes:0,batches:0,triangles:0,instances:0,sections:[]};
 const materials=new Map(),reflection=glassReflection();
 const matKey=m=>[m.type,m.color?.getHex(),m.map?.source?.uuid,m.side,m.transparent,m.opacity,m.alphaTest,m.depthWrite,m.roughness,m.metalness,m.clearcoat,m.emissive?.getHex(),m.emissiveIntensity,m.vertexColors,m.polygonOffset,m.polygonOffsetFactor,m.polygonOffsetUnits,m.toneMapped,m.flatShading].join('|');
 const isGlass=m=>m.isMeshPhysicalMaterial&&m.roughness<.38&&m.color&&m.color.b>m.color.r*1.20;
 function canonical(m){
  const key=matKey(m);if(materials.has(key))return materials.get(key);
  let next=m.clone();
  if(mobile&&!m.transparent&&!isGlass(m)&&m.isMeshStandardMaterial){
   next=new THREE.MeshLambertMaterial({color:m.color,map:m.map,side:m.side,vertexColors:m.vertexColors,emissive:m.emissive,emissiveIntensity:m.emissiveIntensity,polygonOffset:m.polygonOffset,polygonOffsetFactor:m.polygonOffsetFactor,polygonOffsetUnits:m.polygonOffsetUnits});
  }
  if(isGlass(m)&&!m.map){next.map=reflection;next.color=new THREE.Color(0x9db5bd).lerp(m.color,.30);next.roughness=.26;next.metalness=.10;next.emissive=new THREE.Color(0x192b35);next.emissiveIntensity=.33;}
  if(m.map){
   // Cloned brick textures have different repeats but share image bytes. The
   // repeat/offset is baked into the per-mesh UVs before batching.
   next.map=m.map.clone();next.map.offset.set(0,0);next.map.repeat.set(1,1);next.map.center.set(0,0);next.map.rotation=0;next.map.matrixAutoUpdate=true;next.map.updateMatrix();next.map.needsUpdate=true;
  }
  materials.set(key,next);return next;
 }
 const triangles=g=>(g.index?.count??g.attributes.position.count)/3;
 function addIndividual(o,g,material=undefined){
  const c=o.clone(false);c.matrixAutoUpdate=false;c.matrix.copy(o.matrixWorld);c.material=material||o.material;c.castShadow=false;c.receiveShadow=false;g.add(c);stats.batches++;stats.triangles+=triangles(o.geometry)*(o.isInstancedMesh?o.count:1);return c;
 }
 // The original landscape is intentionally dense. Keep the principal
 // tree structure at every quality level; thin micro-twigs and leaf sprays
 // without removing specimen trees, beds or other mapped features.
 const branchGeometry=new THREE.CylinderGeometry(.57,1,1,mobile?4:5);
 const branchScale=new THREE.Vector3();
 function addInstances(o,g){
  const foliage=/foliage|ivy/i.test(o.name),branches=/branches/i.test(o.name);
  const stride=foliage?(mobile?10:4):branches?(mobile?5:3):1;
  const local=new THREE.Matrix4(),iMat=new THREE.Matrix4(),color=new THREE.Color(),selected=[];
  for(let k=0;k<o.count;k++){
   let keep=k%stride===0;
   if(branches&&!keep){
    o.getMatrixAt(k,local);branchScale.setFromMatrixScale(local);
    // Keep tree trunks and primary limbs, regardless of sampling interval.
    keep=branchScale.x>=.032;
   }
   if(keep)selected.push(k);
  }
  const geo=branches?branchGeometry:o.geometry;
  const material=mobile&&(foliage||branches)?canonical(o.material):o.material;
  const result=new THREE.InstancedMesh(geo,material,selected.length);
  for(let j=0;j<selected.length;j++){
   const k=selected[j];o.getMatrixAt(k,local);
   if(foliage&&stride>1)local.scale(new THREE.Vector3(1.33,1.22,1.33));
   iMat.multiplyMatrices(o.matrixWorld,local);result.setMatrixAt(j,iMat);
   if(o.instanceColor){o.getColorAt(k,color);result.setColorAt(j,color);}
  }
  result.name=o.name;result.computeBoundingSphere();g.add(result);stats.batches++;stats.instances+=selected.length;stats.triangles+=triangles(geo)*selected.length;
 }
 for(const [name,objects] of sections){
  if(!objects.length)continue;
  const group=new THREE.Group();group.name=name;root.add(group);
  const batches=new Map(),box=new THREE.Box3();
  for(const source of objects){
   source.updateWorldMatrix(true,true);
   source.traverse(o=>{
    if(!o.isMesh||!o.visible||!o.geometry?.attributes.position)return;
    stats.sourceMeshes++;
    if(o.isInstancedMesh){addInstances(o,group);return;}
    const m=o.material;
    // Transparent glass, decals, material groups and named sign geometry
    // retain their original render semantics. Batch opaque architecture.
    if(Array.isArray(m)||!m||m.transparent||m.isShaderMaterial||m.normalMap||m.roughnessMap||m.bumpMap||m.alphaMap||o.name==='EastQuadGoldNorthEntranceWallSign'){
     addIndividual(o,group);return;
    }
    const base=o.geometry,geo=base.index?base.toNonIndexed():base.clone();
    for(const key of Object.keys(geo.attributes))if(!['position','normal','uv','color'].includes(key))geo.deleteAttribute(key);
    if(!geo.attributes.normal)geo.computeVertexNormals();
    if(!geo.attributes.uv)geo.setAttribute('uv',new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count*2),2));
    if(m.map){m.map.updateMatrix();const uv=geo.attributes.uv,v=new THREE.Vector2();for(let i=0;i<uv.count;i++){v.set(uv.getX(i),uv.getY(i)).applyMatrix3(m.map.matrix);uv.setXY(i,v.x,v.y);}}
    if(!m.vertexColors&&geo.attributes.color)geo.deleteAttribute('color');
    if(m.vertexColors&&!geo.attributes.color)geo.setAttribute('color',new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count*3).fill(1),3));
    geo.applyMatrix4(o.matrixWorld);geo.clearGroups();
    const key=matKey(m)+'|'+o.renderOrder+'|'+Object.keys(geo.attributes).sort().join(',');
    if(!batches.has(key))batches.set(key,{material:canonical(m),geos:[],order:o.renderOrder});
    batches.get(key).geos.push(geo);
   });
  }
  for(const [key,{material,geos,order}] of batches){
   const merged=mergeGeometries(geos);geos.forEach(g=>g.dispose());if(!merged)throw Error('Landmark geometry batch incompatible: '+key);
   merged.computeBoundingSphere();const mesh=new THREE.Mesh(merged,material);mesh.renderOrder=order;group.add(mesh);stats.batches++;stats.triangles+=triangles(merged);
  }
  box.setFromObject(group);const center=box.getCenter(new THREE.Vector3()),radius=box.getSize(new THREE.Vector3()).length()/2;
  group.userData.center=[center.x,-center.z];groups.push({group,center,radius});stats.sections.push({name,meshes:group.children.length});
 }
 // Soft ground contact for the mapped planted beds/trees. The wide city keeps
 // the cheap projected building shadows; these discs soften the close view.
 if(heightAt){
  const shade=new THREE.Group();shade.name='East Quad local contact lighting';root.add(shade);
  const tex=document.createElement('canvas');tex.width=64;tex.height=64;const ctx=tex.getContext('2d'),grad=ctx.createRadialGradient(32,32,1,32,32,32);
  grad.addColorStop(0,'rgba(24,36,32,.37)');grad.addColorStop(.52,'rgba(24,36,32,.15)');grad.addColorStop(1,'rgba(24,36,32,0)');ctx.fillStyle=grad;ctx.fillRect(0,0,64,64);
  const map=new THREE.CanvasTexture(tex),mat=new THREE.MeshBasicMaterial({map,transparent:true,opacity:.8,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2});
  const matrices=[[82,-77,4.0],[105,-83,3.8],[132,-92,5.6],[149,-96,3.4],[60.4,-150.7,3.2],[83.5,-143.6,3],[105,-158.4,4],[124,-160.4,3.6]];
  const geometries=matrices.map(([x,n,w])=>{const g=new THREE.PlaneGeometry(w,w*.72);g.rotateX(-Math.PI/2);g.translate(x,heightAt(x,n)+.18,-n);return g.toNonIndexed();});const g=mergeGeometries(geometries);geometries.forEach(x=>x.dispose());const mesh=new THREE.Mesh(g,mat);mesh.renderOrder=4;shade.add(mesh);
  groups.push({group:shade,center:new THREE.Vector3(102,0,120),radius:80});stats.batches++;stats.triangles+=triangles(g);
 }
 function update(x,n){for(const {group,center,radius} of groups)group.visible=Math.hypot(x-center.x,n+center.z)<radius+(/landscape|contact lighting/i.test(group.name)?(mobile?105:180):(mobile?160:245));}
 return {root,update,stats:()=>({...stats,visible:groups.filter(s=>s.group.visible).map(s=>s.group.name)})};
}
function glassReflection(){
 const canvas=document.createElement('canvas');canvas.width=128;canvas.height=256;
 const c=canvas.getContext('2d'),g=c.createLinearGradient(0,0,0,256);
 g.addColorStop(0,'#e1ebee');g.addColorStop(.35,'#9bbed0');g.addColorStop(.64,'#829ea9');g.addColorStop(1,'#607579');c.fillStyle=g;c.fillRect(0,0,128,256);
 // Original, abstract sky and surroundings: no baked photographic copy.
 c.fillStyle='rgba(243,245,237,.18)';c.fillRect(0,42,128,17);c.fillRect(0,65,128,4);
 c.fillStyle='rgba(35,52,57,.15)';for(let i=0;i<8;i++){const w=10+i%3*3,h=34+(i*19)%45;c.fillRect(i*18,256-h,w,h);}
 c.fillStyle='rgba(255,255,255,.07)';c.fillRect(6,0,5,256);
 const t=new THREE.CanvasTexture(canvas);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;return t;
}
