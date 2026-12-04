import * as THREE from 'three';
import {groundFinish} from './surfaces.mjs';

export const eastQuadDoors={
 jambs:[-3.54,-1.20,1.20,3.54],
 head:3.34,
 mullion:.09,
 drumRadius:.95,
 drumSetback:.56,
};
const [, , openLeft,openRight]=eastQuadDoors.jambs;
export const entranceDoorOffset=(openLeft+openRight)/2;

export function createEastQuadPassage(front,back){
 const station=(entry,depth,halfWidth)=>{
  const {mainWallMidpoint:centre,outward}=entry;
  const tangent=[-outward[1],outward[0]];
  return {
   centre:centre.map((v,i)=>v-depth*outward[i]),
   offset:tangent.map(v=>v*halfWidth),
  };
 };
 const blend=(a,b,t)=>a.map((v,i)=>THREE.MathUtils.lerp(v,b[i],t));
 const first=station(front,9,4.35),last=station(back,7,4.35);
 // The photos fix the entrance ends. The central alignment follows a
 // preliminary ground-floor route until the connecting space is photographed.
 const middle={centre:blend(first.centre,last.centre,.5),offset:blend(first.offset,last.offset.map(v=>-v),.5)};
 const sections=[
  station(front,0,3.54),station(front,3.5,4.3),first,middle,last,
  station(back,3.5,4.3),station(back,0,3.54),
 ].map((s,i)=>i<4?s:{...s,offset:s.offset.map(v=>-v)});
 const sides=[-1,1].map(side=>sections.map(({centre,offset})=>centre.map((v,i)=>v+side*offset[i])));
 const polygon=[...sides[0],...sides[1].slice().reverse(),sides[0][0]];
 const openDoor=(entry,depth)=>entry.mainWallMidpoint.map((v,i)=>v-depth*entry.outward[i]
   +entranceDoorOffset*[-entry.outward[1],entry.outward[0]][i]);
 const doors=[front,back].map(entry=>({outside:openDoor(entry,-2.7),inside:openDoor(entry,2.1)}));
 const distance=(x,n,a,b)=>{
  const dx=b[0]-a[0],dn=b[1]-a[1];
  const t=THREE.MathUtils.clamp(((x-a[0])*dx+(n-a[1])*dn)/(dx*dx+dn*dn),0,1);
  return Math.hypot(x-a[0]-dx*t,n-a[1]-dn*t);
 };
 const passageOutline=[
  station(front,-1.15,3.54),...sections,station(back,-1.15,3.54),
 ].map((s,i,array)=>i===array.length-1?{...s,offset:s.offset.map(v=>-v)}:s);
 const edge=(side)=>passageOutline.map(({centre,offset})=>centre.map((v,i)=>v+side*offset[i]));
 const left=edge(-1),right=edge(1),boundary=[...left,...right.slice().reverse()];
 function contains(x,n){
  let inside=false;
  for(let i=0,j=boundary.length-1;i<boundary.length;j=i++){
   const a=boundary[i],b=boundary[j];
   if((a[1]>n)!==(b[1]>n)&&x<(b[0]-a[0])*(n-a[1])/(b[1]-a[1])+a[0])inside=!inside;
  }
  return inside;
 }
 function walkable(x,n,r){
  if(!contains(x,n))return false;
  if([left,right].some(side=>side.slice(1).some((b,i)=>distance(x,n,side[i],b)<r+.13)))return false;
  const [cafeStart,cafeEnd]=sides[0].slice(1,3);
  const span=Math.hypot(cafeEnd[0]-cafeStart[0],cafeEnd[1]-cafeStart[1]);
  const dx=(cafeEnd[0]-cafeStart[0])/span,dn=(cafeEnd[1]-cafeStart[1])/span;
  const px=x-(cafeStart[0]+cafeEnd[0])/2,pn=n-(cafeStart[1]+cafeEnd[1])/2;
  if(Math.abs(px*dx+pn*dn)<Math.min(3.75,span-.35)/2+r&&
     Math.abs(px*dn-pn*dx-1.05)<.37+r)return false;
  const clearHalfWidth=(openRight-openLeft-eastQuadDoors.mullion)/2;
  for(const entry of [front,back]){
   const [ox,on]=entry.outward,[cx,cn]=entry.mainWallMidpoint;
   const lateral=(x-cx)*-on+(n-cn)*ox,depth=(cx-x)*ox+(cn-n)*on;
   if(depth<.32+r&&depth>-.8&&Math.abs(lateral-entranceDoorOffset)>clearHalfWidth-r)return false;
   if(Math.hypot(lateral,depth-eastQuadDoors.drumSetback)<eastQuadDoors.drumRadius+.03+r)return false;
  }
  return true;
 }
 return {polygon,sides,sections,doors,contains,walkable};
}

export function addEastQuadInterior(scene,passage,heightAt,pavedArea,brickMap){
 const {polygon,sides,sections}=passage;
 const finish=(colour)=>new THREE.MeshStandardMaterial({color:colour,roughness:.88});
 const white=finish(0xe4e1db),concrete=finish(0xb7b5ae),charcoal=finish(0x303235),
  black=finish(0x383531),wood=finish(0xc29a64),green=finish(0x225348);
 const light=new THREE.MeshBasicMaterial({color:0xfff1d8});
 const tiles=document.createElement('canvas');
 tiles.width=256;tiles.height=80;
 const tileContext=tiles.getContext('2d');
 tileContext.fillStyle='#363e39';
 tileContext.fillRect(0,0,tiles.width,tiles.height);
 for(let row=0;row<5;row++)for(let col=0;col<16;col++){
  tileContext.fillStyle=['#34715e','#2a5b4c','#2d6152','#306c5c'][(row*7+col*13)%4];
  tileContext.fillRect(col*16+1,row*16+1,15,15);
 }
 const tileMap=new THREE.CanvasTexture(tiles);tileMap.colorSpace=THREE.SRGBColorSpace;
 const tileFinish=new THREE.MeshStandardMaterial({map:tileMap,roughness:.43});
 const meshCanvas=document.createElement('canvas');
 meshCanvas.width=meshCanvas.height=128;
 const meshContext=meshCanvas.getContext('2d');
 meshContext.fillStyle='#a59270';
 for(let i=0;i<128;i+=4){meshContext.fillRect(i,0,1.3,128);meshContext.fillRect(0,i,128,1.3);}
 const meshMap=new THREE.CanvasTexture(meshCanvas);meshMap.colorSpace=THREE.SRGBColorSpace;
 const meshFinish=new THREE.MeshStandardMaterial({map:meshMap,alphaTest:.35,side:THREE.DoubleSide});
 const brick=brickMap.clone();brick.wrapS=brick.wrapT=THREE.RepeatWrapping;brick.needsUpdate=true;
 const masonry=new THREE.MeshStandardMaterial({map:brick,roughness:.92});
 const group=new THREE.Group();
 group.name='East Quad · connected ground floor';
 scene.add(group);
 const world=([x,n],y)=>new THREE.Vector3(x,heightAt(x,n)+y,-n);
 const box=new THREE.BoxGeometry(1,1,1);
 function block(parent,material,x,y,z,w,h,d){
  const mesh=new THREE.Mesh(box,material);
  mesh.position.set(x,y,z);mesh.scale.set(w,h,d);mesh.receiveShadow=true;parent.add(mesh);
  return mesh;
 }
 function along(a,b,build){
  const pivot=new THREE.Group();
  pivot.position.copy(world(a,0)).lerp(world(b,0),.5);
  pivot.rotation.y=Math.atan2(b[1]-a[1],b[0]-a[0]);
  group.add(pivot);
  build(pivot,Math.hypot(b[0]-a[0],b[1]-a[1]));
 }
 pavedArea(polygon,groundFinish('granite'),.166,'East Quad · internal stone floor',2);
 for(const [sideIndex,side] of sides.entries()){
  for(const [i,b] of side.slice(1).entries()){
   const a=side[i];
   // The end walls stop behind the curtain wall, including their thickness
   // and the small overlap at each interior wall joint.
   const trim=.29/Math.hypot(b[0]-a[0],b[1]-a[1]);
   const inside=(p,q)=>p.map((v,k)=>THREE.MathUtils.lerp(v,q[k],trim));
   const spanStart=i===0?inside(a,b):a;
   const spanEnd=i===side.length-2?inside(b,a):b;
   along(spanStart,spanEnd,(wall,length)=>{
    const tall=i<2||i>3;
    const galleries=tall&&sideIndex===1;
    const h=tall?15.7:4.65;
    // Photos 87–93: honey-coloured timber panels and pale horizontal bands.
    const surface=tall?wood:white;
    const mesh=block(wall,surface,0,h/2,.006,length+.12,h,.22);
    if(surface===masonry){
     const map=brick.clone();map.repeat.set(length/2.36,h/2.36);map.needsUpdate=true;
     mesh.material=new THREE.MeshStandardMaterial({map,roughness:.92});
    }
    block(wall,concrete,0,.24,.009,length+.08,.25,.31);
    if(tall){
     const inward=sideIndex===1?-1:1;
     const bays=Math.ceil(length/1.45),step=length/bays;
     for(let j=1;j<bays;j++)block(wall,black,j*step-length/2,h/2,inward*.119,.018,h-.38,.012);
     for(const y of [3.8,7.55,11.3])block(wall,white,0,y,inward*.135,length+.08,.27,.055);
    }
    if(galleries){
     const inset=sideIndex===1?-1:1;
     for(const y of [4.1,7.85,11.6]){
      block(wall,white,0,y,inset*.55,length+.08,.68,1.30);
      const bays=Math.ceil(length/1.35),step=length/bays;
      for(let j=0;j<bays;j++){
       const x=(j+.5-bays/2)*step;
       for(const edge of [-1,1]){
        block(wall,charcoal,x+edge*(step-.085)/2,y+.83,inset*1.18,.047,1.02,.068);
        block(wall,charcoal,x,y+.83+edge*.49,inset*1.18,step-.035,.050,.068);
       }
       const screen=new THREE.Mesh(new THREE.PlaneGeometry(step-.13,.93),meshFinish);
       screen.position.set(x,y+.83,inset*1.18);wall.add(screen);
      }
     }
    }
   });
  }
 }
 // Central connection remains provisional; retain the existing collision envelope.
 const heights=[15.7,15.7,4.65,4.65,15.7,15.7];
 const soffit=white.clone();soffit.side=THREE.DoubleSide;
 function ceilingSurface(points){
  const [a,b,c,d]=points.map(([p,y])=>world(p,y));
  const geometry=new THREE.BufferGeometry().setFromPoints([a,b,c,a,c,d]);
  geometry.computeVertexNormals();
  group.add(new THREE.Mesh(geometry,soffit));
 }
 for(const [i,y] of heights.entries()){
  const a=sides[0][i],b=sides[1][i],c=sides[1][i+1],d=sides[0][i+1];
  ceilingSurface([[a,y],[b,y],[c,y],[d,y]]);
  if(i&&heights[i-1]!==y)ceilingSurface([[a,y],[b,y],[b,heights[i-1]],[a,heights[i-1]]]);
  const length=Math.hypot(...sections[i].centre.map((v,j)=>v-sections[i+1].centre[j]));
  const ribs=Math.ceil(length/.82);
  for(let j=0;j<ribs;j++){
   const t=(j+.5)/ribs;
   const mix=(p,q)=>p.map((v,k)=>THREE.MathUtils.lerp(v,q[k],t));
   along(mix(a,d),mix(b,c),(span,width)=>{
    block(span,white,0,y-.16,0,width,.25,.085);
    if(j===Math.floor(ribs/2)){
     for(const x of [-width*.22,width*.22]){
      if(y>10){
       block(span,charcoal,x,y-.92,0,.025,1.55,.025);
       block(span,light,x,y-1.73,0,.32,.16,.32);
      }else block(span,light,x,y-.30,0,width*.30,.05,.10);
     }
    }
   });
  }
 }
 // The café sits against the entrance-side wall, away from the through route.
 along(sides[0][1],sides[0][2],(cafe,width)=>{
  const counterWidth=Math.min(3.75,width-.35);
  block(cafe,tileFinish,0,.64,1.05,counterWidth,.93,.59);
  block(cafe,wood,0,1.13,1.05,counterWidth+.08,.085,.73);
  block(cafe,charcoal,0,2.34,.16,counterWidth,2.50,.085);
  block(cafe,black,0,2.66,.25,1.60,.79,.07);
  for(let i=0;i<11;i++)block(cafe,green,(i-5)*.24,3.43+(i%3)*.06,.27,.15,.29,.12);
 });
 for(const {centre} of [sections[1],sections[3],sections[5]]){
  const fill=new THREE.PointLight(0xfff5e4,36,13,2);
  fill.position.copy(world(centre,3.7));group.add(fill);
 }
}
