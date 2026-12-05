import * as THREE from 'three';
import {outsideNormal,winding} from './campus.mjs';
import {addBuildingRoof} from './roofs.mjs';

export const cobblestoneId='way/1084218455';
export const cobblestoneHeight=8.35;

export function isSmithfieldCorner(x,n){
 return x>=72&&x<=158&&n>=-605&&n<=-523;
}
export function isSmithfieldBuilding(feature){
 return feature.kind==='building'&&feature.coords.some(p=>isSmithfieldCorner(...p));
}

const finish=(color)=>new THREE.MeshStandardMaterial({color,roughness:.88});
export const cobblestoneWall=finish(0xd0c8b7);
const green=finish(0x24463e),fascia=finish(0x1d352e),rail=finish(0xd3cfc0);
const sash=finish(0x8e8d81),reveal=finish(0x918d80),glass=finish(0x385051);
const iron=finish(0x353633),coping=finish(0xa6a090),brick=finish(0x854d3d);
const lamp=new THREE.MeshStandardMaterial({color:0xfcc46d,emissive:0xba6618,emissiveIntensity:.42});
const box=new THREE.BoxGeometry(1,1,1), globe=new THREE.SphereGeometry(.11,12,8);

function labelMaterial(){
 const canvas=document.createElement('canvas');
 canvas.width=1024;canvas.height=122;
 const ctx=canvas.getContext('2d');
 ctx.strokeStyle='#bba572';ctx.lineWidth=2;ctx.strokeRect(12,10,1000,102);
 ctx.textAlign='center';ctx.textBaseline='middle';
 ctx.font='bold 81px Georgia, serif';
 ctx.fillStyle='#a7472e';ctx.fillText('The Cobblestone',515,68,950);
 ctx.fillStyle='#f6dca3';ctx.fillText('The Cobblestone',510,63,950);
 const map=new THREE.CanvasTexture(canvas);map.colorSpace=THREE.SRGBColorSpace;
 map.anisotropy=4;
 return new THREE.MeshBasicMaterial({map,transparent:true,alphaTest:.1});
}

export function addCobblestone(scene,feature,base){
 const outline=feature.coords;
 const group=new THREE.Group();
 group.name='The Cobblestone · Smithfield exterior';
 scene.add(group);

 function block(parent,w,h,d,x,y,z,material){
  const mesh=new THREE.Mesh(box,material);
  mesh.scale.set(w,h,d);mesh.position.set(x,y,z);parent.add(mesh);
 }
 function face(a,b){
  const [ox,on]=outsideNormal(a,b,winding(outline));
  const wall=new THREE.Group();
  wall.position.set((a[0]+b[0])/2,base,-(a[1]+b[1])/2);
  wall.rotation.y=Math.atan2(ox,-on);
  group.add(wall);
  return wall;
 }
 function window(wall,x,y,w,h,panes){
  block(wall,w+.19,h+.14,.105,x,y,.048,reveal);
  block(wall,w,h,.046,x,y,.114,glass);
  block(wall,w+.22,.10,.24,x,y-h/2-.05,.108,coping);
  for(const s of [-1,1]){
   block(wall,.044,h,.045,x+s*w*.475,y,.151,sash);
   block(wall,w,.051,.043,x,y+s*h*.475,.151,sash);
  }
  block(wall,w,.058,.044,x,y-.02,.151,sash);
  if(panes)for(const col of [-1,1]){
   block(wall,.032,h,.034,x+col*w/6,y,.15,sash);
   block(wall,w,.033,.039,x,y+col*h*.25,.151,sash);
  }
 }
 function sign(wall,x,w){
  block(wall,w,.80,.19,x,3.10,.14,fascia);
  const text=new THREE.Mesh(new THREE.PlaneGeometry(w-.12,.71),labelMaterial());
  text.position.set(x,3.10,.24);text.name='The Cobblestone · painted name';
  wall.add(text);
 }
 const [,northEast,corner,frontWest]=outline;
 const front=face(corner,frontWest),lane=face(northEast,corner);
 const frontWidth=Math.hypot(corner[0]-frontWest[0],corner[1]-frontWest[1]);
 const laneWidth=Math.hypot(northEast[0]-corner[0],northEast[1]-corner[1]);

 block(front,frontWidth,2.77,.16,0,1.385,.083,green);
 sign(front,0,frontWidth);
 for(const x of [-frontWidth*.42,0,frontWidth*.42]){
  block(front,.042,.29,.12,x,3.66,.15,iron);
  const light=new THREE.Mesh(globe,lamp);
  light.position.set(x,3.53,.29);front.add(light);
 }
 window(front,-.26,1.80,frontWidth*.55,1.45,true);
 for(let x=-frontWidth*.31;x<frontWidth*.22;x+=.13)block(front,.026,1.08,.025,x,1.60,.268,rail);
 for(const x of [-frontWidth*.40,frontWidth*.36]){
  block(front,.90,2.02,.08,x,1.05,.207,fascia);
  window(front,x,2.36,.72,.44,true);
 }
 block(front,.17,2.75,.20,frontWidth*.477,1.39,.16,rail);
 for(const x of [-frontWidth*.25,frontWidth*.25]){
  window(front,x,4.87,1.12,1.51,true);
  window(front,x,7.00,.96,1.31,false);
 }
 block(front,frontWidth,.09,.24,0,cobblestoneHeight-.03,.055,coping);

 block(lane,laneWidth*.57,2.73,.14,-laneWidth*.215,1.365,.074,green);
 sign(lane,-laneWidth*.345,laneWidth*.31);
 for(const x of [-laneWidth*.16,-laneWidth*.045,laneWidth*.065]){
  window(lane,x,4.87,.90,1.42,true);
  window(lane,x,7.00,.87,1.27,true);
 }
 block(lane,.77,2.17,.08,-laneWidth*.14,1.10,.16,rail);
 window(lane,-laneWidth*.023,1.57,.82,1.27,true);
 const stack=-laneWidth*.355;
 block(lane,2.46,2.12,.93,stack,8.73,-.48,cobblestoneWall);
 block(lane,2.55,.14,1.04,stack,9.82,-.48,iron);
 block(lane,1.07,.15,.30,-laneWidth*.40,.077,.14,brick);
 block(lane,laneWidth,.09,.24,0,cobblestoneHeight-.03,.055,coping);

 addBuildingRoof(scene,feature,{roof:'hip',eaves:7.66,rise:1.55},base,cobblestoneWall);
 return {id:feature.id,name:feature.name,height:cobblestoneHeight};
}
