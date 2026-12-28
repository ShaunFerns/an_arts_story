import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {decodeCampusGlb,distanceToBounds,chooseCampusLevel,validCampusManifest} from './blender-campus-logic.mjs';
const manifestUrl = new URL('../blender-campus/manifest.json',import.meta.url);
const sharedTextures=new Map(),textureKeys=new WeakMap();
function shareTextures(gltf,root){
 // Externalised versioned texture files are reused across assets and LODs.
 // Ref-count GPU resources so streaming a tile out does not invalidate peers.
 const j=gltf.parser.json,retained=new Set(),obsolete=new Set();
 root.traverse(o=>{if(!o.isMesh)return;
 for(const m of Array.isArray(o.material)?o.material:[o.material]){
  const i=gltf.parser.associations.get(m)?.materials,def=j.materials?.[i];if(!def)continue;
  for(const [prop,info] of [['map',def.pbrMetallicRoughness?.baseColorTexture],['normalMap',def.normalTexture],['roughnessMap',def.pbrMetallicRoughness?.metallicRoughnessTexture],['metalnessMap',def.pbrMetallicRoughness?.metallicRoughnessTexture],['emissiveMap',def.emissiveTexture]]){
   const t=m[prop],uri=j.images?.[j.textures?.[info?.index]?.source]?.uri;if(!t||!uri)continue;
   const key=[uri,t.channel,t.colorSpace,t.wrapS,t.wrapT,t.offset.x,t.offset.y,t.repeat.x,t.repeat.y,t.rotation,t.anisotropy].join('|');
   let entry=sharedTextures.get(key);if(!entry){entry={texture:t,refs:0};sharedTextures.set(key,entry);textureKeys.set(t,key);}
   else if(entry.texture!==t){obsolete.add(t);m[prop]=entry.texture;}
   if(!retained.has(key)){retained.add(key);entry.refs++;}
  }
 }
 });root.userData.textureKeys=[...retained];
 const current=new Set();root.traverse(o=>{for(const m of Array.isArray(o.material)?o.material:[o.material])if(m)for(const v of Object.values(m))if(v?.isTexture)current.add(v);});for(const t of obsolete)if(!current.has(t))t.dispose();
}
function dispose(root){
 const geometries=new Set(),materials=new Set(),textures=new Set();
 root.traverse(o=>{if(o.geometry)geometries.add(o.geometry);for(const m of (Array.isArray(o.material)?o.material:[o.material]))if(m){materials.add(m);for(const [key,value] of Object.entries(m))if(value?.isTexture&&key!=='envMap')textures.add(value);}});
 root.removeFromParent();geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());textures.forEach(t=>{if(!textureKeys.has(t))t.dispose();});
 for(const k of root.userData.textureKeys||[]){const e=sharedTextures.get(k);if(e&&--e.refs<=0){e.texture.dispose();sharedTextures.delete(k);}}
}
function reflection(renderer,scene){
 const canvas=document.createElement('canvas');canvas.width=768;canvas.height=384;
 const c=canvas.getContext('2d'),g=c.createLinearGradient(0,0,0,384);
 g.addColorStop(0,'#83afd0');g.addColorStop(.33,'#b4d2e7');g.addColorStop(.49,'#d7e3e7');g.addColorStop(.51,'#9b9f91');g.addColorStop(1,'#646b5b');c.fillStyle=g;c.fillRect(0,0,768,384);
 // Soft Irish maritime sky: deterministic layered, feathered cloud banks.
 // The same authored texture is used for the backdrop and glazing reflections.
 let seed=84651;const rnd=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
 for(let i=0;i<15;i++){
  const x=rnd()*768,y=28+rnd()*138,rx=34+rnd()*85,ry=9+rnd()*18;
  for(let j=0;j<10;j++){const px=x+(rnd()-.5)*rx*1.6,py=y+(rnd()-.5)*ry,rr=rx*(.19+rnd()*.32);c.save();c.translate(px,py);c.scale(1,.43);for(const off of [-768,0,768]){const a=c.createRadialGradient(off,0,rr*.15,off,0,rr);a.addColorStop(0,'rgba(249,250,247,.16)');a.addColorStop(.6,'rgba(248,250,248,.09)');a.addColorStop(1,'rgba(255,255,255,0)');c.fillStyle=a;c.fillRect(off-rr,-rr,rr*2,rr*2);}c.restore();}
 }
 const glow=c.createRadialGradient(530,115,2,530,115,140);glow.addColorStop(0,'rgba(255,250,235,.87)');glow.addColorStop(.35,'rgba(255,252,238,.32)');glow.addColorStop(1,'rgba(255,255,255,0)');c.fillStyle=glow;c.fillRect(0,0,768,384);
 const sky=new THREE.CanvasTexture(canvas);sky.colorSpace=THREE.SRGBColorSpace;sky.mapping=THREE.EquirectangularReflectionMapping;
 scene.background=sky;scene.backgroundIntensity=.96;
 const gen=new THREE.PMREMGenerator(renderer),target=gen.fromEquirectangular(sky);gen.dispose();return target;
}
async function loadAsset(loader,entry,level,env,mobile){
 const spec=entry.levels[level],url=new URL(spec.gzipFile,manifestUrl);
 // Revision cache keys prevent a partially cached older campus release.
 url.searchParams.set('v',spec.sha256.slice(0,12));
 const r=await fetch(url,{signal:AbortSignal.timeout(45000)});if(!r.ok)throw Error('Asset fetch '+r.status);
 const bytes=await decodeCampusGlb(await r.arrayBuffer(),spec.bytes);
 const gltf=await loader.parseAsync(bytes,new URL('.',url).href),root=gltf.scene;
 root.name='Blender | '+entry.name+' | '+level;
 root.updateMatrixWorld(true);
 const b=new THREE.Box3().setFromObject(root),[[x0,n0,h0],[x1,n1,h1]]=entry.boundsBlender;
 const expect=[x0,h0,-n1,x1,h1,-n0],actual=[...b.min.toArray(),...b.max.toArray()];
 if(actual.some((v,i)=>!Number.isFinite(v)||Math.abs(v-expect[i])>1.5)){dispose(root);throw Error('Asset coordinate mismatch '+entry.name);}
 root.traverse(o=>{if(!o.isMesh)return;o.castShadow=!mobile&&entry.kind!=='terrain';o.receiveShadow=!mobile;
  for(const m of Array.isArray(o.material)?o.material:[o.material])if(m?.isMeshStandardMaterial){
   m.envMap=env;m.envMapIntensity=.57;
   for(const t of [m.map,m.normalMap])if(t){t.anisotropy=mobile?2:8;t.needsUpdate=true;}
   // The recovered foliage material carries the real instance colours in
   // COLOR_1: COLOR_0 is white padding from mesh joining. Restore the authored
   // colours rather than rendering white leaves.
   if(m.name==='Surface ffffff.001'){
    const authored=o.geometry.getAttribute('color_1');
    if(authored){o.geometry.setAttribute('color',authored);m.vertexColors=true;}else{m.vertexColors=false;m.color.setHex(0x526d35);}
    m.roughness=.95;
   }
   if(m.name.includes('natural leaf spray')){m.alphaTest=.39;m.transparent=false;m.depthWrite=true;m.side=THREE.DoubleSide;m.roughness=.92;m.envMapIntensity=.18;m.emissive.setHex(0x263e16);m.emissiveIntensity=.2;}
   if(entry.kind==='terrain'||entry.kind==='tile'&&/Surface (52666e|8eaa76|ffffff 68da30|e4deca)/.test(m.name))o.castShadow=false;
   const glass=m.metalness>.25&&m.roughness<.42;
   if(glass){m.envMapIntensity=1.1;m.roughness=Math.max(.20,m.roughness);}
   if(/Surface ffffff 059345|Surface 9c8968|Surface b3a28a|Surface c29a64/.test(m.name))m.envMapIntensity=.82;
   if(entry.kind==='public'||entry.kind==='tile'){m.polygonOffset=true;m.polygonOffsetFactor=entry.kind==='public'?-2:-1;m.polygonOffsetUnits=entry.kind==='public'?-2:-1;}
   // Low-cost terrain on small screens; keep PBR glazing, materials and
   // buildings, but no normal-map tangent processing on distant surfaces.
   if(mobile&&entry.kind==='terrain')m.normalMap=null;
   m.needsUpdate=true;
  }
 });
 shareTextures(gltf,root);return root;
}
async function pool(items,n,task){
 let next=0;await Promise.all(Array.from({length:Math.min(n,items.length)},async()=>{while(next<items.length)await task(items[next++]);}));
}
// The Blender terrain is clipped to the original 10m grid at ±510m.
// Remove only corresponding original triangles *after* verified GLB load.
function maskTerrain(scene,bounds){
 const [[x0,n0],[x1,n1]]=bounds;
 for(const mesh of scene.children.filter(o=>o.isMesh&&o.name.startsWith('Base terrain'))){
  const g=mesh.geometry,p=g.attributes.position,index=g.index.array,groups=g.groups.length?g.groups:[{start:0,count:index.length,materialIndex:0}],next=[],ranges=[];
  for(const group of groups){const start=next.length;
   for(let i=group.start;i<group.start+group.count;i+=3){let x=0,n=0;for(let j=0;j<3;j++){x+=p.getX(index[i+j])/3;n-=p.getZ(index[i+j])/3;}
    if(x>=x0&&x<=x1&&n>=n0&&n<=n1)continue;next.push(index[i],index[i+1],index[i+2]);}
   if(next.length>start)ranges.push({start,count:next.length-start,materialIndex:group.materialIndex});
  }
  g.setIndex(next);g.clearGroups();for(const r of ranges)g.addGroup(r.start,r.count,r.materialIndex);
 }
}
export async function createBlenderCampusPreview(scene,renderer,{mobile=false,x=0,n=0}={}){
 const response=await fetch(new URL('?v=4.0',manifestUrl),{signal:AbortSignal.timeout(15000),cache:'no-cache'});
 if(!response.ok)throw Error('Campus manifest unavailable');
 const manifest=await response.json();if(!validCampusManifest(manifest))throw Error('Unexpected Blender manifest');
 const group=new THREE.Group();group.name='Blender campus production environment';
 const reflectionTarget=reflection(renderer,scene),loader=new GLTFLoader(),items=[],environment=[],failures=[];
 const newRoot=async (entry,level)=>loadAsset(loader,entry,level,reflectionTarget.texture,mobile);
 const sorted=[...manifest.assets].sort((a,b)=>distanceToBounds(x,n,a.boundsBlender)-distanceToBounds(x,n,b.boundsBlender));
 // Baselines must be available before removing corresponding legacy objects.
 // Limit requests and parse/decode memory on phones.
 await pool(sorted,mobile?2:4,async entry=>{
  try{const base=await newRoot(entry,'lod1');base.visible=false;group.add(base);items.push({entry,base,detail:null,pending:false,retryAfter:0,level:'lod1',distance:Infinity});}
  catch(error){console.warn('Retaining mapped model:',entry.name,error);failures.push(entry.name);}
 });
 if(!items.length){reflectionTarget.dispose();return null;}
 scene.add(group);
 const envEntries=manifest.environment||[];
 // Terrain + public realm are essential to a coherent campus. Tiles are
 // streamed independently, only hiding the exact original material batches
 // for the original owner when the replacement is visible.
 await pool(envEntries.filter(e=>e.kind!=='tile'),mobile?2:3,async entry=>{
  try{const root=await newRoot(entry,'lod1');root.visible=true;group.add(root);environment.push({entry,root});
   if(entry.kind==='terrain')maskTerrain(scene,entry.boundsBlender);
  }catch(error){failures.push(entry.name);console.warn('Retaining existing terrain/public realm',entry.name,error);}
 });
 const tileItems=envEntries.filter(e=>e.kind==='tile').map(entry=>({entry,root:null,pending:false,retryAfter:0}));
 let inFlight=0,detailFlight=0,activeTiles=new Map(),city=null;
 function syncTiles(){if(city)city.setArchitecturalSurfaceTiles(activeTiles);}
 function update(x,n){
  const old=activeTiles;activeTiles=new Map();
  for(const tile of tileItems){
   const d=distanceToBounds(x,n,tile.entry.boundsBlender);tile.distance=d;
   if(tile.root){
    tile.root.visible=d<(mobile?255:340);
    if(tile.root.visible)activeTiles.set(tile.entry.tile,tile.entry.replace);
    if(d>(mobile?430:530)){dispose(tile.root);tile.root=null;}
   }
  }
  if(old.size!==activeTiles.size||[...activeTiles.keys()].some(k=>!old.has(k)))syncTiles();
  const wanted=tileItems.filter(t=>!t.root&&!t.pending&&performance.now()>t.retryAfter&&t.distance<(mobile?255:340)).sort((a,b)=>a.distance-b.distance);
  for(const tile of wanted){
   if(inFlight>=(mobile?2:3))break;
   inFlight++;tile.pending=true;
   newRoot(tile.entry,'lod1').then(root=>{tile.root=root;root.visible=false;group.add(root);renderer.shadowMap.needsUpdate=true;}).catch(error=>{tile.retryAfter=performance.now()+30000;console.warn('Mapped surface retained',tile.entry.name,error);}).finally(()=>{tile.pending=false;inFlight--;});
  }
  const near=items.sort((a,b)=>distanceToBounds(x,n,a.entry.boundsBlender)-distanceToBounds(x,n,b.entry.boundsBlender));
  for(const item of near){
   const d=item.distance=distanceToBounds(x,n,item.entry.boundsBlender),choice=chooseCampusLevel(d,item.level,mobile);
   if(choice.level==='lod0'&&!item.detail&&!item.pending&&detailFlight<(mobile?1:2)&&performance.now()>item.retryAfter){
    item.pending=true;detailFlight++;
    newRoot(item.entry,'lod0').then(root=>{if(item.distance>180){dispose(root);return;}item.detail=root;root.visible=false;group.add(root);renderer.shadowMap.needsUpdate=true;})
    .catch(error=>{item.retryAfter=performance.now()+30000;console.warn('Retaining lower-detail model',item.entry.name,error);})
    .finally(()=>{item.pending=false;detailFlight--;});
   }
   if(choice.unload&&item.detail){dispose(item.detail);item.detail=null;}
   item.level=choice.level==='lod0'&&item.detail?'lod0':'lod1';
   item.base.visible=choice.visible&&item.level==='lod1';
   if(item.detail)item.detail.visible=choice.visible&&item.level==='lod0';
  }
  for(const item of environment)if(item.entry.kind==='public')item.root.visible=distanceToBounds(x,n,item.entry.boundsBlender)<(mobile?230:350);
 }
 return {root:group,ids:new Set(items.map(i=>i.entry.id)),environmentNames:new Set(environment.map(i=>i.entry.name)),attachCity(c){city=c;syncTiles();},update,
 stats:()=>({assets:items.map(i=>({id:i.entry.id,name:i.entry.name,level:i.level,visible:i.base.visible||!!i.detail?.visible,pending:i.pending})),environment:environment.map(i=>i.entry.name),surfaceTiles:[...activeTiles.keys()],pendingSurfaces:inFlight,sharedTextures:sharedTextures.size,release:manifest.release,failed:failures})};
}
