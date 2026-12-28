"""Replace only the final screenshot-reviewed materials in packaged GLBs.
Rebuild is byte-preserving for every geometry/accessor/buffer."""
import sys,pathlib,struct,hashlib,gzip,json,io
from PIL import Image
d=pathlib.Path(sys.argv[1]);source=pathlib.Path(sys.argv[2]);td=d/'textures';m=json.loads((d/'manifest.json').read_text())
imgnames={'V4 | fine granite 600x300 flags':('granite.png','jpg'),'V4 | fine granite 600x300 flags normal':('granite-normal.png','png'),'V4 | historic limestone ashlar':('historic.png','jpg'),'V4 | historic limestone ashlar normal':('historic-normal.png','png')}
replacements={};newfiles=[]
for name,(f,ext) in imgnames.items():
 data=(source/f).read_bytes()
 if ext=='jpg':
  im=Image.open(io.BytesIO(data)).convert('RGB');q=io.BytesIO();im.save(q,format='JPEG',quality=86,subsampling=0,optimize=True);data=q.getvalue()
 h=hashlib.sha256(data).hexdigest();fname=h[:24]+'.'+ext;(td/fname).write_bytes(data);replacements[name]={'file':'textures/'+fname,'bytes':len(data),'sha256':h};newfiles.append(fname)
changed=[];old=set()
for a in m['assets']+m['environment']:
 for l in a['levels'].values():
  p=d/l['file'];raw=p.read_bytes();n=struct.unpack_from('<I',raw,12)[0];j=json.loads(raw[20:20+n]);dirty=False
  for im in j.get('images',[]):
   if im.get('name') in replacements:old.add(im['uri']);im['uri']=replacements[im['name']]['file'];dirty=True
  for mat in j.get('materials',[]):
   if mat.get('name','').startswith(('Surface 8eaa76','V3 | lawn')) and 'normalTexture' in mat:mat['normalTexture']['scale']=.15;dirty=True
  if not dirty:continue
  payload=json.dumps(j,separators=(',',':'),ensure_ascii=False).encode();payload+=b' '*((-len(payload))%4);body=struct.pack('<II',len(payload),0x4e4f534a)+payload+raw[20+n:];raw=struct.pack('<4sII',b'glTF',2,12+len(body))+body;p.write_bytes(raw)
  z=gzip.compress(raw,compresslevel=7,mtime=0);p.with_suffix('.glb.gz').write_bytes(z);l.update(bytes=len(raw),sha256=hashlib.sha256(raw).hexdigest(),gzipBytes=len(z),gzipSha256=hashlib.sha256(z).hexdigest());changed.append(l['gzipFile'])
m['textures']=[t for t in m['textures'] if t['file']not in old]+list(replacements.values());m['textures'].sort(key=lambda t:t['file']);m['release']='4.0';(d/'manifest.json').write_text(json.dumps(m,indent=2))
for f in old:(d/f).unlink()
pathlib.Path('work/final-package-change.json').write_text(json.dumps({'packages':changed,'textures':newfiles,'removed':list(old)}))
print('Updated',len(changed),'GLBs,',len(newfiles),'shared textures. Geometry unchanged.')
