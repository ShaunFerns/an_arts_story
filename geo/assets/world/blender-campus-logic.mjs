// Pure logic shared by runtime and Node tests.
const validBounds=b=>Array.isArray(b)&&b.length===2&&b.every(p=>p.length===3&&p.every(Number.isFinite))&&b[0].every((v,i)=>v<=b[1][i]);
const validSpec=x=>x&&/^[a-z0-9-]+\.glb\.gz$/.test(x.gzipFile)&&Number.isSafeInteger(x.bytes)&&x.bytes>20&&x.bytes<65000000&&/^[a-f0-9]{64}$/.test(x.sha256);
export function validCampusManifest(m){
 return m?.schema===1&&(!m.environment||Array.isArray(m.environment)&&m.environment.every(e=>typeof e.name==='string'&&validBounds(e.boundsBlender)&&validSpec(e.levels?.lod1)&&['terrain','public','tile'].includes(e.kind)&&(e.kind!=='tile'||/^-?\d+_-?\d+$/.test(e.tile)&&Array.isArray(e.replace))))&&Array.isArray(m.assets)&&m.assets.length>0&&new Set(m.assets.map(a=>a.id)).size===m.assets.length&&m.assets.every(a=>typeof a.name==='string'&&/^way\/\d+$/.test(a.id)&&Array.isArray(a.boundsBlender)&&a.boundsBlender.length===2&&a.boundsBlender.every(b=>b.length===3&&b.every(Number.isFinite))&&['lod0','lod1'].every(l=>{const x=a.levels?.[l];return x&&/^[a-z0-9-]+\.glb\.gz$/.test(x.gzipFile)&&Number.isSafeInteger(x.bytes)&&x.bytes>20&&x.bytes<35000000;}));
}
export function distanceToBounds(x,n,[[x0,n0],[x1,n1]]){
 return Math.hypot(Math.max(x0-x,0,x-x1),Math.max(n0-n,0,n-n1));
}
export function chooseCampusLevel(distance,current,mobile){
 const near=mobile?32:75,far=mobile?55:110;
 return {level:distance<(current==='lod0'?far:near)?'lod0':'lod1',visible:distance<(mobile?280:365),unload:distance>180};
}
export async function decodeCampusGlb(raw,expectedBytes){
 let data=raw,magic=new Uint8Array(raw,0,Math.min(4,raw.byteLength));
 if(magic[0]===31&&magic[1]===139){
  if(typeof DecompressionStream!=='function')throw Error('Gzip decompression unavailable');
  data=await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
 }
 if(data.byteLength!==expectedBytes||data.byteLength<20)throw Error('Asset length mismatch');
 const h=new DataView(data);if(h.getUint32(0,true)!==0x46546c67||h.getUint32(4,true)!==2||h.getUint32(8,true)!==data.byteLength)throw Error('Invalid GLB');
 return data;
}
