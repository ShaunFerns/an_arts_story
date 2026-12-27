import * as THREE from 'three';
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js';
const B=[-512,-512,512,512];
export async function exportCampusScene(scene,city,hero,anchor){
 // Exact scene, not a reconstruction from footprints. Preserve the existing
 // projected metre coordinate system. Do not export the character, UI, sky or
 // baked ground shadows: Blender uses real lights instead.
 const root=new THREE.Group();root.name='Grangegorman | game environment';root.userData={anchor,units:'metres',bounds:B,source:'OpenStreetMap contributors (ODbL 1.0); original authored architectural assets',heightCaveat:'Visual estimates, not survey'};
 const mats=new Map(),stats={objects:0,triangles:0,instances:0,tiles:[],hero:[]};
 function material(m,vertexColors=false){
  if(Array.isArray(m))return m.map(x=>material(x,vertexColors));
  const k=m.uuid+':'+vertexColors;if(mats.has(k))return mats.get(k);
  let c=m.isMeshLambertMaterial?new THREE.MeshStandardMaterial({color:m.color,map:m.map,side:m.side,vertexColors:m.vertexColors||vertexColors,roughness:.88,transparent:m.transparent,opacity:m.opacity,alphaTest:m.alphaTest,depthWrite:m.depthWrite}):m.clone();
  if(vertexColors)c.vertexColors=true;
  c.name=m.name||('Surface '+m.color?.getHexString()+(m.map?' '+m.map.uuid.slice(0,6):''));mats.set(k,c);return c;
 }
 const matrix=new THREE.Matrix4(),normalMatrix=new THREE.Matrix3(),pt=new THREE.Vector3(),nt=new THREE.Vector3(),col=new THREE.Color();
 function instances(o){
  const g=o.geometry.index?o.geometry.toNonIndexed():o.geometry,src=g.attributes.position,nrm=g.attributes.normal,uv=g.attributes.uv,C=src.count*o.count;
  const p=new Float32Array(C*3),n=new Float32Array(C*3),u=new Float32Array(C*2),colors=o.instanceColor?new Float32Array(C*3):null;
  for(let k=0;k<o.count;k++){
   o.getMatrixAt(k,matrix);matrix.premultiply(o.matrixWorld);normalMatrix.getNormalMatrix(matrix);
   if(colors)o.getColorAt(k,col);
   for(let j=0;j<src.count;j++){
    const i=k*src.count+j;pt.fromBufferAttribute(src,j).applyMatrix4(matrix).toArray(p,i*3);
    if(nrm)nt.fromBufferAttribute(nrm,j).applyNormalMatrix(normalMatrix).toArray(n,i*3);
    if(uv){u[i*2]=uv.getX(j);u[i*2+1]=uv.getY(j);}
    if(colors)col.toArray(colors,i*3);
   }
  }
  const geom=new THREE.BufferGeometry();geom.setAttribute('position',new THREE.BufferAttribute(p,3));if(nrm)geom.setAttribute('normal',new THREE.BufferAttribute(n,3));else geom.computeVertexNormals();
  if(uv)geom.setAttribute('uv',new THREE.BufferAttribute(u,2));if(colors)geom.setAttribute('color',new THREE.BufferAttribute(colors,3));
  if(Array.isArray(o.material)){for(let i=0;i<o.count;i++)for(const g0 of g.groups)geom.addGroup(i*src.count+g0.start,g0.count,g0.materialIndex);}
  if(g!==o.geometry)g.dispose();stats.instances+=o.count;return new THREE.Mesh(geom,material(o.material,!!colors));
 }
 function terrain(o){
  const geo=o.geometry.clone(),src=geo.attributes.position,old=geo.index.array,parts=[];geo.clearGroups();
  for(const g of o.geometry.groups){
   const start=parts.length;
   for(let j=g.start;j<g.start+g.count;j+=3){
    let x=0,n=0;for(let i=0;i<3;i++){x+=src.getX(old[j+i])/3;n-=src.getZ(old[j+i])/3;}
    if(x>=B[0]&&x<=B[2]&&n>=B[1]&&n<=B[3])parts.push(old[j],old[j+1],old[j+2]);
   }
   if(parts.length>start)geo.addGroup(start,parts.length-start,g.materialIndex);
  }
  geo.setIndex(parts);return geo;
 }
 function add(source,parent,{ground=false}={}){
  source.updateWorldMatrix(true,true);
  source.traverse(o=>{
   if(!o.isMesh||!o.geometry?.attributes.position||o.isSkinnedMesh||!o.visible||o.name==='shade')return;
   if(o.material?.isMeshBasicMaterial&&o.material.transparent&&!o.material.map)return;
   let m;if(o.isInstancedMesh)m=instances(o);
   else {
    const geo=ground?terrain(o):o.geometry.clone();
    const mat=Array.isArray(o.material)?o.material.map(x=>material(x)):material(o.material);
    m=new THREE.Mesh(geo,mat);m.applyMatrix4(o.matrixWorld);
   }
   m.name=o.name||o.material?.name||parent.name+' mesh '+(parent.children.length+1);m.userData={source:source.name};parent.add(m);stats.objects++;stats.triangles+=(m.geometry.index?.count??m.geometry.attributes.position.count)/3;
  });
 }
 // At a central pose, the world has loaded all tiles intersecting this campus
 // envelope. Parents are named and retained for Blender's collection structure.
 const groundGroup=new THREE.Group();groundGroup.name='Terrain and campus grading';root.add(groundGroup);
 for(const o of scene.children)if(o.name.startsWith('Base terrain'))add(o,groundGroup,{ground:true});
 const cityGroup=new THREE.Group();cityGroup.name='Mapped campus and surrounding streets';root.add(cityGroup);
 for(const [k,t] of city.tiles){
  const [x,n]=k.split('_').map(Number);
  if(x<-2||x>1||n<-2||n>1)continue;
  const group=new THREE.Group();group.name='Map tile '+k;cityGroup.add(group);add(t.group,group);stats.tiles.push(k);
 }
 const landmarks=new THREE.Group();landmarks.name='Authored landmarks and landscaping';root.add(landmarks);
 for(const source of hero.root.children){
  if(source.name.includes('contact lighting'))continue;
  const group=new THREE.Group();group.name=source.name;landmarks.add(group);add(source,group);stats.hero.push(source.name);
 }
 root.updateMatrixWorld(true);
 if(stats.tiles.length<8||!stats.hero.includes('East Quad architecture')||stats.triangles<100000)throw Error('Incomplete campus export: '+JSON.stringify(stats));
 const exporter=new GLTFExporter();
 const buffer=await exporter.parseAsync(root,{binary:true,onlyVisible:false,maxTextureSize:2048,trs:false});
 const blob=new Blob([buffer],{type:'model/gltf-binary'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='Grangegorman-Game-Geometry.glb';a.click();setTimeout(()=>URL.revokeObjectURL(url),120000);
 return {...stats,bytes:blob.size};
}
