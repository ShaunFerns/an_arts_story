import fs from 'node:fs/promises';import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {createRiggedCyclist} from '../geo/assets/world/rigged-cyclist.mjs';
// The Node tests verify embedded texture payloads; Chromium also decodes them natively.
globalThis.self=globalThis;
globalThis.createImageBitmap=async(blob)=>{
 const a=new Uint8Array(await blob.arrayBuffer());
 if(a[0]!==137||a[1]!==80)throw Error('Expected embedded PNG texture');
 const v=new DataView(a.buffer);return {width:v.getUint32(16),height:v.getUint32(20),close(){}};
};
const d=await fs.readFile(new URL('../geo/assets/campus-cyclist.glb',import.meta.url));
const g=await new GLTFLoader().parseAsync(d.buffer.slice(d.byteOffset,d.byteOffset+d.byteLength),'');
const r=createRiggedCyclist(g);const m=r.model;
const bone=n=>m.getObjectByName(n);
const p=n=>bone(n).getWorldPosition(new THREE.Vector3());
const footOffsets=['L','R'].map(s=>m.worldToLocal(p('Foot'+s)).sub(m.worldToLocal(p('Pedal'+s))));
const handOffsets=['L','R'].map(s=>bone('Steer').worldToLocal(p('Hand'+s)));
let maxFoot=0,maxHand=0;
for(let i=0;i<240;i++){r.animate(1/60,4,Math.sin(i/30),true,false);
 for(let j=0;j<2;j++){const s=['L','R'][j];maxFoot=Math.max(maxFoot,m.worldToLocal(p('Foot'+s)).sub(m.worldToLocal(p('Pedal'+s))).distanceTo(footOffsets[j]));maxHand=Math.max(maxHand,bone('Steer').worldToLocal(p('Hand'+s)).distanceTo(handOffsets[j]));}
}
const pre=r.state;
for(let i=0;i<60;i++)r.animate(1/60,3,0,false,true);
const post=r.state;
if(maxFoot>.025||maxHand>.025||pre.phase!==post.phase||pre.spin===post.spin||bone('Rider_Skinned').visible)throw Error('Runtime invariant failed '+JSON.stringify({maxFoot,maxHand,pre,post}));
r.animate(1/60,0,0,false,false);
if(!bone('Rider_Skinned').visible)throw Error('Third person rider not visible');
console.log({maxFootErrorM:maxFoot,maxHandErrorM:maxHand,coasting:true,firstPerson:true,simultaneousSteerAndPedal:true});
await fs.writeFile(new URL('../test-output/runtime-test.json',import.meta.url),JSON.stringify({maxFootErrorM:maxFoot,maxHandErrorM:maxHand,coasting:true,firstPerson:true,simultaneousSteerAndPedal:true},null,2));
