import * as THREE from 'three';

export const printmakingWorkshopId='way/1254931060';

export function addPrintmakingWorkshop(scene,feature,ground){
 const [southWest,northWest,northEast,southEast]=feature.coords;
 const length=Math.hypot(northEast[0]-southEast[0],northEast[1]-southEast[1]);
 const depth=Math.hypot(northEast[0]-northWest[0],northEast[1]-northWest[1]);
 const group=new THREE.Group();
 group.name='Printmaking Workshop';
 group.position.set((northWest[0]+southEast[0])/2,ground,-(northWest[1]+southEast[1])/2);
 group.rotation.y=Math.atan2(northEast[1]-southEast[1],northEast[0]-southEast[0]);

 const corrugation=document.createElement('canvas');
 corrugation.width=32;corrugation.height=2;
 const ctx=corrugation.getContext('2d');
 const ribs=ctx.createLinearGradient(0,0,32,0);
 for(const [t,color] of [[0,'#2c343c'],[.27,'#3e4952'],[.42,'#4b565f'],[.62,'#353f48'],[1,'#2c343c']])
  ribs.addColorStop(t,color);
 ctx.fillStyle=ribs;ctx.fillRect(0,0,32,2);
 const ribMap=new THREE.CanvasTexture(corrugation);
 ribMap.colorSpace=THREE.SRGBColorSpace;
 ribMap.wrapS=THREE.RepeatWrapping;
 const cladding=new THREE.MeshStandardMaterial({map:ribMap,roughness:.8,side:THREE.DoubleSide});
 const finish=(color,roughness=.85)=>new THREE.MeshStandardMaterial({color,roughness});
 const metal=finish(0x424c54),roof=finish(0x303b47),seam=finish(0x222d37);
 // The photo shows dark blue modules separated by slim frames. Use one
 // textured, instanced module for each position across the three slopes.
 const cells=document.createElement('canvas');
 cells.width=128;cells.height=192;
 const cellContext=cells.getContext('2d');
 cellContext.fillStyle='#404d59';
 cellContext.fillRect(0,0,128,192);
 for(let row=0;row<9;row++)for(let col=0;col<6;col++){
  cellContext.fillStyle=['#182b4b','#1a3055','#1e365a','#1c3150'][(row*7+col*5)%4];
  cellContext.fillRect(3+col*20.4,3+row*20.7,19.5,19.8);
 }
 const cellMap=new THREE.CanvasTexture(cells);
 cellMap.colorSpace=THREE.SRGBColorSpace;
 cellMap.anisotropy=4;
 const solarGlass=new THREE.MeshPhysicalMaterial({
  map:cellMap,roughness:.27,metalness:.22,clearcoat:.6,
 });
 const solarFrame=finish(0x29323e,.55);
 const door=finish(0x8b8e88),frame=finish(0x969b96,.61),trim=finish(0x222b30);
 const glass=new THREE.MeshPhysicalMaterial({color:0x70858b,roughness:.22,metalness:.27,clearcoat:.65});
 const unit=new THREE.BoxGeometry(1,1,1);
 function box(material,x,y,z,w,h,d,parent=group){
  const mesh=new THREE.Mesh(unit,material);
  mesh.position.set(x,y,z);
  mesh.scale.set(w,h,d);
  mesh.castShadow=mesh.receiveShadow=true;
  parent.add(mesh);
  return mesh;
 }
 function wall(points,width,x,z,rotation){
  const shape=new THREE.Shape(points.map(p=>new THREE.Vector2(...p)));
  const geo=new THREE.ShapeGeometry(shape);
  const pos=geo.attributes.position,uv=geo.attributes.uv;
  for(let i=0;i<pos.count;i++)uv.setXY(i,(pos.getX(i)+width/2)/.115,pos.getY(i));
  const mesh=new THREE.Mesh(geo,cladding);
  mesh.position.set(x,0,z);mesh.rotation.y=rotation;
  mesh.castShadow=mesh.receiveShadow=true;
  group.add(mesh);
 }
 const half=length/2,face=depth/2,eaves=2.86,peak=5.16;
 const endOffsets=[2.6,2.1],bay=(length-endOffsets[0]-endOffsets[1])/3;
 const ends=[-half+endOffsets[0],half-endOffsets[1]];
 const profile=[[-half,-.17],[half,-.17],[half,eaves],[ends[1],eaves]];
 for(let i=2;i>=0;i--){
  const left=ends[0]+i*bay;
  profile.push([left+bay,peak],[left,eaves]);
 }
 profile.push([-half,eaves]);
 wall(profile,length,0,face,0);
 wall(profile.map(([x,y])=>[-x,y]),length,0,-face,Math.PI);
 const endWall=[[-face,-.17],[face,-.17],[face,eaves],[-face,eaves]];
 wall(endWall,depth,-half,0,-Math.PI/2);
 wall(endWall,depth,half,0,Math.PI/2);

 for(const [start,end] of [[-half,ends[0]],[ends[1],half]])
  box(roof,(start+end)/2,eaves-.035,0,end-start,.07,depth+.19);
 for(let i=0;i<3;i++){
  const left=ends[0]+i*bay,right=left+bay;
  const panel=new THREE.Group();
  panel.name='Printmaking Workshop · sawtooth roof bay '+(i+1);
  panel.position.set((left+right)/2,(eaves+peak)/2,0);
  panel.rotation.z=Math.atan2(peak-eaves,bay);
  const span=Math.hypot(bay,peak-eaves);
  box(roof,0,0,0,span,.10,depth+.25,panel);
  for(let j=1;j<5;j++)box(seam,(j/5-.5)*span,.057,0,.022,.018,depth+.24,panel);
  for(let j=1;j<8;j++)box(seam,0,.057,(j/8-.5)*depth,span,.018,.024,panel);
  for(const z of [-face-.09,face+.09])box(metal,0,.005,z,span,.12,.08,panel);
  const rows=6,columns=8;
  const rowPitch=(span-.75)/rows,columnPitch=(depth-.72)/columns;
  const modules=new THREE.InstancedMesh(unit,
   [solarFrame,solarFrame,solarGlass,solarFrame,solarFrame,solarFrame],rows*columns);
  modules.name='Printmaking Workshop · photovoltaic modules';
  const module=new THREE.Matrix4().makeScale(rowPitch-.028,.045,columnPitch-.035);
  for(let row=0;row<rows;row++)for(let column=0;column<columns;column++){
   module.setPosition((row+.5-rows/2)*rowPitch,.092,(column+.5-columns/2)*columnPitch);
   modules.setMatrixAt(row*columns+column,module);
  }
  modules.receiveShadow=true;
  panel.add(modules);
  group.add(panel);
  const upstand=[[-face,eaves],[face,eaves],[face,peak],[-face,peak]];
  wall(upstand,depth,right,0,Math.PI/2);
 }

 const doorX=ends[0]+.93;
 box(trim,doorX,1.08,face+.031,1.53,2.20,.07);
 box(door,doorX,1.06,face+.072,1.40,2.12,.06);
 box(trim,doorX+.46,1.04,face+.117,.11,.041,.045);
 const lamp=new THREE.Mesh(new THREE.SphereGeometry(.102,12,8),new THREE.MeshStandardMaterial({
  color:0xf1d88f,emissive:0xc39943,emissiveIntensity:.42,
 }));
 lamp.position.set(doorX-.50,2.46,face+.11);group.add(lamp);

 const first=ends[0]+bay*.67,last=ends[1]-bay*.30;
 box(trim,(first+last)/2,1.71,face+.039,last-first,1.035,.10);
 box(glass,(first+last)/2,1.71,face+.098,last-first-.10,.91,.04);
 for(let i=0;i<=12;i++)box(frame,THREE.MathUtils.lerp(first,last,i/12),1.71,face+.133,.064,.99,.06);
 for(const y of [1.22,2.20])box(frame,(first+last)/2,y,face+.137,last-first+.045,.074,.083);

 for(let i=0;i<=3;i++){
  const x=ends[0]+i*bay-.10;
  box(frame,x,1.25,face+.16,.088,2.50,.095);
  box(frame,x,2.56,face+.20,.42,.25,.24);
 }
 scene.add(group);
}
