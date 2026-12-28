import bpy,sys,numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
s=bpy.context.scene
w=bpy.data.objects['wall.006'];me=w.data
# Triangle import creates separate face islands, including roof cap faces.
# Clamp the *whole* courtyard wall cross-section to the low seat-wall height.
obs=[o for o in bpy.data.collections['Terrain and campus grading'].all_objects if o.type=='MESH'];vs=[];fs=[]
for o in obs:
 k=len(vs);vs.extend(o.matrix_world@v.co for v in o.data.vertices);fs.extend(tuple(k+i for i in p.vertices)for p in o.data.polygons)
terrain=BVHTree.FromPolygons(vs,fs);inv=w.matrix_world.inverted()
changed=0
for v in me.vertices:
 p=w.matrix_world@v.co
 if -172<=p.x<=-124 and 110<=p.y<=149:
  g,*_=terrain.ray_cast(Vector((p.x,p.y,40)),Vector((0,0,-1)),80)
  z=(g.z if g else 0)+.44
  if p.z>z+.002:p.z=z;v.co=inv@p;changed+=1
me.update()
bpy.context.preferences.filepaths.save_version=0;bpy.ops.wm.save_as_mainfile(filepath=bpy.data.filepath,compress=True)
print('Clamped remaining seat-wall cap vertices',changed,flush=True)
# Re-export only the original owner tile, preserving all other verified assets.
file=sys.argv[sys.argv.index('--')+2]
exec(open(file).read().split("manifest={'schema'")[0])
manifest=json.loads((out/'manifest.json').read_text())
c=bpy.data.collections['Map tile -1_0'];names={'asphalt','curb','cycle','grass','lamp','lampglass','leaf','leaf2','mark','paving','steel','trunk','wall'}
obs=[o for o in c.all_objects if o.type=='MESH' and o.name.split('.')[0] in names and o.get('role')!='mapped-context']
entry=next(e for e in manifest['environment'] if e.get('tile')=='-1_0')
entry['boundsBlender']=bounds(obs);entry['levels']['lod1']=export_group(entry['name'],obs,'lod0')
(out/'manifest.json').write_text(json.dumps(manifest,indent=2))
