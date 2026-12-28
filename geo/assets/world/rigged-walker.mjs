import * as THREE from 'three';
import {styleCommuter} from './commuter-materials.mjs';
import {clone as cloneSkinned} from 'three/addons/utils/SkeletonUtils.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
// Same commuter identity, upright bind and tailored clothing; Blender's
// original armature actions are evaluated from the actual ground movement.
export function createWalkingCommuter(gltf){
 const model=gltf.scene,clips=gltf.animations;
 const idle=clips.find(a=>a.name==='CampusIdle'),walk=clips.find(a=>a.name==='CampusWalk');
 let bones=0,skins=0;model.traverse(o=>{if(o.isBone)bones++;if(o.isSkinnedMesh){skins++;o.frustumCulled=false;o.castShadow=true;o.receiveShadow=true;}});
 if(!idle||!walk||bones<17||skins<3)throw Error('Missing upright commuter rig or animation clips');
 const mixer=new THREE.AnimationMixer(model),a=mixer.clipAction(idle).play(),b=mixer.clipAction(walk).play();
 a.setEffectiveWeight(1);b.setEffectiveWeight(0);let blend=0;
 function animate(dt,speed=0){
  const delta=Math.max(0,Math.min(dt,.2));const moving=speed>.07;
  blend=THREE.MathUtils.lerp(blend,moving?1:0,1-Math.exp(-delta*12));
  a.setEffectiveWeight(1-blend);b.setEffectiveWeight(blend);
  // One stride cycle covers about 1.07 m of forward travel in the authored
  // animation. Scale cadence with actual movement rather than key presses.
  const stride=THREE.MathUtils.lerp(1.07,1.52,THREE.MathUtils.clamp((speed-1.8)/1.7,0,1));
  b.setEffectiveTimeScale(moving?THREE.MathUtils.clamp(speed*walk.duration/stride,.15,2.4):0);
  mixer.update(delta);
  model.updateMatrixWorld(true);
  return {blend,speed,clip:moving?'CampusWalk':'CampusIdle',bones,skins};
 }
 animate(0);return {model,animate};
}
let walkingAsset;
export async function loadWalkingCommuter(index=-1,styled=true){
 walkingAsset??=new GLTFLoader().loadAsync(new URL('../campus-walking-character.glb?v=1',import.meta.url).href);
 const src=await walkingAsset;return createWalkingCommuter({scene:styled?styleCommuter(cloneSkinned(src.scene),index,true):cloneSkinned(src.scene),animations:src.animations});
}
export function createWalker(styled=false){
 const walker=new THREE.Group();walker.name='Upright Blender commuter';walker.visible=false;walker.userData.walkerAsset='loading';
 let controller=null;
 loadWalkingCommuter(-1,styled).then(candidate=>{
  controller=candidate;walker.add(controller.model);walker.userData.walkerAsset='rigged-walker-v1';walker.userData.animation=controller.animate(0);
 }).catch(e=>{walker.userData.walkerAsset='fallback';console.warn('Upright commuter unavailable',e);});
 return {walker,animate:(dt,speed)=>{if(controller)walker.userData.animation=controller.animate(dt,speed);}};
}

