import * as THREE from 'three';
import {findCampusRoute} from './city-route.mjs';
import {createWalker} from './rigged-walker.mjs';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {createCityMaterials,facadeStyle,facadeGeometry,roofDesign,pitchedRoof,landmarkPanel,worldUV,hashString,randomFrom,createBicycle} from './city-detail.mjs';
import {makeCollisionWorld,barrierDimensions} from '../../collision.mjs';
import {TILE,bounds,key,centre,insideBounds,estimatedUrbanHeight,legacyCovered,distanceToSegment,inPolygon,featuresWithin,roadWidth,speedFor,railPath} from './city-logic.mjs';

export async function createCityWorld(scene,core,groundHeight,detailMaterials=null,{mobile=false,unified=true,heroIds=new Set(),authoring=false,architectural=false}={}){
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
 let architecturalSurfaces=new Map();
 const tiles=new Map(),pending=new Map(),failed=new Map(), loaded=new Set();
 const mats=Object.fromEntries(Object.entries({street:0x626568,walk:0xadaba3,brick:0x9c7969,stone:0xb8b3a5,cream:0xc9beaa,roof:0x57595b,green:0x6e8c60,water:0x597c89,rail:0x6b6660,wall:0x9e998c,bridge:0x63666a}).map(([k,color])=>[k,new THREE.MeshStandardMaterial({color,roughness:.92})]));
 Object.assign(mats,detailMaterials||createCityMaterials());
 if(mobile||unified&&!architectural)for(const [k,m] of Object.entries(mats))mats[k]=new THREE.MeshLambertMaterial({color:m.color,map:m.map,side:m.side,vertexColors:m.vertexColors});
 if(unified)mats.shade=new THREE.MeshBasicMaterial({color:0x31464b,transparent:true,opacity:.18,depthWrite:false,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1});
 const root=new THREE.Group();root.name='Progressively loaded Dublin context';scene.add(root);
 // The existing 2.2 km terrain contains a locally lowered Broadstone area.
 // Never place a flat plane over it: add only the outer east and south strips.
 const groundMaterial=mats.paving;
 for(const [x0,n0,x1,n1] of [[1100,-2048,2304,1024],[-768,-2048,1100,-1100]]){
  const g=new THREE.PlaneGeometry(x1-x0,n1-n0);const ground=new THREE.Mesh(g,groundMaterial);
  ground.rotation.x=-Math.PI/2;ground.position.set((x0+x1)/2,-.04,-(n0+n1)/2);g.attributes.uv.array.forEach((v,i,a)=>a[i]=v*(i%2?n1-n0:x1-x0)*.20);root.add(ground);
 }
 const sample=(p)=>groundHeight(...p);
 const geomLine=(a,b,w,thick,offset=0)=>{
  const dx=b[0]-a[0],dn=b[1]-a[1],ay=sample(a),by=sample(b),d=new THREE.Vector3(dx,by-ay,-dn);
  if(d.length()<.05)return null;
  if((mobile||unified)&&thick<=.20&&offset<.3){
   const l=Math.hypot(dx,dn)||1,ox=-dn/l*w/2,on=dx/l*w/2,ya=ay+thick+offset,yb=by+thick+offset;
   const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute([a[0]+ox,ya,-a[1]-on,b[0]-ox,yb,-b[1]+on,b[0]+ox,yb,-b[1]-on,a[0]+ox,ya,-a[1]-on,a[0]-ox,ya,-a[1]+on,b[0]-ox,yb,-b[1]+on],3));g.setAttribute('uv',new THREE.Float32BufferAttribute([0,0,1,0,1,1,0,0,1,1,0,1],2));g.computeVertexNormals();return g;
  }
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
  const group=new THREE.Group();group.name='City chunk '+k; const batches=new Map(),obstacles=[],waters=[],bridges=[];const art={roofs:0,shops:0,trees:0,landmarks:0};
  let buildingBatch=null;const individualBuildings=[];
  const add=(m,g)=>{if(!g)return;if(!mats[m]){g.dispose();return;}if((authoring||architectural&&!mobile)&&m==='shade'){g.dispose();return;}const target=buildingBatch?.batches||batches;if(!target.has(m))target.set(m,[]);target.get(m).push(g.index?g.toNonIndexed():g);if(g.index)g.dispose();};
  function individualMesh(item){
   const parts=[],materialList=[];
   for(const [name,geoms] of item.batches){
    for(const g of geoms){for(const key of Object.keys(g.attributes))if(!['position','normal','uv'].includes(key))g.deleteAttribute(key);if(!g.attributes.normal)g.computeVertexNormals();if(!g.attributes.uv)g.setAttribute('uv',new THREE.BufferAttribute(new Float32Array(g.attributes.position.count*2),2));}
    const merged=mergeGeometries(geoms);geoms.forEach(g=>g.dispose());if(merged){parts.push(merged);materialList.push(mats[name]);}
   }
   if(!parts.length)return;
   const merged=mergeGeometries(parts,true);parts.forEach(g=>g.dispose());if(!merged)throw Error('Unable to build individual mapped asset '+item.id);
   merged.translate(-item.x,-item.y,item.n);
   const mesh=new THREE.Mesh(merged,materialList);mesh.position.set(item.x,item.y,-item.n);
   mesh.name=(item.name||'Mapped building')+' | '+item.id.replace('way/','');mesh.userData={osmId:item.id,role:'mapped-context',heightSource:item.heightSource};
   mesh.visible=false;group.add(mesh);
  }
  const roadDisc=(p,w,offset)=>{const g=new THREE.CircleGeometry(w/2,mobile?8:12);g.rotateX(-Math.PI/2);g.translate(p[0],sample(p)+offset,-p[1]);return worldUV(g);};
  const buildingPolygons=features.filter(f=>f.kind==='building').map(f=>f.coords);
  const roadLines=features.filter(f=>f.kind==='road');
  const clearDecoration=(x,n)=>!buildingPolygons.some(p=>inPolygon([x,n],p))&&!roadLines.some(f=>f.coords.slice(1).some((b,i)=>distanceToSegment([x,n],f.coords[i],b)<roadWidth(f.tags)/2+.35));
  const boxAt=(w,h,d,x,y,n)=>new THREE.BoxGeometry(w,h,d).translate(x,y,-n);
  const cylinderAt=(rt,rb,h,x,y,n)=>new THREE.CylinderGeometry(rt,rb,h,7).translate(x,y,-n);
  // Geometry for a lightweight projected sun shadow, tied to the same footprint.
  const projectedShade=(p,h)=>{
   const shape=new THREE.Shape(p.map(v=>new THREE.Vector2(v[0],v[1]))),g=new THREE.ShapeGeometry(shape);
   g.rotateX(-Math.PI/2);
   const v=g.attributes.position;const dx=h*.48,dn=h*.39;
   for(let i=0;i<v.count;i++){const x=v.getX(i)+dx,n=-v.getZ(i)+dn;v.setXYZ(i,x,sample([x,n])+.14,-n);}
   g.computeVertexNormals();return g;
  };
  const band=(a,b,y,depth=.12,h=.14)=>{
   const dx=b[0]-a[0],dn=b[1]-a[1],l=Math.hypot(dx,dn);if(l<.25)return null;
   const g=new THREE.BoxGeometry(l+.03,h,depth);
   g.rotateY(Math.atan2(dn,dx));g.translate((a[0]+b[0])/2,y,-(a[1]+b[1])/2);return g;
  };
  const offset=(a,b,d)=>{const dx=b[0]-a[0],dn=b[1]-a[1],l=Math.hypot(dx,dn)||1;return [[a[0]-dn/l*d,a[1]+dx/l*d],[b[0]-dn/l*d,b[1]+dx/l*d]];};
  for(const f of features){
   buildingBatch=null;const t=f.tags||{},p=f.coords;
   if(p.length<2)continue;
   const source=f.sourceId||f.id;
   const old=legacyCovered(f,ids);
   if(heroIds.has(source)){
    if(f.kind==='building'||f.kind==='barrier')obstacles.push(f);
    if(f.kind==='building'&&unified)add('shade',projectedShade(p,source==='way/810540713'?24.5:estimatedUrbanHeight(f)));
    continue;
   }
   // Preserve the photographed campus and special Smithfield objects.
   if(!unified&&!mobile&&(old||ids.has(source)&&/cobblestone|smithfield/i.test(ids.get(source).name||'')&&f.kind==='building'))continue;
   if(f.kind==='building'){
    if(authoring){const [x,n]=centre(p);buildingBatch={id:source,name:f.name||t.name,x,n,y:sample([x,n]),heightSource:t.height||t['building:levels']?'OSM height or storeys':'estimated height',batches:new Map()};individualBuildings.push(buildingBatch);}
    const style=(f.sourceId||f.id)==='way/310375422'?'stone':facadeStyle(f),h=estimatedUrbanHeight(f),base=sample(centre(p))+.02,roof=roofDesign(f,h,style),shop=['retail','commercial'].includes(t.building)&&style!=='blank';
    const fgeo=facadeGeometry(p,base,roof?.eaves||h,style,{shop});
    add(style==='blank'?'blank':'facade-'+style,fgeo.wall);
    add((shop?'shop-':'entry-')+style,fgeo.entry);
    if(shop)art.shops++;
    if(roof){art.roofs++;const g=pitchedRoof(roof,base,style);add('slate',g.roof);add('gable',g.gable);}
    else add('slate',worldUV(poly(p,0,h+.035),.33));
    const landmark=landmarkPanel(f,base);if(landmark){art.landmarks++;const m='sign-'+landmark.label;if(!mats[m])mats[m]=landmark.material;else{landmark.material.map.dispose();landmark.material.dispose();}add(m,landmark.geometry);}
    if(unified){
     add('shade',projectedShade(p,h));
     if(style!=='blank'&&style!=='modern'&&h>4.5){
      const eaves=base+(roof?.eaves||h);
      for(let j=1;j<p.length;j++){
       add('cornice',band(p[j-1],p[j],eaves-.10,.22,.18));
       if(h>7)add('cornice',band(p[j-1],p[j],base+3.18,.13,.10));
      }
     }
    }
    obstacles.push(f);
   }else if(f.kind==='land'){
    add('grass',worldUV(poly(p,0,.026),.27));
    if(['park','garden'].includes(t.leisure)||t.natural==='wood'||t.landuse==='forest'){
     const rnd=randomFrom(hashString(source)),xs=p.map(q=>q[0]),ns=p.map(q=>q[1]),minX=Math.min(...xs),maxX=Math.max(...xs),minN=Math.min(...ns),maxN=Math.max(...ns);
     const count=Math.min(mobile?6:14,Math.floor((maxX-minX)*(maxN-minN)/(mobile?500:310))),placed=[];
     for(let i=0;i<count*3&&placed.length<count;i++){
      const x=minX+rnd()*(maxX-minX),n=minN+rnd()*(maxN-minN);
      if(!inPolygon([x,n],p)||!clearDecoration(x,n)||placed.some(q=>Math.hypot(x-q[0],n-q[1])<7))continue;
      placed.push([x,n]);art.trees++;const y=sample([x,n]),h=3.4+rnd()*3.5,r=1.45+rnd()*1.1;
      add('trunk',cylinderAt(.10,.18,h*.70,x,y+h*.35,n));
      for(let j=0;j<(mobile?2:3);j++){const g=new THREE.IcosahedronGeometry(r*(j===0?1:.76),mobile?0:1);g.scale(1,1.15,1);g.translate(x+(j-1)*r*.48,y+h-j*.6,-n+(j%2)*r*.4);add(j%2?'leaf2':'leaf',g);}
     }
    }
   }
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
    if(f.kind==='road'&&t.area==='yes'){add(walking?'paving':'asphalt',worldUV(poly(p,0,.08)));continue;}
    for(let i=1;i<p.length;i++){
     if(f.kind==='barrier'){const d=barrierDimensions(t);add('wall',geomLine(p[i-1],p[i],d.width,d.height));}
     else if(f.kind==='tram'){
      const a=p[i-1],b=p[i];
      for(const d of [-.7175,.7175]){const q=offset(a,b,d);add('steel',geomLine(...q,.067,.035,.092));}
     }else{
      const a=p[i-1],b=p[i],w=roadWidth(t),len=Math.hypot(b[0]-a[0],b[1]-a[1]),major=['primary','secondary','trunk','tertiary'].includes(t.highway),urban=major||['residential','unclassified'].includes(t.highway);
      const lift=bridge?.08:0;
      if(walking){
       add(t.highway==='cycleway'?'cycle':'paving',worldUV(geomLine(a,b,w,.078,lift+.018)));
      }else{
       if(urban&&!bridge){
        add('paving',worldUV(geomLine(a,b,w+2.55,.058,.001)));
        add('paving',roadDisc(a,w+2.55,.056));
        for(const side of [-1,1]){const q=offset(a,b,side*(w/2+.11));add('curb',geomLine(...q,.19,.075,.002));}
       }
       add('asphalt',worldUV(geomLine(a,b,w,.074,lift+.010)));
       if(urban&&!bridge)add('asphalt',roadDisc(a,w,.080));
       if(major&&t.oneway!=='yes'&&t.oneway!=='-1'&&len>13){
        for(let d=5;d<len-4;d+=8){const v=k=>[a[0]+(b[0]-a[0])*k/len,a[1]+(b[1]-a[1])*k/len];add('mark',geomLine(v(d),v(Math.min(d+2.6,len-3)),.105,.007,lift+.085));}
       }
       if(urban&&!bridge&&len>(mobile?19:15)&&hashString(source+i)%3!==0){
        const side=hashString(source+i)%2?1:-1,q=offset(a,b,side*(w/2+1.15)),tx=(q[0][0]+q[1][0])/2,tn=(q[0][1]+q[1][1])/2;
        if(clearDecoration(tx,tn)){const ty=sample([tx,tn]);art.trees++;add('trunk',cylinderAt(.10,.16,3.8,tx,ty+1.9,tn));const crown=new THREE.IcosahedronGeometry(1.48,mobile?0:1);crown.scale(1,1.30,1);crown.translate(tx,ty+3.95,-tn);add('leaf',crown);const c2=new THREE.IcosahedronGeometry(.98,0);c2.translate(tx+.62,ty+3.70,-tn+.2);add('leaf2',c2);}
       }
       if(major&&!bridge&&len>(mobile?44:27)){
        const q=offset(a,b,w/2+.9),x=(q[0][0]+q[1][0])/2,n=(q[0][1]+q[1][1])/2,y=sample([x,n]);
        if(clearDecoration(x,n)){
         add('lamp',cylinderAt(.052,.085,5.5,x,y+2.75,n));
         const nx=x-(x-(a[0]+b[0])/2)*.20,nn=n-(n-(a[1]+b[1])/2)*.20;
         const arm=geomLine([x,n],[nx,nn],.095,.095,5.38);add('lamp',arm);
         add('lampglass',boxAt(.32,.095,.21,nx,y+5.40,nn));
         if(hashString(f.id)%5===0){
          const side=offset(a,b,w/2+1.6),tx=(side[0][0]*.72+side[1][0]*.28),tn=(side[0][1]*.72+side[1][1]*.28);
          if(clearDecoration(tx,tn)){
           const ty=sample([tx,tn]);add('trunk',cylinderAt(.10,.16,3.8,tx,ty+1.9,tn));
           const crown=new THREE.IcosahedronGeometry(1.7,mobile?0:1);crown.scale(1,1.3,1);crown.translate(tx,ty+4.0,-tn);add('leaf',crown);
          }
         }
        }
       }
     }
    }
   }
  }
  }
  for(const item of individualBuildings)individualMesh(item);
  for(const [name,geoms] of batches){if(!geoms.length)continue;
   const merged=mergeGeometries(geoms);geoms.forEach(g=>g.dispose());if(!merged)continue;
   const mesh=new THREE.Mesh(merged,mats[name]);mesh.name=name;if(name==='shade')mesh.renderOrder=2;mesh.receiveShadow=!mobile&&(!unified||architectural);mesh.castShadow=(!unified||architectural)&&!mobile&&(name.startsWith('facade-')||name.startsWith('entry-')||['blank','slate','trunk','leaf','leaf2','lamp'].includes(name));if(architecturalSurfaces.get(k)?.includes(name))mesh.visible=false;group.add(mesh);
  }
  group.updateMatrixWorld(true);root.add(group);
  const collider=makeCollisionWorld(obstacles,{worldRadius:Infinity,worldExtent:Infinity,cellSize:18});
  tiles.set(k,{group,collider,features,waters,bridges,art});loaded.add(k);
 }
 function getOwners(k){return manifest?(manifest.owners[k]||[]):fallback.has(k)?[k]:[];}
 const queue=[];let inFlight=0;
 function pump(){
  while(inFlight<(mobile?2:24)&&queue.length){
   const {k,done}=queue.shift();inFlight++;
   fetch(new URL(k+'.json',url)).then(r=>{if(!r.ok)throw Error(r.status);return r.json();}).then(f=>mobile?new Promise(resolve=>requestAnimationFrame(()=>{try{build(k,f);resolve();}catch(e){console.warn('City chunk build failed',e);failed.set(k,Date.now());resolve();}})):build(k,f)).catch(e=>{failed.set(k,Date.now());console.warn('City chunk unavailable',k,e);}).finally(()=>{pending.delete(k);inFlight--;done();pump();});
  }
 }
 function load(k){
  if(tiles.has(k)||pending.has(k)||Date.now()-(failed.get(k)||0)<15000)return;
  if(!manifest){build(k,fallback.get(k)||[]);return;}
  let done;const task=new Promise(resolve=>done=resolve);pending.set(k,task);queue.push({k,done});
 }
 let lastUpdate=0,lastKey='';
 function update(x,n){
  const current=key(x,n),now=performance.now();if(current===lastKey&&now-lastUpdate<220)return;lastKey=current;lastUpdate=now;
  const wanted=new Set(featuresWithin(x,n,mobile?215:unified?320:430).flatMap(getOwners));
  const distance=k=>{const [a,b]=k.split('_').map(Number);return Math.hypot((a+.5)*TILE-x,(b+.5)*TILE-n);};
  for(const k of [...wanted].sort((a,b)=>distance(a)-distance(b)))load(k);
  queue.sort((a,b)=>distance(a.k)-distance(b.k));pump();
  const keep=new Set(featuresWithin(x,n,mobile?420:unified?520:720).flatMap(getOwners));
  for(const [k,t] of tiles)if(!keep.has(k)){t.group.removeFromParent();t.group.traverse(o=>o.geometry?.dispose());tiles.delete(k);loaded.delete(k);}
 }
 function blocked(x,n){
  if(!insideBounds(x,n,manifest?.bounds||bounds)||(!manifest&&Math.hypot(x,n)>970))return true;
  if((unified||mobile||Math.hypot(x,n)>510)&&getOwners(key(x,n)).some(k=>!loaded.has(k)))return true;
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
 const destinations=[{name:'Rathdown House',position:[0,0]},{name:'East Quad',position:[118,-62],available:true}];
 const all=[...(manifest?.landmarks||[]),...core.features.filter(f=>['way/294345896','way/32866856','way/491225681'].includes(f.id)).map(f=>({name:f.name,id:f.id,position:centre(f.coords)}))];
 for(const [name,rx,fallbackPosition] of [['Linenhall',/linenhall/i,null],['Bolton Street',/bolton street/i,toLocal(53.35122,-6.26864)],['Aungier Street',/aungier street/i,toLocal(53.33885,-6.2673)]]){
  const l=all.find(f=>rx.test(f.name)); if(l||fallbackPosition)destinations.push({name,position:l?.position||fallbackPosition,available:!!manifest||Math.hypot(...(l?.position||fallbackPosition))<950});
 }
 if(architectural)destinations.push({name:'Broadstone / Luas',position:manifest?.stops.find(s=>/broadstone/i.test(s.name))?.position||[294,-55],available:true},{name:'Central Quad',position:[-195,113],available:true},{name:'Academic Hub & Library',position:[-240,115],available:true},{name:'Greenway Hub',position:[-50,53],available:true});
 // Fetch just the corridor between campus destinations for a mapped route.
 // This does not build or retain graphical city chunks.
 const routeCache=new Map();
 async function planRoute(from,to,mode){
  const features=[...core.features,...[...tiles.values()].flatMap(t=>t.features)];
  if(manifest){
   const owners=new Set();
   const span=Math.hypot(to[0]-from[0],to[1]-from[1]),steps=Math.max(1,Math.ceil(span/150));
   for(let i=0;i<=steps;i++){const t=i/steps,x=from[0]+(to[0]-from[0])*t,n=from[1]+(to[1]-from[1])*t;for(const k of featuresWithin(x,n,230))for(const owner of getOwners(k))owners.add(owner);}
   // Bounded background requests; use currently loaded city data immediately.
   const missing=[...owners].filter(k=>!tiles.has(k));let i=0;
   await Promise.all(Array.from({length:Math.min(4,missing.length)},async()=>{while(i<missing.length){const k=missing[i++];try{
    if(!routeCache.has(k)){routeCache.set(k,fetch(new URL(k+'.json',url),{signal:AbortSignal.timeout(12000)}).then(r=>{if(!r.ok)throw Error(r.status);return r.json();}).then(f=>f.filter(f=>f.kind==='road')).catch(()=>{routeCache.delete(k);return [];}));if(routeCache.size>100)routeCache.delete(routeCache.keys().next().value);}
    features.push(...await routeCache.get(k));
   }catch{}}}));
  }
  return findCampusRoute(features,from,to,mode);
 }
 const {bike,animate:animateBike}=createBicycle(architectural);scene.add(bike);
 const {walker,animate:animateWalker}=createWalker(architectural);scene.add(walker);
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
 function setArchitecturalSurfaceTiles(next){architecturalSurfaces=next;for(const [k,t] of tiles)for(const m of t.group.children)if(m.isMesh&&['asphalt','curb','cycle','grass','lamp','lampglass','leaf','leaf2','mark','paving','steel','trunk','wall'].includes(m.name))m.visible=!next.get(k)?.includes(m.name);}
 return {setArchitecturalSurfaceTiles,manifest,tram,stops,railJourney,readyFor,destinations,planRoute:architectural?planRoute:null,update,blocked,bike,tiles,pending,failed,loaded,walker,animateWalker,features:()=>[...tiles.values()].flatMap(t=>t.features),stats:()=>({source:manifest?'Expanded OSM snapshot':'Existing 1 km snapshot only',profile:mobile?'mobile':'desktop',artDirection:unified?'stylised':'legacy',visuals:[...tiles.values()].reduce((a,t)=>({roofs:a.roofs+t.art.roofs,shops:a.shops+t.art.shops,trees:a.trees+t.art.trees,landmarks:a.landmarks+t.art.landmarks}),{roofs:0,shops:0,trees:0,landmarks:0}),chunks:tiles.size,pending:pending.size,failed:failed.size}),speedFor,animateBike};
}
