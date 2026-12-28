import * as THREE from 'three';
import {styleCommuter} from './commuter-materials.mjs';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {clone as cloneSkinned} from 'three/addons/utils/SkeletonUtils.js';
let cyclingAsset;
export async function loadRiggedCyclist(index=-1,styled=true){
 cyclingAsset??=new GLTFLoader().loadAsync(new URL('../campus-cyclist.glb?v=2',import.meta.url).href);
 const src=await cyclingAsset;return createRiggedCyclist({scene:styled?styleCommuter(cloneSkinned(src.scene),index,false):cloneSkinned(src.scene),animations:src.animations});
}
/** A skinned Blender commuter driven by the existing game's real speed and steer.
 * Clip channels are partitioned so steering never resets the pedalling pose.
 * Model uses metres, Y up, -Z forward, wheel contact at y=0.
 */
export function createRiggedCyclist(gltf){
 const model=gltf.scene, rider=model.getObjectByName('Rider_Skinned');
 const front=model.getObjectByName('FrontWheel'),rear=model.getObjectByName('RearWheel');
 const ride=gltf.animations.find(a=>a.name==='RideCycle');
 const sweep=gltf.animations.find(a=>a.name==='SteerSweep');
 if(!rider||!front||!rear||!ride||!sweep) throw Error('Missing cyclist rig or clips');
 const pedalParts=/^(Crank|Pedal[LR]|Thigh[LR]|Shin[LR]|Foot[LR])\./;
 const steerParts=/^(Steer|UpperArm[LR]|Forearm[LR]|Hand[LR])\./;
 const select=(clip,pattern)=>new THREE.AnimationClip(clip.name+'-runtime',clip.duration,clip.tracks.filter(t=>pattern.test(t.name)));
 const mixer=new THREE.AnimationMixer(model);
 const p=mixer.clipAction(select(ride,pedalParts));const s=mixer.clipAction(select(sweep,steerParts));
 p.play();s.play();p.paused=true;s.paused=true;
 const axle=new THREE.Vector3(0,1,0),wheelQ=new THREE.Quaternion();
 const baseQ=[front.quaternion.clone(),rear.quaternion.clone()];
 const start=ride.tracks[0].times[0],period=ride.duration-start;
 const steerStart=sweep.tracks[0].times[0],steerPeriod=sweep.duration-steerStart;
 let phase=0,spin=0,steerAngle=0,lean=0;
 model.traverse(o=>{if(o.isSkinnedMesh){o.castShadow=true;o.receiveShadow=true;}});
 function animate(dt,speed,steer=0,pedalling=true,firstPerson=false){
   const delta=Math.max(0,Math.min(dt,.1)),v=Math.max(0,speed||0);
   if(pedalling)phase=(phase+v*delta/(2*Math.PI*.345*2))%1;
   spin=(spin-v*delta/.345)%(2*Math.PI);
   steerAngle=THREE.MathUtils.lerp(steerAngle,THREE.MathUtils.clamp(steer,-1,1)*.26,1-Math.exp(-delta*9));
   lean=THREE.MathUtils.lerp(lean,steer*Math.min(v/5,.95)*.14,1-Math.exp(-delta*7));
   const steerPhase=(Math.asin(THREE.MathUtils.clamp(steerAngle/.32,-1,1))/(2*Math.PI)+1)%1;
   p.time=start+phase*period;s.time=steerStart+steerPhase*steerPeriod;
   mixer.update(0);
   // Independent wheel rotation remains correct while coasting or braking.
   wheelQ.setFromAxisAngle(axle,spin);
   front.quaternion.copy(baseQ[0]).multiply(wheelQ);
   rear.quaternion.copy(baseQ[1]).multiply(wheelQ);
   model.rotation.z=lean;rider.visible=!firstPerson;
   model.updateMatrixWorld(true);
 }
 animate(0,0);
 return {model,animate,get state(){return {phase,spin,steerAngle,lean}}};
}

