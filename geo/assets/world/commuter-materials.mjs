import * as THREE from 'three';
// Original Blender fabrics are baked dark. Reuse their actual woven texture
// detail, normalized as a tint-neutral fabric, and retain every normal map.
// This prevents the double-dark albedo tint seen in the browser.
const woven=new WeakMap();
function fabric(map){
 if(!map?.image||typeof document==='undefined')return null;
 const key=map.source?.data||map.image;if(woven.has(key))return woven.get(key);
 try{
  const c=document.createElement('canvas'),source=map.image;c.width=Math.min(512,source.width||256);c.height=Math.min(512,source.height||256);
  const ctx=c.getContext('2d',{willReadFrequently:true});ctx.drawImage(source,0,0,c.width,c.height);const data=ctx.getImageData(0,0,c.width,c.height),a=data.data;let mean=0;
  for(let i=0;i<a.length;i+=4)mean+=a[i]*.2126+a[i+1]*.7152+a[i+2]*.0722;
  mean/=a.length/4;for(let i=0;i<a.length;i+=4){const v=a[i]*.2126+a[i+1]*.7152+a[i+2]*.0722,q=Math.max(177,Math.min(247,220+(v-mean)*2.4));a[i]=a[i+1]=a[i+2]=q;}
  ctx.putImageData(data,0,0);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.flipY=map.flipY;t.wrapS=map.wrapS;t.wrapT=map.wrapT;t.channel=map.channel;t.repeat.copy(map.repeat);t.offset.copy(map.offset);t.anisotropy=2;t.needsUpdate=true;woven.set(key,t);return t;
 }catch{return null;}
}
const tops=[0x71928b,0x597c9b,0xac5964,0xb59662,0x6a8b66,0x847b99,0xb7b4a1,0x666d77,0x8c7767,0x9c7061,0x4f7285];
const pants=[0x5c6473,0x566a7b,0x68665c,0x51555d,0x656e6c,0x596777];
export function styleCommuter(model,index=-1,walking=false){
 const seen=new Map(),top=index<0?0x71928b:tops[index%tops.length],trouser=index<0?0x596473:pants[index%pants.length],pack=index<0?0x987750:[0x987750,0x68696e,0x5e756b,0x846e78,0xb19b74][index%5];
 model.traverse(o=>{if(!o.isMesh)return;const old=Array.isArray(o.material)?o.material:[o.material];
  const next=old.map(m=>{
   if(!m)return m;if(seen.has(m))return seen.get(m);
   let color=null,textured=false,hide=false;
   if(/Pine green shell/i.test(m.name)){color=top;textured=true;}
   else if(/Dark slate trousers/i.test(m.name)){color=trouser;textured=true;}
   else if(/Backpack ochre/i.test(m.name)){color=pack;textured=true;}
   else if(/Jacket seam/i.test(m.name))color=new THREE.Color(top).multiplyScalar(.52);
   else if(/Trouser seam/i.test(m.name))color=new THREE.Color(trouser).multiplyScalar(.58);
   else if(walking&&index>=0&&index%5!==0&&/Helmet sandstone|Helmet vents/i.test(m.name))hide=true;
   if(color===null&&!hide){seen.set(m,m);return m;}
   const copy=m.clone();if(hide)copy.visible=false;
   if(color!==null){copy.color.set(color);if(textured&&m.map){const t=fabric(m.map);if(t){copy.map=t;copy.roughness=.84;copy.metalness=0;}}copy.needsUpdate=true;}
   seen.set(m,copy);return copy;
  });
  o.material=Array.isArray(o.material)?next:next[0];
 });return model;
}
