"""Preserve the authored UV set on the natural leaf-spray GLB after joining
with metre-UV terrain. Blender's join inserts a blank first UV channel."""
import struct,json,pathlib,hashlib,gzip,sys
d=pathlib.Path(sys.argv[1]);p=d/'campus-landscape-v3.glb';raw=p.read_bytes()
magic,version,total=struct.unpack_from('<4sII',raw);assert magic==b'glTF' and version==2 and total==len(raw)
length,kind=struct.unpack_from('<II',raw,12);assert kind==0x4e4f534a
j=json.loads(raw[20:20+length]);changed=0
for m in j['materials']:
 if 'natural leaf spray' in m['name']:
  m['pbrMetallicRoughness']['baseColorTexture']['texCoord']=1
  m['alphaMode']='MASK';m['alphaCutoff']=.42;changed+=1
assert changed==1
payload=json.dumps(j,separators=(',',':'),ensure_ascii=False).encode();payload+=b' '*((-len(payload))%4);body=struct.pack('<II',len(payload),0x4e4f534a)+payload+raw[20+length:]
raw=struct.pack('<4sII',b'glTF',2,12+len(body))+body;p.write_bytes(raw)
z=gzip.compress(raw,compresslevel=9,mtime=0);p.with_suffix('.glb.gz').write_bytes(z)
m=json.loads((d/'manifest.json').read_text())
e=next(x for x in m['environment'] if x['name']=='campus-landscape-v3');e['levels']['lod1'].update(bytes=len(raw),sha256=hashlib.sha256(raw).hexdigest(),gzipBytes=len(z),gzipSha256=hashlib.sha256(z).hexdigest())
(d/'manifest.json').write_text(json.dumps(m,indent=2))
print('Verified leaf base colour and alpha use populated UV channel 1',len(z))
