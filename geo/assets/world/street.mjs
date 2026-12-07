import * as THREE from 'three';
import {alignment,campusStreetWays,grangegormanAsphalt,ribbon} from './exterior.mjs';
import {groundFinish} from './surfaces.mjs';
import {addPlanting} from './landscape.mjs';

const finish=(color)=>new THREE.MeshStandardMaterial({color,roughness:.91});
const kerb=finish(0xaaa298),paint=finish(0xe6e4da),bayBlue=finish(0x315a77),post=finish(0x697171);
const interpolate=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);

function symbolTexture(draw,width=128,height=128) {
 const canvas=document.createElement('canvas');
 canvas.width=width;canvas.height=height;
 const ctx=canvas.getContext('2d');
 draw(ctx,width,height);
 const map=new THREE.CanvasTexture(canvas);
 map.colorSpace=THREE.SRGBColorSpace;
 return new THREE.MeshBasicMaterial({map,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2});
}

function wheelchair(ctx) {
 ctx.strokeStyle='#fff';ctx.fillStyle='#fff';ctx.lineWidth=6;ctx.lineCap='round';ctx.lineJoin='round';
 ctx.beginPath();ctx.arc(60,24,7,0,Math.PI*2);ctx.fill();
 ctx.beginPath();ctx.arc(57,78,22,.37,4.26);ctx.stroke();
 ctx.beginPath();ctx.moveTo(59,37);ctx.lineTo(64,66);ctx.lineTo(83,66);ctx.lineTo(96,92);
 ctx.lineTo(106,87);ctx.moveTo(63,49);ctx.lineTo(82,49);ctx.stroke();
}

function bicycle(ctx) {
 ctx.strokeStyle='#eeeae0';ctx.lineWidth=5;ctx.lineJoin='round';ctx.lineCap='round';
 for(const x of [33,96]){ctx.beginPath();ctx.arc(x,80,19,0,Math.PI*2);ctx.stroke();}
 ctx.beginPath();ctx.moveTo(33,80);ctx.lineTo(49,54);ctx.lineTo(81,54);
 ctx.lineTo(64,80);ctx.closePath();ctx.moveTo(64,80);ctx.lineTo(47,47);
 ctx.moveTo(40,47);ctx.lineTo(54,47);ctx.moveTo(96,80);ctx.lineTo(76,40);
 ctx.lineTo(88,40);ctx.stroke();
}

function decal(scene,centre,forward,width,length,y,heightAt,material,name) {
 const right=[forward[1],-forward[0]];
 const corners=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([side,end])=>
  centre.map((v,i)=>v+side*width/2*right[i]+end*length/2*forward[i]));
 const geom=new THREE.BufferGeometry();
 geom.setAttribute('position',new THREE.Float32BufferAttribute(corners.flatMap(([x,n])=>[x,heightAt(x,n)+y,-n]),3));
 geom.setAttribute('uv',new THREE.Float32BufferAttribute([0,0,1,0,1,1,0,1],2));
 geom.setIndex([0,1,2,0,2,3]);geom.computeVertexNormals();
 const mesh=new THREE.Mesh(geom,material);
 mesh.name=name;mesh.receiveShadow=true;scene.add(mesh);
}

function sign(scene,heightAt,point,right,boards,name) {
 const holder=new THREE.Group();
 holder.position.set(point[0],heightAt(...point),-point[1]);
 holder.rotation.y=Math.atan2(right[1],right[0]);
 holder.name=name;
 const stem=new THREE.Mesh(new THREE.BoxGeometry(.078,boards[0].y+.32,.078),post);
 stem.position.y=(boards[0].y+.32)/2;holder.add(stem);
 for(const {width,height,x=0,y,draw,bothSides=false} of boards){
  const depth=bothSides?.09:.035;
  const backing=new THREE.Mesh(new THREE.BoxGeometry(width,height,depth),post);
  backing.position.set(x,y,0);holder.add(backing);
  const label=new THREE.Mesh(new THREE.PlaneGeometry(width,height),symbolTexture(draw,512,Math.round(512*height/width)));
  label.position.set(x,y,depth/2+.0025);holder.add(label);
  if(bothSides){
   const rear=label.clone();
   rear.rotation.y=Math.PI;
   rear.position.z=-label.position.z;holder.add(rear);
  }
 }
 scene.add(holder);
}

function wayfindingLabel(irish,english,arrow='') {
 return (ctx,w,h)=>{
  ctx.fillStyle='#28474b';ctx.fillRect(0,0,w,h);
  ctx.fillStyle='#f2f1e8';
  ctx.font='italic 40px Arial';ctx.fillText(irish,18,h*.40,arrow?w-112:w-36);
  ctx.font='bold 46px Arial';ctx.fillText(english,18,h*.81,arrow?w-112:w-36);
  if(arrow){ctx.font='70px Arial';ctx.fillText(arrow,w-88,h*.73);}
 };
}

const campusNameIrish='GRÁINSEACH GHORMÁIN';
const campusNameEnglish='GRANGEGORMAN';

function addBoundaryMarkers(scene,features,heightAt){
 const bronze=new THREE.MeshStandardMaterial({color:0x9a8b76,metalness:.25,roughness:.68});
 const plinth=finish(0x595951);
 const shoe=finish(0x777469);
 function mount(name,point,tangent,offset){
  const [dx,dn]=tangent,span=Math.hypot(dx,dn);
  const position=[point[0]+dn/span*offset,point[1]-dx/span*offset];
  const marker=new THREE.Group();
  marker.name=name;
  marker.position.set(position[0],heightAt(...position),-position[1]);
  marker.rotation.y=Math.atan2(dn,dx);
  scene.add(marker);
  return {marker,position};
 }
 function body(marker,width,height,depth,y,z,material){
  const mesh=new THREE.Mesh(new THREE.BoxGeometry(width,height,depth),material);
  mesh.position.set(0,y,z);
  mesh.castShadow=mesh.receiveShadow=true;
  marker.add(mesh);
 }
 function lettering(marker,width,height,y,z,draw){
  // Match the texture aspect to the sign so the lettering retains its
  // proportions through rotation and at an oblique angle.
  const scale=420;
  const material=symbolTexture(draw,Math.round(width*scale),Math.round(height*scale));
  material.map.anisotropy=8;
  material.toneMapped=false;
  material.alphaTest=.06;
  const mesh=new THREE.Mesh(new THREE.PlaneGeometry(width,height),material);
  mesh.position.set(0,y,z);
  marker.add(mesh);
 }
 const upright=features.find(f=>f.id==='way/1308293960').coords;
 const opposite=features.find(f=>f.id==='way/1331021999').coords;
 const forward=(a,b)=>b.map((v,i)=>v-a[i]);
 const wallDirection=forward(...upright);
 const markerEnd=interpolate(...upright,1+.39/Math.hypot(...wallDirection));
 const east=mount('East Quad · Grangegorman boundary pillar',markerEnd,wallDirection,.25);
 // The East Quad marker has a square cross-section and lettering on three faces.
 // Retain the photographed bronze shaft and contrasting lower plinth.
 const side=.74;
 body(east.marker,side+.12,.14,side+.12,.085,0,shoe);
 body(east.marker,side,1.06,side,.67,0,plinth);
 body(east.marker,side+.02,.065,side+.02,1.20,0,shoe);
 body(east.marker,side,3.54,side,2.995,0,bronze);
 // Letter the two street approaches and the exposed end. The fourth
 // face abuts the stone wall.
 for(const angle of [0,Math.PI/2,Math.PI]){
  lettering(east.marker,side,3.54,2.995,side/2+.004,(ctx,w,h)=>{
   ctx.translate(w*.50,h*.50);
   ctx.rotate(-Math.PI/2);
   ctx.textAlign='center';ctx.textBaseline='middle';
   ctx.fillStyle='#fffcf0';ctx.font='bold 80px Arial';
   ctx.fillText(campusNameIrish,0,0,h*.75);
  });
  const face=east.marker.children.at(-1);
  face.rotation.y=angle;
  face.position.x=Math.sin(angle)*(side/2+.004);
  face.position.z=Math.cos(angle)*(side/2+.004);
 }

 // Street View, September 2022. The little grey cabinet sits beside the
 // street-facing foot of the wall below the tall campus marker.
 const cabinet=mount('East Quad · wall-side utility cabinet',interpolate(...upright,.79),
  forward(upright[1],upright[0]),.41);
 body(cabinet.marker,.34,.075,.22,.038,0,shoe);
 body(cabinet.marker,.30,.48,.21,.30,0,post);
 body(cabinet.marker,.27,.39,.022,.30,.112,finish(0x7d8582));
 body(cabinet.marker,.032,.066,.025,.32,.13,plinth);

 const west=mount('Grangegorman · bilingual ramp plaque',interpolate(...opposite.slice(0,2),.09),
  forward(opposite[1],opposite[0]),.41);
 body(west.marker,3.40,.11,.44,.10,-.06,shoe);
 body(west.marker,3.27,.99,.33,.60,-.055,plinth);
 body(west.marker,3.18,1.70,.22,1.98,.045,bronze);
 lettering(west.marker,3.18,1.70,1.98,.158,(ctx,w,h)=>{
  ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.fillStyle='#fff9eb';ctx.font='bold 89px Arial';
  ctx.fillText(campusNameIrish,w/2,h*.64,w*.83);
  ctx.fillText(campusNameEnglish,w/2,h*.77,w*.83);
 });
 return [east.position,west.position];
}

export function addCampusStreet(scene,features,heightAt) {
 const surface=grangegormanAsphalt(),paving=groundFinish('granite');
 const coords=[...campusStreetWays].flatMap((id,i)=>features.find(f=>f.id===id).coords.slice(i?1:0));
 const stations=alignment(coords);
 const at=(north,off=0)=>{
  const i=stations.findIndex(({p})=>p[1]<=north);
  const a=stations[i-1],b=stations[i];
  const t=(north-a.p[1])/(b.p[1]-a.p[1]);
  return interpolate(a.p,b.p,t).map((v,j)=>v+interpolate(a.out,b.out,t)[j]*off);
 };
 const between=(from,to,off=0)=>[at(from,off),...stations.filter(({p})=>p[1]<from&&p[1]>to)
  .map(({p,out})=>p.map((v,j)=>v+out[j]*off)),at(to,off)];
 const strip=(points,a,b,lift,material,name)=>ribbon(scene,points,[[a,lift],[b,lift]],material,heightAt,name);
 const direction=(north)=>{
  const a=at(north-.45),b=at(north+.45),v=b.map((p,i)=>p-a[i]);
  return v.map(p=>p/Math.hypot(...v));
 };
 const blueBadge=symbolTexture(wheelchair);
 const bike=symbolTexture(bicycle);
 const parking=[];
 function parkingBay(position,forward,street,accessible=true) {
  const atOffset=(side,end)=>[position[0]+forward[1]*side+forward[0]*end,
                             position[1]-forward[0]*side+forward[1]*end];
  const y=street?.107:.124,halfWidth=street?1.08:1.20,halfLength=street?2.56:2.40;
  if(accessible&&!street)decal(scene,position,forward,halfWidth*2,halfLength*2,y,heightAt,bayBlue,'Accessible parking · bay');
  for(const side of [-1,1]){
   strip([atOffset(side*halfWidth,-halfLength),atOffset(side*halfWidth,halfLength)],.04,-.04,y+.007,paint,accessible?'Accessible parking · edge':'Paid parking · edge');
   strip([atOffset(-halfWidth,side*halfLength),atOffset(halfWidth,side*halfLength)],.04,-.04,y+.007,paint,accessible?'Accessible parking · end line':'Paid parking · end line');
  }
  if(accessible){
   decal(scene,position,forward,1.28,1.28,y+.014,heightAt,blueBadge,'Accessible parking · wheelchair marking');
   parking.push(position);
  }
 }

 strip(coords,3.75,-3.75,.075,surface,'Grangegorman Lower · carriageway');
 for(const side of [-1,1]){
  const kerbs=side===1?[[34,-9.5],[-14.5,-65.5],[-70.5,-79.7],[-92.9,-120.6]]:[[34,-9.5],[-14.5,-65.5],[-70.5,-120.6]];
  for(const [from,to] of kerbs){
   strip(between(from,to),side>0?5.02:-3.75,side>0?3.75:-5.02,.096,paving,'Grangegorman Lower · footway');
   const edge=between(from,to,side*3.73);
   ribbon(scene,edge,[[.10,.066],[.10,.132],[-.10,.132],[-.10,.066]],kerb,heightAt,'Grangegorman Lower · kerb');
  }
  for(const [from,to] of [[34,-5],[-20,-59],[-75,-95],[-116,-120]])
   strip(between(from,to,side*2.3),.045,-.045,.081,paint,'Grangegorman Lower · cycle edge marking');
  for(const north of [21,-34,-52,-84,-114]){
   decal(scene,at(north,side*1.33),direction(north).map(v=>v*-side),.98,1.58,.085,heightAt,bike,'Grangegorman Lower · bicycle marking');
  }
 }
 for(const [from,to] of [[27,-8],[-19,-64],[-75,-141]]){
  for(let n=from;n-2.3>=to;n-=7.2)
   strip(between(n,n-2.3),.053,-.053,.083,paint,'Grangegorman Lower · dashed centre marking');
 }
 for(const north of [-12,-68]){
  strip(between(north+2.5,north-2.5),5,-5,.101,paving,'Grangegorman Lower · full-width crossing');
  for(const side of [-1,1]){
   const marker=at(north,side*4.64);
   decal(scene,marker,direction(north),.64,2.15,.108,heightAt,finish(0x9a6255),'Grangegorman Lower · tactile crossing paving');
  }
 }
 // The aerial shows both marked bays together on the west kerb,
 // immediately south of the campus crossing and beside the cycle lane.
 strip(between(-79.7,-92.9),6.66,3.67,.091,surface,'Grangegorman Lower · inset parking strip');
 strip(between(-79.7,-92.9),7.84,6.68,.096,paving,'Grangegorman Lower · footway behind bays');
 ribbon(scene,between(-79.7,-92.9,6.62),[[.075,.09],[.075,.136],[-.075,.136],[-.075,.09]],
  kerb,heightAt,'Grangegorman Lower · inset parking kerb');
 for(const position of [[39.9,-83.2],[37.7,-88.3]]){
  const north=position[1],forward=direction(north);
  parkingBay(position,forward,true);
  const pin=at(north+1.9,6.87);
  sign(scene,heightAt,pin,[forward[1],-forward[0]],[{width:.39,height:.45,y:1.68,bothSides:true,draw(ctx,w,h){
   ctx.fillStyle='#1f4875';ctx.fillRect(0,0,w,h);
   ctx.save();ctx.translate(w*.24,h*.14);ctx.scale(w/235,w/235);wheelchair(ctx);ctx.restore();
   ctx.fillStyle='#fff';ctx.font='bold 64px Arial';ctx.textAlign='center';ctx.fillText('P',w/2,h*.86);
  }}],'Grangegorman Lower · Blue Badge parking sign');
 }

 // Match the paid street bays beside the tall wall, south of the planted section.
 strip(between(-123,-141.5),-3.68,-6.02,.089,surface,'Grangegorman Lower · paid parking inset');
 strip(between(-123,-141.5),-6.02,-7.10,.096,paving,'Grangegorman Lower · footway beside paid bays');
 for(const north of [-126,-132,-138])parkingBay(at(north,-4.88),direction(north),true,false);
 for(const offset of [3.47,3.62])
  strip(between(-119.5,-141.3,offset),.043,-.043,.089,finish(0xc9a644),'Grangegorman Lower · double yellow kerb marks');
 const islands=[];
 const bed=finish(0x443832);
 for(const [side,from,to] of [[-1,-75,-82],[-1,-83.3,-91.4],[-1,-93,-99.1],[-1,-101,-109],
  [-1,-111,-115.8],[1,-74,-78.2],[1,-94.5,-99],[1,-104,-110]]){
  const centre=between(from,to,side*4.74);
  ribbon(scene,centre,[[.83,.07],[.83,.18],[-.83,.18],[-.83,.07]],kerb,heightAt,'Grangegorman Lower · planted kerb island');
  strip(centre,.73,-.73,.19,bed,'Grangegorman Lower · roadside planting bed');
  // Photos 94–97: continuous rounded evergreen banks along both long
  // edges, pale low groundcover between them, upright bare multi-stem plants.
  for(let north=from-.45;north>to+.30;north-=.52){
   for(const edge of [-.40,.40]){
    const [x,n]=at(north,side*(4.74+edge));
    islands.push({x,y:heightAt(x,n)+.18,z:-n,height:.37+.055*Math.cos(north*2),width:.71,shrub:'mound',seed:Math.round(-north*100+edge*40)});
   }
   const [x,n]=at(north,side*4.74);
   islands.push({x,y:heightAt(x,n)+.18,z:-n,height:.19,width:.45,shrub:true,seed:Math.round(-north*137)});
  }
  // The photographs show several narrow stems rising from the beds,
  // not a conventional single-trunk avenue tree in every island.
  for(const t of [(from-to)>6?.29:.5,...((from-to)>6?[.72]:[])]){
   const [x,n]=at(from+(to-from)*t,side*4.74);
   islands.push({x,y:heightAt(x,n)+.18,z:-n,height:2.55+.45*t,width:1.10,shrub:'multistem',seed:Math.round(-from*30+t*90)});
  }
 }
 addPlanting(scene,islands,'Grangegorman Lower · shrubs and young trees');

 // The two campus bays sit inside the Rathdown House forecourt. They
 // are distinct from the two bays on Grangegorman Lower at East Quad.
 // Mapped rows at the southern approach represent individual posts,
 // with clear gaps where the two on-street bays are marked.
 const bollards=new THREE.InstancedMesh(new THREE.CylinderGeometry(.084,.093,.81,10),finish(0x242729),50);
 const collars=new THREE.InstancedMesh(new THREE.CylinderGeometry(.087,.087,.082,10),paint,50);
 bollards.count=0;
 for(const id of ['way/1342953793','way/1342953794']){
  const [a,b]=features.find(f=>f.id===id).coords;
  const count=Math.round(Math.hypot(b[0]-a[0],b[1]-a[1])/1.45);
  for(let i=0;i<=count;i++){
   const [x,n]=interpolate(a,b,i/count);
   if(parking.some(([px,pn])=>Math.hypot(x-px,n-pn)<3.8))continue;
   const y=heightAt(x,n);
   collars.setMatrixAt(bollards.count,new THREE.Matrix4().makeTranslation(x,y+.76,-n));
   bollards.setMatrixAt(bollards.count++,new THREE.Matrix4().makeTranslation(x,y+.45,-n));
  }
 }
 bollards.name='Grangegorman Lower · cycle street bollards';bollards.castShadow=true;collars.count=bollards.count;scene.add(bollards,collars);

 // Parking visible on the east edge of the paved court provides the
 // location cue. Individual Blue Badge markings are approximated.
 const bayAngle=-.31,bayForward=[Math.cos(bayAngle),Math.sin(bayAngle)];
 for(const position of [[38.1,-40.6],[37.1,-43.8]])parkingBay(position,bayForward,false);

 // Bilingual fingers by the East Quad approach, based on the
 // Grangegorman Lower street photograph and the campus access map.
 const north=-77,forward=direction(north);
 sign(scene,heightAt,at(north,-7.2),forward.map(v=>-v),[
  {width:1.65,height:.30,x:.82,y:2.46,draw:wayfindingLabel('An tÁras Íochtair','Lower House','→')},
  {width:1.42,height:.28,x:.71,y:2.13,draw:wayfindingLabel('Margadh na Feirme','Smithfield','→')},
  {width:1.69,height:.29,x:-.84,y:1.81,draw:wayfindingLabel('Cúram Príomhúil FSS','HSE Primary Care','←')},
 ],'Grangegorman · bilingual campus wayfinding');
 const streetNorth=-54;
 sign(scene,heightAt,at(streetNorth,5.18),direction(streetNorth),[
  {width:1.69,height:.30,y:1.48,draw:wayfindingLabel('Gráinseach Ghormáin Íochtarach','Grangegorman Lower')},
 ],'Grangegorman Lower · bilingual street name');
 const boundaryMarkers=addBoundaryMarkers(scene,features,heightAt);
 return {parking,signs:4+boundaryMarkers.length,crossings:[-12,-68],boundaryMarkers};
}
