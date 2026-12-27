import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {makeCollisionWorld,barrierDimensions} from '../../collision.mjs';
import {TILE,bounds,key,centre,insideBounds,heightFor,legacyCovered,distanceToSegment,inPolygon,featuresWithin,roadWidth,speedFor,railPath} from './city-logic.mjs';

export async function createCityWorld(scene,core,groundHeight){
 const url=new URL('../../city-data/',import.meta.url), ids=new Map(core.features.map(f=>[f.id,f]));
 let manifest=null;
 try{
  const r=await fetch(new URL('manifest.json',url));if(!r.ok)throw Error(r.status);
  const m=await r.json();if(m.anchor.id!==core.anchor.id||m.anchor.lat!==core.anchor.lat||m.anchor.lon!==core.anchor.lon||m.tileSize!==TILE)throw Error('Snapshot origin mismatch');
  manifest=m;
 }catch(e){console.warn('City snapshot unavailable; using verified campus data only',e);}
 const fallback=new Map();
 for(const f of core.features){
  const kind=f.tags?.railway==='tram'?'tram':f.kind;
  if(!['road','building','barrier','land','tram'].includes(kind)||f.coords.length<2)continue;
  if(kind==='land'&&!(['grass','forest','meadow','recreation_ground'].includes(f.tags.landuse)||['park','garden','pitch'].includes(f.tags.leisure)||['wood','grassland'].includes(f.tags.natural)))continue;
  const k=key(...centre(f.coords));if(!fallback.has(k))fallback.set(k,[]);fallback.get(k).push({...f,kind});
 }
 const tiles=new Map(),pending=new Map(),failed=new Map(), loaded=new Set();
 const mats=Object.fromEntries(Object.entries({street:0x626568,walk:0xadaba3,brick:0x9c7969,stone:0xb8b3a5,cream:0xc9beaa,roof:0x57595b,green:0x6e8c60,water:0x597c89,rail:0x6b6660,wall:0x9e998c,bridge:0x63666a}).map(([k,color])=>[k,new THREE.MeshStandardMaterial({color,roughness:.92})]));
 const root=new THREE.Group();root.name='Progressively loaded Dublin context';scene.add(root);
 // The existing 2.2 km terrain contains a locally lowered Broadstone area.
 // Never place a flat plane over it: add only the outer east and south strips.
 const groundMaterial=new THREE.MeshStandardMaterial({color:0xb4b2a7,roughness:1});
 for(const [x0,n0,x1,n1] of [[1100,-2048,2304,1024],[-768,-2048,1100,-1100]]){
  const g=new THREE.PlaneGeometry(x1-x0,n1-n0);const ground=new THREE.Mesh(g,groundMaterial);
  ground.rotation.x=-Math.PI/2;ground.position.set((x0+x1)/2,-.04,-(n0+n1)/2);root.add(ground);
 }
 const sample=(p)=>groundHeight(...p);
 const geomLine=(a,b,w,thick,offset=0)=>{
  const dx=b[0]-a[0],dn=b[1]-a[1],ay=sample(a),by=sample(b),d=new THREE.Vector3(dx,by-ay,-dn);
  if(d.length()<.05)return null;
  const g=new THREE.BoxGeometry(w,thick,d.length()+.04);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,0,1),d.normalize()));
  g.translate((a[0]+b[0])/2,(ay+by)/2+thick/2+offset,-(a[1]+b[1])/2);return g;
 };
 const poly=(p,h,y=0)=>{
  if(p.length<4||Math.hypot(p[0][0]-p.at(-1)[0],p[0][1]-p.at(-1)[1])>2)return null;
  const c=centre(p),shape=new THREE.Shape(p.map(v=>new THREE.Vector2(v[0]-c[0],v[1]-c[1])));
  const g=h?new THREE.ExtrudeGeometry(shape,{depth:h,bevelEnabled:false,steps:1,curveSegments:1}):new THREE.ShapeGeometry(shape);
  g.rotateX(-Math.PI/2);g.translate(c[0],sample(c)+y,-c[1]);return g;
 };
 function build(k,features){
  const group=new THREE.Group();group.name='City chunk '+k; const batches=new Map(),obstacles=[],waters=[],bridges=[];
  const add=(m,g)=>{if(!g)return;if(!batches.has(m))batches.set(m,[]);batches.get(m).push(g.index?g.toNonIndexed():g);if(g.index)g.dispose();};
  for(const f of features){
   const t=f.tags||{},p=f.coords;
   if(p.length<2)continue;
   const source=f.sourceId||f.id;
   const old=legacyCovered(f,ids);
   // Preserve the photographed campus and special Smithfield objects.
   if(old||ids.has(source)&&/cobblestone|smithfield/i.test(ids.get(source).name||'')&&f.kind==='building')continue;
   if(f.kind==='building'){
    const h=heightFor(t),m=['brick','stone','cream'][Math.abs([...source].reduce((s,c)=>s+c.charCodeAt(0),0))%3];
    add(m,poly(p,h,.02));add('roof',poly(p,0,h+.035));obstacles.push(f);
   }else if(f.kind==='land'){add('green',poly(p,0,.026));}
   else if(f.kind==='water'){
    const closed=p.length>3&&p[0][0]===p.at(-1)[0]&&p[0][1]===p.at(-1)[1];
    if(closed)add('water',poly(p,0,.05));
    else for(let i=1;i<p.length;i++)add('water',geomLine(p[i-1],p[i],Math.max(4,Number(t.width)||35),.03,.026));
    waters.push(f);
   }else if(f.kind==='road'||f.kind==='tram'||f.kind==='barrier'){
    const bridge=t.bridge&&t.bridge!=='no';
    const walking=['footway','path','pedestrian','steps','cycleway'].includes(t.highway);
    if(f.kind==='road'&&bridge)bridges.push(f);
    if(f.kind==='barrier')obstacles.push(f);
    if(f.kind==='road'&&t.area==='yes'){add(walking?'walk':'street',poly(p,0,.08));continue;}
    for(let i=1;i<p.length;i++){
     if(f.kind==='barrier'){const d=barrierDimensions(t);add('wall',geomLine(p[i-1],p[i],d.width,d.height));}
     else if(f.kind==='tram'){add('rail',geomLine(p[i-1],p[i],1.45,.04,.10));}
     else{
      const w=roadWidth(t); add(bridge?'bridge':walking?'walk':'street',geomLine(p[i-1],p[i],w,.075,bridge?.08:.005));
     }
    }
   }
  }
  for(const [name,geoms] of batches){if(!geoms.length)continue;
   const merged=mergeGeometries(geoms);geoms.forEach(g=>g.dispose());if(!merged)continue;
   const mesh=new THREE.Mesh(merged,mats[name]);mesh.receiveShadow=true;group.add(mesh);
  }
  group.updateMatrixWorld(true);root.add(group);
  const collider=makeCollisionWorld(obstacles,{worldRadius:Infinity,worldExtent:Infinity,cellSize:18});
  tiles.set(k,{group,collider,features,waters,bridges});loaded.add(k);
 }
 function getOwners(k){return manifest?(manifest.owners[k]||[]):fallback.has(k)?[k]:[];}
 function load(k){
  if(tiles.has(k)||pending.has(k)||Date.now()-(failed.get(k)||0)<15000)return;
  if(!manifest){build(k,fallback.get(k)||[]);return;}
  const task=fetch(new URL(k+'.json',url)).then(r=>{if(!r.ok)throw Error(r.status);return r.json();}).then(f=>build(k,f)).catch(e=>{failed.set(k,Date.now());console.warn('City chunk unavailable',k,e);}).finally(()=>pending.delete(k));pending.set(k,task);
 }
 let lastUpdate=0,lastKey='';
 function update(x,n){
  const current=key(x,n),now=performance.now();if(current===lastKey&&now-lastUpdate<220)return;lastKey=current;lastUpdate=now;
  const wanted=new Set(featuresWithin(x,n,430).flatMap(getOwners));
  for(const k of wanted)load(k);
  const keep=new Set(featuresWithin(x,n,720).flatMap(getOwners));
  for(const [k,t] of tiles)if(!keep.has(k)){t.group.removeFromParent();t.group.traverse(o=>o.geometry?.dispose());tiles.delete(k);loaded.delete(k);}
 }
 function blocked(x,n){
  if(!insideBounds(x,n,manifest?.bounds||bounds)||(!manifest&&Math.hypot(x,n)>970))return true;
  if(Math.hypot(x,n)>510&&getOwners(key(x,n)).some(k=>!loaded.has(k)))return true;
  let wet=false,bridge=false;
  for(const k of featuresWithin(x,n,48).flatMap(getOwners)){
   const t=tiles.get(k);if(!t)continue;
   if(t.collider.query(x,n))return true;
   for(const f of t.waters){const p=f.coords;const closed=p.length>3&&p[0][0]===p.at(-1)[0]&&p[0][1]===p.at(-1)[1];if(closed?inPolygon([x,n],p):p.slice(1).some((b,i)=>distanceToSegment([x,n],p[i],b)<(Number(f.tags.width)||35)/2))wet=true;}
   for(const f of t.bridges)if(f.coords.slice(1).some((b,i)=>distanceToSegment([x,n],f.coords[i],b)<roadWidth(f.tags)/2))bridge=true;
  }
  return wet&&!bridge;
 }
 const toLocal=(lat,lon)=>[(lon-core.anchor.lon)*111195*Math.cos(core.anchor.lat*Math.PI/180),(lat-core.anchor.lat)*111195];
 const destinations=[{name:'Rathdown House',position:[0,0]}];
 const all=[...(manifest?.landmarks||[]),...core.features.filter(f=>['way/294345896','way/32866856','way/491225681'].includes(f.id)).map(f=>({name:f.name,id:f.id,position:centre(f.coords)}))];
 for(const [name,rx,fallbackPosition] of [['Linenhall',/linenhall/i,null],['Bolton Street',/bolton street/i,toLocal(53.35122,-6.26864)],['Aungier Street',/aungier street/i,toLocal(53.33885,-6.2673)]]){
  const l=all.find(f=>rx.test(f.name)); if(l||fallbackPosition)destinations.push({name,position:l?.position||fallbackPosition,available:!!manifest||Math.hypot(...(l?.position||fallbackPosition))<950});
 }
 const bike=new THREE.Group();const rubber=new THREE.MeshStandardMaterial({color:0x25282b});const metal=new THREE.MeshStandardMaterial({color:0x247e85});
 for(const z of [-.65,.65]){const wheel=new THREE.Mesh(new THREE.TorusGeometry(.34,.035,8,24),rubber);wheel.rotation.y=Math.PI/2;wheel.position.set(0,.34,z);bike.add(wheel);}
 function rod(a,b,r=.028,m=metal){const d=new THREE.Vector3().subVectors(b,a),mesh=new THREE.Mesh(new THREE.CylinderGeometry(r,r,d.length(),8),m);mesh.position.copy(a).add(b).multiplyScalar(.5);mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize());bike.add(mesh);}
 const p=(x,y,z)=>new THREE.Vector3(x,y,z);
 for(const [a,b] of [[p(0,.34,.65),p(0,.8,.2)],[p(0,.8,.2),p(0,.65,-.5)],[p(0,.65,-.5),p(0,.34,-.65)],[p(0,.34,.65),p(0,.34,-.2)],[p(0,.34,-.2),p(0,.65,-.5)],[p(0,.34,-.2),p(0,.8,.2)],[p(0,.65,-.5),p(0,.94,-.48)],[p(-.27,.94,-.48),p(.27,.94,-.48)]])rod(a,b);
 bike.visible=false;scene.add(bike);
 const tram=new THREE.Group(),shell=new THREE.MeshStandardMaterial({color:0xb1b5b3,roughness:.65}),dark=new THREE.MeshStandardMaterial({color:0x263e48,roughness:.6}),purple=new THREE.MeshStandardMaterial({color:0x80648a});
 const box=(w,h,d,x,y,z,m)=>{const mesh=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);mesh.position.set(x,y,z);tram.add(mesh);};
 box(2.45,2.7,9,0,1.65,0,shell);box(2.48,.24,9,0,.7,0,purple);box(2.2,1.15,.06,0,2.0,-4.53,dark);box(2.2,1.15,.06,0,2.0,4.53,dark);
 for(const side of [-1,1])for(let i=-3;i<=3;i++)box(.06,.9,.95,side*1.24,2.0,i*1.13,dark);
 tram.visible=false;scene.add(tram);
 const stops=[];for(const rx of [/broadstone/i,/dominick/i,/st\.? stephen.s green/i]){
  const stop=manifest?.stops.find(s=>rx.test(s.name));if(stop)stops.push(stop);
 }
 function railJourney(x,n,index){
  if(!manifest||!stops[index])return null;
  let from=null,d=70;for(const stop of stops){const a=Math.hypot(x-stop.position[0],n-stop.position[1]);if(a<d){from=stop;d=a;}}
  const to=stops[index];if(!from||from===to)return null;
  const path=railPath(manifest.trams,from.position,to.position);if(!path)return null;
  return {path,to,from,i:0,offset:0};
 }
 function readyFor(x,n){return getOwners(key(x,n)).every(k=>loaded.has(k));}
 return {manifest,tram,stops,railJourney,readyFor,destinations,update,blocked,bike,tiles,pending,failed,loaded,features:()=>[...tiles.values()].flatMap(t=>t.features),stats:()=>({source:manifest?'Expanded OSM snapshot':'Existing 1 km snapshot only',chunks:tiles.size,pending:pending.size,failed:failed.size}),speedFor};
}
