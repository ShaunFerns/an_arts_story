"""Export named assets from Blender into optimised world-coordinate glTF.
Usage: blender -b MASTER.blend --python export-campus.py -- OUT_DIR [--context]
The authoring file is never overwritten. Retains the Three.js metre origin.
"""
import bpy, bmesh, sys, json, re, hashlib, struct, time
from pathlib import Path
from mathutils import Vector
args=sys.argv[sys.argv.index('--')+1:]
out=Path(args[0]).resolve();out.mkdir(parents=True,exist_ok=True)
scene=bpy.context.scene
assets=[o for o in scene.objects if o.get('role')=='authored-building']
assert len(assets)==18
def slug(s):return re.sub(r'[^a-z0-9]+','-',s.lower()).strip('-')
def bounds(obs):
 pts=[o.matrix_world@o.data.vertices[i].co for o in obs for i in {v for p in o.data.polygons for v in p.vertices}]
 return [[round(min(v[i] for v in pts),4) for i in range(3)],[round(max(v[i] for v in pts),4) for i in range(3)]]
def number(p):return sum(max(0,len(q.vertices)-2) for q in p.data.polygons)
def stats(path):
 with path.open('rb') as f:
  magic,ver,total=struct.unpack('<4sII',f.read(12));assert magic==b'glTF' and ver==2 and total==path.stat().st_size
  size,kind=struct.unpack('<II',f.read(8));assert kind==0x4e4f534a;d=json.loads(f.read(size))
 primitives=[p for m in d.get('meshes',[]) for p in m['primitives']]
 return {'bytes':path.stat().st_size,'drawPrimitives':len(primitives),'triangles':sum(d['accessors'][p['indices']]['count']//3 if 'indices'in p else d['accessors'][p['attributes']['POSITION']]['count']//3 for p in primitives),'textures':len(d.get('textures',[])),'sha256':hashlib.sha256(path.read_bytes()).hexdigest()}
scratch=bpy.data.collections.new('TEMP | Realtime export');scene.collection.children.link(scratch)
def clean_mesh(o):
 m=o.data.copy();c=bpy.data.objects.new(o.name,m);scratch.objects.link(c);c.matrix_world=o.matrix_world.copy()
 # Keep imported custom normals, original textures and both UV sets.
 # Align UV layer names so a joint mesh can carry per-surface metre UVs.
 if not m.uv_layers: m.uv_layers.new(name='UVMap')
 return c
def export_group(label,obs,level):
 bpy.ops.object.select_all(action='DESELECT')
 keep=[]
 for o in obs:
  if not o.type=='MESH' or not len(o.data.polygons):continue
  if level=='lod1':
   if 'connected ground floor' in o.name or o.name.startswith('Campus façade steel|'):continue
   # Only sub-6cm details distant enough to be sub-pixel. Preserve long trim,
   # door frames, glazing and every silhouette, avoid changing street geometry.
   dims=sorted(o.dimensions)
   if dims[2]<.06 or (dims[0]<.10 and dims[1]<.14 and dims[2]<2.5 and 'Entrance' not in o.name):continue
  keep.append(o)
 if not keep:raise RuntimeError('Empty '+label)
 copies=[clean_mesh(o) for o in keep]
 if level=='lod1':
  # Far-detail removal only, preserving original authored stone panels.
  for c in copies:
   if not c.name.startswith('CQ | reconstituted'):continue
   bm=bmesh.new();bm.from_mesh(c.data)
   drop=[p for p in bm.faces if p.material_index==1]
   if drop:bmesh.ops.delete(bm,geom=drop,context='FACES')
   bm.to_mesh(c.data);bm.free();c.data.update()
 if label in ('east-quad-public-realm','campus-public-realm'):
  # Source vegetation was baked from individual instances. Reduce only distant
  # tiny leaf and twig islands while retaining the main branches and structural
  # pieces. The editable Blender master is never touched.
  for c in copies:
   nm=c.name.lower(); foliage='foliage' in nm or 'ivy' in nm;branch='trunks and branches' in nm
   if not (foliage or branch) or len(c.data.polygons)<300:continue
   bm=bmesh.new();bm.from_mesh(c.data);bm.verts.ensure_lookup_table()
   seen=set();drop=[];j=0
   for v in bm.verts:
    if v in seen:continue
    stack=[v];seen.add(v);component=[]
    while stack:
     a=stack.pop();component.append(a)
     for edge in a.link_edges:
      b=edge.other_vert(a)
      if b not in seen:seen.add(b);stack.append(b)
    if not component:continue
    span=max(max(v.co[i] for v in component)-min(v.co[i] for v in component) for i in range(3))
    retain=(j%5==0 if foliage else (span>.55 or j%5==0));j+=1
    if not retain:drop.extend(component)
    elif foliage and span<.65:
     center=sum((v.co for v in component),Vector((0,0,0)))/len(component)
     for v in component:v.co=center+(v.co-center)*1.28
   if drop:bmesh.ops.delete(bm,geom=drop,context='VERTS')
   bm.to_mesh(c.data);bm.free();c.data.update()
 for c in copies:c.select_set(True)
 bpy.context.view_layer.objects.active=copies[0]
 if len(copies)>1:bpy.ops.object.join()
 c=bpy.context.view_layer.objects.active;c.name=label
 # Merge draw calls by joining; glTF retains one primitive per material.
 # Do not destructive-decimate UVs or window geometry.
 bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
 path=out/(label+'.glb')
 bpy.ops.export_scene.gltf(filepath=str(path),export_format='GLB',use_selection=True,export_yup=True,export_extras=False,export_cameras=False,export_lights=False,export_animations=False,export_attributes=False,export_image_format='AUTO',export_materials='EXPORT')
 st=stats(path);st['sourceObjects']=len(keep);st['sourceTriangles']=sum(number(o) for o in keep)
 bpy.data.objects.remove(c,do_unlink=True)
 for m in list(bpy.data.meshes):
  if not m.users:bpy.data.meshes.remove(m)
 assert st['triangles']>0
 return {'file':path.name,**st}
manifest={'schema':1,'origin':'Rathdown House / original projected metres','coordinates':'glTF: X east, Y elevation, Z south','collision':'Use original game OSM/entrance-aware collision world; never use asset bounds as solid collision','assets':[]}
if '--lod1-only' in args or '--public-only' in args or '--landscape-only' in args:
 manifest=json.loads((out/'manifest.json').read_text())
for a in ([] if ('--public-only' in args or '--landscape-only' in args) else sorted(assets,key=lambda o:o.get('assetName'))):
 name=a.get('assetName');osm=a.get('osmId');obs=[o for o in a.children_recursive if o.type=='MESH']
 print('ASSET',name,osm,len(obs),flush=True)
 entry=next((x for x in manifest['assets'] if x['id']==osm),None) or {'name':name,'id':osm,'boundsBlender':bounds(obs),'levels':{}}
 for level in (['lod1'] if '--lod1-only' in args else ['lod0','lod1']):
  entry['levels'][level]=export_group(slug(name)+'-'+level,obs,level)
 if entry not in manifest['assets']:manifest['assets'].append(entry)
 (out/'manifest.json').write_text(json.dumps(manifest,indent=2))
if '--context' in args:
 manifest['context']=[]
 for c in bpy.data.collections:
  if not c.name.startswith('Map tile '):continue
  obs=[o for o in c.all_objects if o.type=='MESH'];name=slug(c.name)
  if not obs:continue
  manifest['context'].append({'name':c.name,'boundsBlender':bounds(obs),'level':export_group(name,obs,'lod0')})
 (out/'manifest.json').write_text(json.dumps(manifest,indent=2))
# Recovered real-world surfaces, separated by original spatial owner tile.
if '--landscape-only' in args:manifest['environment']=[e for e in manifest['environment'] if e['name']!='campus-landscape-v4']
elif '--public-only' not in args:manifest['environment']=[]
else:manifest['environment']=[e for e in manifest['environment'] if e['name'] not in ['east-quad-public-realm','campus-public-realm','campus-landscape-v4']]
def env(label,kind,obs,**extra):
 if not obs:return
 spec=export_group(label,obs,'lod0')
 manifest['environment'].append({'name':label,'kind':kind,'boundsBlender':bounds(obs),'levels':{'lod1':spec},**extra})
 (out/'manifest.json').write_text(json.dumps(manifest,indent=2))
for collection,label,kind in [('Terrain and campus grading','campus-terrain','terrain'),('Authored landmarks and landscaping','east-quad-public-realm','public'),('Recovered campus public realm','campus-public-realm','public'),('V3 | Central Quad landscape and campus planting','campus-landscape-v4','public')]:
 if '--landscape-only' in args and label!='campus-landscape-v4':continue
 if '--public-only' in args and kind!='public':continue
 c=bpy.data.collections[collection];env(label,kind,[o for o in c.all_objects if o.type=='MESH'])
for c in ([] if ('--public-only' in args or '--landscape-only' in args) else sorted(bpy.data.collections,key=lambda c:c.name)):
 if not c.name.startswith('Map tile '):continue
 names={'asphalt','curb','cycle','grass','lamp','lampglass','leaf','leaf2','mark','paving','steel','trunk','wall'}
 obs=[o for o in c.all_objects if o.type=='MESH' and o.name.split('.')[0] in names and o.get('role')!='mapped-context']
 key=c.name.removeprefix('Map tile ')
 label='surface-'+key.replace('-','m').replace('_','-')
 env(label,'tile',obs,tile=key,replace=[o.name.split('.')[0] for o in obs])
print('EXPORT_COMPLETE',len(manifest['assets']),len(manifest['environment']),flush=True)
