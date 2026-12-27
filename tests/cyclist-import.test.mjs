import fs from 'node:fs/promises';
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
// The Node tests verify embedded texture payloads; Chromium also decodes them natively.
globalThis.self=globalThis;
globalThis.createImageBitmap=async(blob)=>{
 const a=new Uint8Array(await blob.arrayBuffer());
 if(a[0]!==137||a[1]!==80)throw Error('Expected embedded PNG texture');
 const v=new DataView(a.buffer);return {width:v.getUint32(16),height:v.getUint32(20),close(){}};
};
const data=await fs.readFile(new URL('../geo/assets/campus-cyclist.glb',import.meta.url));
const gltf=await new GLTFLoader().parseAsync(data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength),'');
const names=[],bones=new Map(),skinned=[],triangles=[];
gltf.scene.traverse(o=>{if(o.isBone){names.push(o.name);bones.set(o.name,o)}if(o.isSkinnedMesh){skinned.push(o);triangles.push((o.geometry.index?.count??o.geometry.attributes.position.count)/3)}});
const get=n=>bones.get(n)||bones.get(n.replace(/\./g,''))||[...bones.values()].find(x=>x.name.toLowerCase()===n.replace(/\./g,'').toLowerCase());
const p=n=>get(n).getWorldPosition(new THREE.Vector3());
const textured=skinned.filter(o=>o.material.map&&o.material.normalMap);
if(textured.length<4||textured.some(o=>o.material.map.image.width!==256))throw Error('Missing or invalid embedded fabric textures');
const clips=gltf.animations.map(a=>({name:a.name,duration:a.duration,tracks:a.tracks.length}));
console.log({revision:THREE.REVISION,skinned:skinned.length,bones:names,clips});
if(names.length<20||skinned.length===0||!clips.some(x=>x.name.includes('RideCycle'))||!clips.some(x=>x.name.includes('SteerSweep')))throw Error('Missing skin or animation');
const ride=gltf.animations.find(a=>a.name.includes('RideCycle')),steer=gltf.animations.find(a=>a.name.includes('SteerSweep'));
let mixer=new THREE.AnimationMixer(gltf.scene);let action=mixer.clipAction(ride).play();
let footError=0;
gltf.scene.updateMatrixWorld(true);
const offsets=['L','R'].map(s=>p('Foot.'+s).sub(p('Pedal.'+s)));
for(let i=0;i<32;i++){
 mixer.setTime((i+.001)/32*ride.duration);gltf.scene.updateMatrixWorld(true);
 for(let j=0;j<2;j++){let s=['L','R'][j];let off=p('Foot.'+s).sub(p('Pedal.'+s));footError=Math.max(footError,off.distanceTo(offsets[j]))}
}
mixer.stopAllAction();gltf.scene.updateMatrixWorld(true);
const fork=get('Steer');const handLocal=['L','R'].map(s=>fork.worldToLocal(p('Hand.'+s)));
action=mixer.clipAction(steer).play();
let handError=0;
for(let i=0;i<32;i++){
 mixer.setTime((i+.001)/32*steer.duration);gltf.scene.updateMatrixWorld(true);
 for(let j=0;j<2;j++){let s=['L','R'][j];handError=Math.max(handError,fork.worldToLocal(p('Hand.'+s)).distanceTo(handLocal[j]))}
}
const result={three:THREE.REVISION,loaded:true,texturedPrimitives:textured.length,skinnedPrimitives:skinned.length,bones:names.length,triangles:triangles.reduce((s,n)=>s+n,0),animations:clips,footContactErrorM:footError,handContactErrorM:handError};
console.log(result);await fs.writeFile(new URL('../test-output/three-import-test.json',import.meta.url),JSON.stringify(result,null,2));
if(footError>.025||handError>.025)throw Error('Rider contact drift exceeds 25mm');
