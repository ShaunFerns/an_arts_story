import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {decodeCampusGlb,distanceToBounds,chooseCampusLevel,validCampusManifest} from '../geo/assets/world/blender-campus-logic.mjs';
const base=new URL(process.env.CAMPUS_ASSETS_URL||'../geo/assets/blender-campus/',import.meta.url);
const manifest=JSON.parse(await readFile(new URL('manifest.json',base),'utf8'));
test('valid world manifest and unique OSM IDs',()=>assert.ok(validCampusManifest(manifest)));
test('distance to world bounds and profile hysteresis',()=>{
 const b=[[100,100,0],[150,150,20]];
 assert.equal(distanceToBounds(120,130,b),0);
 assert.equal(distanceToBounds(90,130,b),10);
 assert.equal(chooseCampusLevel(80,'lod0',false).level,'lod0');
 assert.equal(chooseCampusLevel(80,'lod1',false).level,'lod1');
 assert.equal(chooseCampusLevel(200,'lod0',true).unload,true);
});
test('all compressed assets decode and match manifest digest',async()=>{
 assert.equal(manifest.assets.length,18);assert.equal(manifest.environment.length,20);
 for(const a of [...manifest.assets,...manifest.environment])for(const level of Object.values(a.levels)){
  const raw=await readFile(new URL(level.gzipFile,base));
  const b=raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength);
  const bytes=await decodeCampusGlb(b,level.bytes);
  assert.equal(createHash('sha256').update(Buffer.from(bytes)).digest('hex'),level.sha256);
 }
});
test('shared images are present, content-addressed and verified',async()=>{
 assert.ok(manifest.textures?.length>10);
 for(const t of manifest.textures){const raw=await readFile(new URL(t.file,base));assert.equal(raw.byteLength,t.bytes);assert.equal(createHash('sha256').update(raw).digest('hex'),t.sha256);}
});
test('corrupt binary rejected',async()=>assert.rejects(decodeCampusGlb(new ArrayBuffer(24),24)));
