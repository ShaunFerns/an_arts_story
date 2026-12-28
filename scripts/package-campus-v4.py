"""Optimise generated GLBs by externalising identical images once and fixing
the UV channel on joined foliage. Full resolution stays in the Blender master.
No third party images are fetched; all images are from the authoring file."""
import gzip,pathlib,json,hashlib,sys,struct,io
from PIL import Image
d=pathlib.Path(sys.argv[1]);m=json.loads((d/'manifest.json').read_text());td=d/'textures';td.mkdir(exist_ok=True)
only=sys.argv[2] if len(sys.argv)>2 else None
textures={t['file'].split('/')[-1]:t for t in m.get('textures',[])} if only else {};cache={}
for a in m['assets']+m.get('environment',[]):
 for level in a['levels'].values():
  if only and level['file']!=only:continue
  p=d/level['file'];raw=p.read_bytes()
  magic,ver,total=struct.unpack_from('<4sII',raw);assert magic==b'glTF' and ver==2 and total==len(raw)
  n,kind=struct.unpack_from('<II',raw,12);assert kind==0x4e4f534a
  j=json.loads(raw[20:20+n]);bl,bt=struct.unpack_from('<II',raw,20+n);assert bt==0x004e4942
  binary=raw[28+n:28+n+bl]
  # Check that the selected UV channel actually contains nonzero coordinates.
  for i,mat in enumerate(j.get('materials',[])):
   if 'natural leaf spray' not in mat.get('name',''):continue
   for mesh in j['meshes']:
    for prim in mesh['primitives']:
     if prim.get('material')!=i:continue
     uv=[]
     for k,v in prim['attributes'].items():
      if not k.startswith('TEXCOORD_'):continue
      acc=j['accessors'][v];mn=acc.get('min');mx=acc.get('max')
      if mn is None:
       bv=j['bufferViews'][acc['bufferView']];off=bv.get('byteOffset',0)+acc.get('byteOffset',0);stride=bv.get('byteStride',8)
       vals=[struct.unpack_from('<ff',binary,off+q*stride) for q in range(min(acc['count'],100))]
       mn=[min(q[z] for q in vals) for z in range(2)];mx=[max(q[z] for q in vals) for z in range(2)]
      if all(mx[z]-mn[z]>.2 for z in range(2)):uv.append(int(k[-1]))
     assert uv,('no occupied foliage UV',p.name)
     mat['pbrMetallicRoughness']['baseColorTexture']['texCoord']=uv[0];mat['alphaMode']='MASK';mat['alphaCutoff']=.39
  # Only image-only bufferViews are removed. Keep accessors, indices, and
  # animations unchanged and use the exact same texture image across all LODs.
  views=j.get('bufferViews',[]);remove=set()
  normal_indices={mat['normalTexture']['index'] for mat in j.get('materials',[]) if 'normalTexture'in mat}
  normal_sources={j['textures'][i]['source'] for i in normal_indices}
  for i,im in enumerate(j.get('images',[])):
   if 'bufferView'not in im:continue
   bi=im.pop('bufferView');view=views[bi];start=view.get('byteOffset',0);data=binary[start:start+view['byteLength']];remove.add(bi)
   digest=hashlib.sha256(data).hexdigest();key=digest+str(i in normal_sources)
   if key not in cache:
    # Preserve all transparency, text/signage and normal maps. Original high
    # frequency tiling albedo is losslessly separate in Blender, JPEG here.
    src=Image.open(io.BytesIO(data));name=im.get('name','')
    if name.startswith('V4 |') and i not in normal_sources and src.mode in ('RGB','RGBA') and (src.mode=='RGB' or src.getextrema()[3]==(255,255)):
     q=io.BytesIO();src.convert('RGB').save(q,format='JPEG',quality=86,subsampling=0,optimize=True);data=q.getvalue();ext='jpg'
    else:ext='jpg' if im.get('mimeType')=='image/jpeg' else 'png'
    h=hashlib.sha256(data).hexdigest();fname=h[:24]+'.'+ext;(td/fname).write_bytes(data)
    cache[key]=fname;textures[fname]={'file':'textures/'+fname,'bytes':len(data),'sha256':h}
   im['uri']='textures/'+cache[key];im.pop('mimeType',None)
  # Repack the buffer without duplicated image sections, using remapped
  # bufferView indices and four-byte alignment.
  used={acc['bufferView'] for acc in j['accessors'] if 'bufferView'in acc};assert not (used&remove)
  buf=bytearray();new=[];remap={}
  for k,v in enumerate(views):
   if k in remove:continue
   off=v.get('byteOffset',0);old=bytes(binary[off:off+v['byteLength']]);buf.extend(b'\0'*((-len(buf))%4));v['byteOffset']=len(buf);buf.extend(old);remap[k]=len(new);new.append(v)
  for acc in j['accessors']:
   if 'bufferView'in acc:acc['bufferView']=remap[acc['bufferView']]
   if 'sparse'in acc:raise RuntimeError('Unexpected sparse accessors')
  j['bufferViews']=new;buf.extend(b'\0'*((-len(buf))%4));j['buffers'][0]['byteLength']=len(buf)
  payload=json.dumps(j,separators=(',',':'),ensure_ascii=False).encode();payload+=b' '*((-len(payload))%4)
  body=struct.pack('<II',len(payload),0x4e4f534a)+payload+struct.pack('<II',len(buf),0x004e4942)+buf
  raw=struct.pack('<4sII',b'glTF',2,12+len(body))+body;p.write_bytes(raw)
  z=gzip.compress(raw,compresslevel=7,mtime=0);p.with_suffix('.glb.gz').write_bytes(z)
  level.update(bytes=len(raw),sha256=hashlib.sha256(raw).hexdigest(),gzipFile=p.name+'.gz',gzipBytes=len(z),gzipSha256=hashlib.sha256(z).hexdigest())
m['release']='4.0';m['textures']=sorted(textures.values(),key=lambda x:x['file']);(d/'manifest.json').write_text(json.dumps(m,indent=2))
print('PACKAGES',sum(len(a['levels']) for a in m['assets']+m['environment']),'shared textures',len(textures),'network MiB',round((sum(l['gzipBytes'] for a in m['assets']+m['environment'] for l in a['levels'].values())+sum(t['bytes'] for t in textures.values()))/2**20,2))
