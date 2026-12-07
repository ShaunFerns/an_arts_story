import * as THREE from 'three';

const membrane=new THREE.MeshStandardMaterial({color:0x686966,roughness:.96});
const slate=new THREE.MeshStandardMaterial({color:0x454a52,roughness:.91});

let rathdownSlate;
function detailedSlate(){
 if(rathdownSlate)return rathdownSlate;
 const canvas=document.createElement('canvas');
 canvas.width=canvas.height=256;
 const ctx=canvas.getContext('2d');
 ctx.fillStyle='#414750';ctx.fillRect(0,0,256,256);
 const shades=['#59616a','#515962','#646970','#555d63','#5e626a'];
 for(let row=0;row<8;row++)for(let column=-1;column<8;column++){
  const x=column*32+(row%2)*16,y=row*32;
  ctx.fillStyle=shades[(row*7+(column+1)*3)%shades.length];
  ctx.fillRect(x+.55,y+.65,31,31);
  ctx.fillStyle='#73777b';ctx.fillRect(x+1,y+30,30,.8);
 }
 const map=new THREE.CanvasTexture(canvas);map.colorSpace=THREE.SRGBColorSpace;
 map.wrapS=map.wrapT=THREE.RepeatWrapping;map.anisotropy=6;
 rathdownSlate=new THREE.MeshStandardMaterial({map,roughness:.94});
 return rathdownSlate;
}

const heritage={
 'way/281880562':{stone:'lowerStone',levels:2,eaves:9.5,roof:'hip',rise:1.65},
 'way/310375420':{stone:'chapelStone',levels:1,eaves:7.4,roof:'gable',rise:3.9},
 'way/310375422':{stone:'rathdownStone',levels:2,eaves:6.85,roof:'gable',rise:4.12,ranges:true},
 'way/516821746':{stone:'infirmaryStone',levels:2,eaves:7.8,roof:'gable',rise:4.45,ranges:true},
 'way/516821745':{stone:'infirmaryStone',levels:2,eaves:7.8,roof:'gable',rise:4.65,ranges:true},
 'way/396704720':{stone:'wardStone',levels:3,eaves:11.2,roof:'gable',rise:3.7},
 'way/307799384':{stone:'lowerStone',levels:3,eaves:11.0,roof:'hip',rise:3.0},
 'way/516824969':{stone:'clockStone',levels:3,eaves:11.3,roof:'hip',rise:3.5},
 'way/396704721':{stone:'infirmaryStone',levels:1,eaves:4.9,roof:'gable',rise:2.85},
};

export function buildingDesign(feature,palette,height) {
 const historic=heritage[feature.id];
 if(historic)return historic;
 if(palette==='central')return {stone:'centralBrick',levels:6,eaves:21.4,roof:'terrace',
  axis:[.10,1],cuts:[108,137],tiers:[21.4,24,26]};
 if(palette==='library'){
  const north=feature.id==='way/1457282385';
  return north?{stone:'harling',levels:4,eaves:12.8,roof:'terrace',
   axis:[.19,1],cuts:[147],tiers:[12.8,16.3]}:
   {stone:'harling',levels:5,eaves:17.8,roof:'terrace',
    axis:[1,.23],cuts:[-225,-197],tiers:[17.8,21.0,24]};
 }
 return {levels:null,eaves:height};
}

const dot=([x,n],[a,b])=>x*a+n*b;
const interpolate=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];

function clip(poly,value,at,keepHigh) {
 const kept=[];
 for(let i=0;i<poly.length;i++){
  const a=poly[i],b=poly[(i+1)%poly.length],va=value(a)-at,vb=value(b)-at;
  const inside=v=>keepHigh?v>=-1e-6:v<=1e-6;
  if(inside(va))kept.push(a);
  if(inside(va)!==inside(vb))kept.push(interpolate(a,b,va/(va-vb)));
 }
 return kept;
}
// Subtract a convex region defined by inward-facing half-plane tests.
function outsideRegion(poly,tests){
 if(tests.some(test=>poly.every(p=>test(p)<-1e-6)))return [poly];
 const pieces=[];
 for(const test of tests){
  if(!poly.some(p=>test(p)<-1e-6))continue;
  if(!poly.some(p=>test(p)>1e-6)){pieces.push(poly);return pieces;}
  pieces.push(clip(poly,test,0,false));
  poly=clip(poly,test,0,true);
 }
 return pieces;
}

function meshFromTriangles(scene,vertices,material,name,roofCoursing=false) {
 if(vertices.length<9)return;
 const g=new THREE.BufferGeometry();
 g.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
 const uv=[];
 for(let i=0;i<vertices.length;i+=3){
  const [x,y,z]=vertices.slice(i,i+3);
  uv.push(roofCoursing?(x+z*.55)/2.75:(x+z)*.72,roofCoursing?y/1.82:y+(-z)*.19);
 }
 g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
 g.computeVertexNormals();
 const mesh=new THREE.Mesh(g,material);
 mesh.castShadow=true;mesh.receiveShadow=true;mesh.name=name;
 scene.add(mesh);
}
export function roofLevel(design,point) {
 if(design.roof!=='terrace')return design.eaves;
 const v=dot(point,design.axis);
 return design.tiers[design.cuts.filter(c=>v>=c).length];
}

export function addBuildingRoof(scene,feature,design,base,wallMaterial) {
 if(!design.roof)return null;
 const rathdown=feature.id==='way/310375422';
 const plan=feature.coords.slice(0,-1);
 const triangles=THREE.ShapeUtils.triangulateShape(plan.map(p=>new THREE.Vector2(...p)),[])
  .map(indices=>indices.map(i=>plan[i]));
 const cap=[],walls=[];
 const v=(into,p,y)=>into.push(p[0],base+y,-p[1]);
 const horizontal=(region,height)=>{
  for(let i=1;i+1<region.length;i++){
   const [a,b,c]=[region[0],region[i],region[i+1]];
   // In east/north coordinates positive winding faces upwards in Three.js.
   const positive=(b[0]-a[0])*(c[1]-a[1])>(b[1]-a[1])*(c[0]-a[0]);
   for(const p of positive?[a,b,c]:[a,c,b])v(cap,p,height(p)+.022);
  }
 };
 const upright=(a,b,lowA,lowB,topA,topB)=>{
  if(topA-lowA<.01&&topB-lowB<.01)return;
  for(const [p,h] of [[a,lowA],[b,lowB],[b,topB],[a,lowA],[b,topB],[a,topA]])v(walls,p,h);
  if(!rathdown)for(const [p,h] of [[a,lowA],[b,topB],[b,lowB],[a,lowA],[a,topA],[b,topB]])v(walls,p,h);
 };
 let ridgeHeight=design.eaves;
 if(design.ranges){
  // Each wing gets its own ridge. All slopes are trimmed against the mapped outline.
  const bradogue=feature.id==='way/516821745';
  const glassmanogue=feature.id==='way/516821746';
  const direction=bradogue?[14.9,-6.1]:glassmanogue?[6,-2.4]:[8.8,-3.6];
  const axis=direction.map(v=>v/Math.hypot(...direction));
  const side=[-axis[1],axis[0]];
  const [x,n]=bradogue?[-1.6,-63.7]:glassmanogue?[-42.4,-37.1]:[2,-25.6];
  const offset=p=>[p[0]-x,p[1]-n];
  const u=p=>dot(offset(p),axis),d=p=>dot(offset(p),side);
  const wings=bradogue?[
   {width:[-.1,25.75],depth:[1.06,9.02],pitch:'cross',rise:4.25},
   {width:[-.05,6.54],depth:[-.08,16.26],pitch:'long',rise:4.65},
   {width:[10.07,15.25],depth:[7.75,16.05],pitch:'long',rise:3.76},
   {width:[19.19,25.76],depth:[.04,16.27],pitch:'long',rise:4.62},
  ]:glassmanogue?[
   // Appendix 2a.4, surveyed plan and north/south photos. The long roof
   // over the joining range intersects three north-south gabled ranges.
   {width:[-.10,25.25],depth:[-8.47,-1.06],pitch:'cross',rise:3.88},
   {width:[-.08,6.29],depth:[-9.32,.04],pitch:'long',rise:4.45},
   {width:[10.03,15.14],depth:[-2.4,6.41],pitch:'long',rise:3.38},
   {width:[18.97,25.20],depth:[-9.62,.39],pitch:'long',rise:4.45},
   {width:[10.86,14.74],depth:[-8.47,-5.26],pitch:'long',rise:1.9},
  ]:[
   // Satellite imagery and the conservation survey show an offset between
   // the western range and the original east-west roof over the forecourt.
   {width:[-63.4,-15.05],depth:[20.56,33.95],pitch:'cross',rise:4.02},
   // The south-west breakfront crosses the long ridge visible from Central Quad.
   {width:[-58.7,-51.8],depth:[20.55,27.7],pitch:'long',rise:3.18,gableTrim:true},
   // Across the western face of the south wing, between the pitched ends.
   {width:[-4.9,.15],depth:[4.8,11.38],pitch:'cross',rise:2.72,gableTrim:true},
   {width:[-27.9,27.25],depth:[14.30,21.32],pitch:'cross',rise:3.23},
   {width:[-27.6,-15.0],depth:[9.48,28.0],pitch:'long',rise:4.00,hip:true},
   {width:[18.25,27.25],depth:[10,27.72],pitch:'long',rise:3.85,hip:true},
   {width:[16.65,20.2],depth:[19.6,24.3],pitch:'long',rise:.95,hip:true},
   {width:[-4.85,4.85],depth:[-.1,19.5],pitch:'long',rise:3.92},
   // The north addition has a low roof beneath the taller south gable.
   {width:[-6.83,5.97],depth:[18.1,34.05],pitch:'long',rise:1.55,hip:true},
   {width:[-28.8,-19.3],depth:[26.2,37.7],pitch:'long',rise:3.65},
   {width:[-46.6,-35],depth:[27.6,42.4],pitch:'long',rise:3.72,hip:true},
   {width:[-56.2,-46.9],depth:[28,37.6],pitch:'long',rise:3.58},
  ];
  const perimeter=plan.map((a,j)=>[a,plan[(j+1)%plan.length]]);
  const onPerimeter=(a,b)=>perimeter.some(([q,r])=>{
   const dx=r[0]-q[0],dn=r[1]-q[1],span=dx*dx+dn*dn;
   if(span<1e-9)return false;
   return [a,b].every(([x,n])=>{
    const t=((x-q[0])*dx+(n-q[1])*dn)/span;
    return t>=-.0001&&t<=1.0001&&Math.abs((x-q[0])*dn-(n-q[1])*dx)<.01;
   });
  });
  const trimGeometry=new THREE.BoxGeometry(1,1,1);
  const limestone=new THREE.MeshStandardMaterial({color:0x999385,roughness:.94});
  const clay=new THREE.MeshStandardMaterial({color:0x785247,roughness:.87});
  function roofTrim(a,b,low,high,w,h,material,name){
   const start=new THREE.Vector3(a[0],base+low,-a[1]);
   const end=new THREE.Vector3(b[0],base+high,-b[1]);
   const delta=end.clone().sub(start);
   if(delta.lengthSq()<.0025)return;
   const mesh=new THREE.Mesh(trimGeometry,material);
   mesh.name=name;mesh.position.copy(start).lerp(end,.5);
   mesh.quaternion.setFromUnitVectors(new THREE.Vector3(1,0,0),delta.clone().normalize());
   mesh.scale.set(delta.length()+.045,h,w);mesh.receiveShadow=true;scene.add(mesh);
  }
  const ranges=wings.map(({width:[w0,w1],depth:[d0,d1],pitch,rise,hip,gableTrim})=>{
   const cross=pitch==='long'?u:d,along=pitch==='long'?d:u;
   const [min,max]=pitch==='long'?[w0,w1]:[d0,d1];
   const [start,end]=pitch==='long'?[d0,d1]:[w0,w1];
   const slope=rise/((max-min)/2);
   const planes=[p=>(cross(p)-min)*slope,p=>(max-cross(p))*slope];
   if(hip)planes.push(p=>(along(p)-start)*slope,p=>(end-along(p))*slope);
   const bounds=[p=>u(p)-w0,p=>w1-u(p),p=>d(p)-d0,p=>d1-d(p)];
   return {edges:[w0,w1,d0,d1],bounds,planes,cross,along,rise,
    midpoint:(min+max)/2,pitch,gableTrim};
  });
  for(const [index,range] of ranges.entries()){
   const {edges,bounds,planes,cross,along,midpoint,rise,pitch,gableTrim}=range;
   const ridge=[];
   for(const tri of triangles){
    const patch=bounds.reduce((poly,test)=>clip(poly,test,0,true),tri);
    if(patch.length<3)continue;
    for(const plane of planes){
     const face=planes.filter(next=>next!==plane).reduce((poly,next)=>clip(poly,p=>next(p)-plane(p),0,true),patch);
     if(face.length<3)continue;
     let exposed=[face];
     if(rathdown)for(const [otherIndex,other] of ranges.entries()){
      if(other===range)continue;
      // Valleys are intersections of the actual roof planes. Remove the
      // lower part of each slope, including any coplanar overlap.
      const offset=otherIndex<index?.00001:-.00001;
      const above=[...other.bounds,...other.planes.map(next=>p=>next(p)-plane(p)+offset)];
      exposed=exposed.flatMap(poly=>outsideRegion(poly,above));
     }
     for(const poly of exposed){
      if(poly.length<3)continue;
      horizontal(poly,p=>design.eaves+Math.max(0,plane(p)));
      for(let j=0;j<poly.length;j++){
       const a=poly[j],b=poly[(j+1)%poly.length];
       const exterior=onPerimeter(a,b);
       const topA=design.eaves+Math.max(0,plane(a)),topB=design.eaves+Math.max(0,plane(b));
       const atEdge=(rathdown||glassmanogue)?false:edges.some((edge,k)=>{
        const value=k<2?u:d;
        return Math.abs(value(a)-edge)<.001&&Math.abs(value(b)-edge)<.001;
       });
       if(exterior||atEdge)upright(a,b,design.eaves,design.eaves,topA,topB);
       if(gableTrim&&exterior&&Math.max(topA,topB)>design.eaves+.20){
        roofTrim(a,b,topA+.064,topB+.064,.24,.13,limestone,'Rathdown · limestone gable coping');
       }
       if(rathdown&&plane===planes[0]&&[a,b].every(p=>Math.abs(cross(p)-midpoint)<.001)){
        ridge.push([along(a),along(b)].sort((first,second)=>first-second));
       }
      }
     }
    }
   }
   if(!rathdown)continue;
   const runs=[];
   for(const [from,to] of ridge.sort((a,b)=>a[0]-b[0])){
    const last=runs.at(-1);
    if(last&&from<last[1]+.002)last[1]=Math.max(last[1],to);
    else runs.push([from,to]);
   }
   const atRidge=run=>{
    const [a,b]=pitch==='long'?[midpoint,run]:[run,midpoint];
    return [x+axis[0]*a+side[0]*b,n+axis[1]*a+side[1]*b];
   };
   for(const [from,to] of runs){
    if(to-from>.1)roofTrim(atRidge(from),atRidge(to),design.eaves+rise+.045,design.eaves+rise+.045,.22,.11,clay,'Rathdown · terracotta ridge tiles');
   }
  }
  if(rathdown){
   // Continuous underlay closes any uncovered slivers between clipped ranges.
   // Keep the roof valleys open: internal gable walls are not exterior masonry.
   for(const tri of triangles)horizontal(tri,()=>design.eaves-.018);
   const stack=new THREE.Mesh(new THREE.BoxGeometry(1.02,1.88,.72),wallMaterial);
   stack.name='Rathdown · east limestone chimney';
   stack.position.set(33.1,base+10.14,12.4);
   stack.rotation.y=Math.atan2(direction[1],direction[0]);
   stack.castShadow=true;scene.add(stack);
   const top=new THREE.Mesh(new THREE.BoxGeometry(1.12,.15,.82),limestone);
   top.position.copy(stack.position);top.position.y+=.99;top.rotation.copy(stack.rotation);
   scene.add(top);
  }
  ridgeHeight=design.eaves+design.rise;
 }else if(design.roof==='terrace'){
  const value=p=>dot(p,design.axis);
  for(const tri of triangles){
   for(let i=0;i<design.tiers.length;i++){
    const bottom=design.cuts[i-1],top=design.cuts[i];
    let part=tri;
    if(bottom!==undefined)part=clip(part,value,bottom,true);
    if(top!==undefined)part=clip(part,value,top,false);
    horizontal(part,()=>design.tiers[i]);
   }
   for(const [i,breakAt] of design.cuts.entries()){
    const hits=tri.flatMap((a,j)=>{
     const b=tri[(j+1)%3],u=value(a),w=value(b);
     return (u<breakAt&&w>=breakAt||w<breakAt&&u>=breakAt)?[interpolate(a,b,(breakAt-u)/(w-u))]:[];
    });
    if(hits.length===2)upright(...hits,design.tiers[i],design.tiers[i],design.tiers[i+1],design.tiers[i+1]);
   }
  }
  for(let i=0;i<plan.length;i++){
   const a=plan[i],b=plan[(i+1)%plan.length];
   for(const [j,tier] of design.tiers.entries()){
    const segment=[a,b];
    const pieces=[0,1,...design.cuts.map(c=>(c-value(a))/(value(b)-value(a))).filter(t=>t>0&&t<1)].sort((x,y)=>x-y);
    for(let k=0;k<pieces.length-1;k++){
     const p=interpolate(...segment,pieces[k]),q=interpolate(...segment,pieces[k+1]);
     if(roofLevel(design,interpolate(p,q,.5))===design.tiers[j])
      upright(p,q,design.eaves,design.eaves,tier+.42,tier+.42);
    }
   }
  }
  ridgeHeight=Math.max(...design.tiers);
 }else{
  const longest=plan.map((a,i)=>{const b=plan[(i+1)%plan.length];return [b[0]-a[0],b[1]-a[1]];})
   .sort((a,b)=>Math.hypot(...b)-Math.hypot(...a))[0];
  const length=Math.hypot(...longest),direction=longest.map(v=>v/length);
  const perpendicular=[-direction[1],direction[0]];
  const across=p=>dot(p,perpendicular),along=p=>dot(p,direction);
  const cross=plan.map(across),long=plan.map(along);
  const minCross=Math.min(...cross),maxCross=Math.max(...cross);
  const ridge=(minCross+maxCross)/2,half=(maxCross-minCross)/2;
  const minLong=Math.min(...long),maxLong=Math.max(...long);
  const hip=Math.min((maxLong-minLong)/3,half);
  const height=p=>{
   const pitch=1-Math.abs(across(p)-ridge)/half;
   const end=design.roof==='hip'?Math.min((along(p)-minLong)/hip,(maxLong-along(p))/hip):1;
   return design.eaves+design.rise*Math.max(0,Math.min(pitch,end));
  };
  // Split exactly at the ridge. A few longitudinal cuts keep the hip transitions on the main volume visible.
  for(const tri of triangles)for(const high of [false,true]){
   const face=clip(tri,across,ridge,high);
   if(design.roof==='hip'){
    const ends=[minLong+hip*.5,minLong+hip,maxLong-hip,maxLong-hip*.5];
    for(let i=0;i<=ends.length;i++){
     let strip=face;
     if(i>0)strip=clip(strip,along,ends[i-1],true);
     if(i<ends.length)strip=clip(strip,along,ends[i],false);
     horizontal(strip,height);
    }
   }else horizontal(face,height);
  }
  for(let i=0;i<plan.length;i++){
   const a=plan[i],b=plan[(i+1)%plan.length];
   const t=(ridge-across(a))/(across(b)-across(a));
   const sides=t>0&&t<1?[a,interpolate(a,b,t),b]:[a,b];
   for(let k=1;k<sides.length;k++)
    upright(sides[k-1],sides[k],design.eaves,design.eaves,height(sides[k-1]),height(sides[k]));
  }
  ridgeHeight=design.eaves+design.rise;

 }
 const name=feature.name||'Academic Hub & Library';
 meshFromTriangles(scene,cap,rathdown?detailedSlate():design.roof==='terrace'?membrane:slate,'Roof · '+name,rathdown);
 const gableMaterial=rathdown?wallMaterial.clone():wallMaterial;
 if(rathdown)gableMaterial.side=THREE.DoubleSide;
 meshFromTriangles(scene,walls,design.roof==='hip'?slate:gableMaterial,'Roof edges · '+name);
 return {profile:design.roof,eaves:design.eaves,ridge:ridgeHeight,
  ...(['way/516821745','way/516821746'].includes(feature.id)?{crossGables:3}:{})};
}
