import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {decodeCampusGlb,distanceToBounds,chooseCampusLevel,validCampusManifest} from './blender-campus-logic.mjs';
const manifestUrl = new URL('../blender-campus/manifest.json',import.meta.url);
function dispose(root){
 const geometries=new Set(),materials=new Set(),textures=new Set();
 root.traverse(o=>{if(o.geometry)geometries.add(o.geometry);for(const m of (Array.isArray(o.material)?o.material:[o.material]))if(m){materials.add(m);for(const value of Object.values(m))if(value?.isTexture&&value!==m.envMap)textures.add(value);}});
 root.removeFromParent();geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());textures.forEach(t=>t.dispose());
}
function reflection(renderer){
 // Original neutral outdoor reflection gradient; only used by the preview.
 const canvas=document.createElement('canvas');canvas.width=512;canvas.height=256;
 const c=canvas.getContext('2d'),g=c.createLinearGradient(0,0,0,256);
 g.addColorStop(0,'#89b0ca');g.addColorStop(.38,'#ccdce2');g.addColorStop(.5,'#dae0db');g.addColorStop(.53,'#797c70');g.addColorStop(1,'#4e5348');
 c.fillStyle=g;c.fillRect(0,0,512,256);
 const sky=new THREE.CanvasTexture(canvas);sky.colorSpace=THREE.SRGBColorSpace;sky.mapping=THREE.EquirectangularReflectionMapping;
 const gen=new THREE.PMREMGenerator(renderer),target=gen.fromEquirectangular(sky);gen.dispose();sky.dispose();return target;
}
async function loadAsset(loader,entry,level,env){
 const spec=entry.levels[level],url=new URL(spec.gzipFile,manifestUrl);
 const r=await fetch(url,{signal:AbortSignal.timeout(18000)});if(!r.ok)throw Error('Asset fetch '+r.status);
 const bytes=await decodeCampusGlb(await r.arrayBuffer(),spec.bytes);
 const gltf=await loader.parseAsync(bytes,new URL('.',url).href),root=gltf.scene;
 root.name='Blender | '+entry.name+' | '+level;
 root.updateMatrixWorld(true);
 const b=new THREE.Box3().setFromObject(root),[[x0,n0,h0],[x1,n1,h1]]=entry.boundsBlender;
 const expect=[x0,h0,-n1,x1,h1,-n0],actual=[...b.min.toArray(),...b.max.toArray()];
 if(actual.some((v,i)=>!Number.isFinite(v)||Math.abs(v-expect[i])>1.5)){dispose(root);throw Error('Asset coordinate mismatch '+entry.name);}
 root.traverse(o=>{if(!o.isMesh)return;o.castShadow=false;o.receiveShadow=false;for(const m of Array.isArray(o.material)?o.material:[o.material])if(m?.isMeshStandardMaterial){m.envMap=env;m.envMapIntensity=.55;m.needsUpdate=true;}});
 return root;
}
/** Explicit opt-in; low level remains loaded so a failed high-detail request
 * can never leave an empty building. Existing OSM collision is authoritative. */
export async function createBlenderCampusPreview(scene,renderer,{mobile=false}={}){
 const response=await fetch(manifestUrl,{signal:AbortSignal.timeout(8000)});
 if(!response.ok)throw Error('Preview manifest unavailable');
 const manifest=await response.json();if(!validCampusManifest(manifest))throw Error('Unexpected Blender manifest');
 const group=new THREE.Group();group.name='Blender architectural preview';
 const reflectionTarget=reflection(renderer),loader=new GLTFLoader(),items=[];
 const failures=[];
 await Promise.all(manifest.assets.map(async entry=>{
  try{const base=await loadAsset(loader,entry,'lod1',reflectionTarget.texture);base.visible=false;group.add(base);items.push({entry,base,detail:null,pending:false,retryAfter:0,level:'lod1',distance:Infinity});}
  catch(error){console.warn('Keeping existing model:',entry.name,error);failures.push(entry.name);}
 }));
 if(!items.length){reflectionTarget.dispose();return null;}
 scene.add(group);
 function update(x,n){
  for(const item of items){
   const d=item.distance=distanceToBounds(x,n,item.entry.boundsBlender);
   const {level,visible,unload}=chooseCampusLevel(d,item.level,mobile);
   if(level==='lod0'&&!item.detail&&!item.pending&&performance.now()>item.retryAfter){
    item.pending=true;
    loadAsset(loader,item.entry,'lod0',reflectionTarget.texture).then(root=>{
     if(item.distance>180){dispose(root);return;}
     item.detail=root;root.visible=false;group.add(root);
    }).catch(error=>{item.retryAfter=performance.now()+30000;console.warn('Retaining lower-detail model',item.entry.name,error);})
    .finally(()=>{item.pending=false;});
   }
   if(unload&&item.detail){dispose(item.detail);item.detail=null;}
   item.level=level==='lod0'&&item.detail?'lod0':'lod1';
   item.base.visible=visible&&item.level==='lod1';
   if(item.detail)item.detail.visible=visible&&item.level==='lod0';
  }
 }
 return {root:group,ids:new Set(items.map(i=>i.entry.id)),update,stats:()=>({assets:items.map(i=>({name:i.entry.name,level:i.level,visible:i.base.visible||!!i.detail?.visible,pending:i.pending})),failed:failures})};
}
