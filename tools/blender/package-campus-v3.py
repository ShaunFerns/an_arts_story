"""Lossless transport compression and manifest verification."""
import gzip, pathlib,json,hashlib,sys
d=pathlib.Path(sys.argv[1]);m=json.loads((d/'manifest.json').read_text())
for a in m['assets']+m.get('environment',[]):
 for level in a['levels'].values():
  if '--public-only' in sys.argv and a.get('kind')!='public':continue
  if '--landscape-only' in sys.argv and a['name']!='campus-landscape-v3':continue
  p=d/level['file'];raw=p.read_bytes()
  assert len(raw)==level['bytes'] and hashlib.sha256(raw).hexdigest()==level['sha256']
  g=gzip.compress(raw,compresslevel=9,mtime=0);p.with_suffix('.glb.gz').write_bytes(g)
  level.update(gzipFile=p.name+'.gz',gzipBytes=len(g),gzipSha256=hashlib.sha256(g).hexdigest())
(d/'manifest.json').write_text(json.dumps(m,indent=2))
