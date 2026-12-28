import bpy,sys,json,math
from pathlib import Path
from mathutils import Vector
p=Path(sys.argv[sys.argv.index('--')+1]);m=json.loads((p/'manifest.json').read_text())
results=[]
for a in m['assets']:
 if a['name'] not in {'East Quad','Central Quad','Academic Hub and Library'}:continue
 for level,spec in a['levels'].items():
  bpy.ops.wm.read_factory_settings(use_empty=True)
  bpy.ops.import_scene.gltf(filepath=str(p/spec['file']))
  pts=[o.matrix_world@Vector(v) for o in bpy.context.scene.objects if o.type=='MESH' for v in o.bound_box]
  actual=[[min(v[i] for v in pts) for i in range(3)],[max(v[i] for v in pts) for i in range(3)]]
  err=max(abs(actual[j][i]-a['boundsBlender'][j][i]) for j in range(2) for i in range(3))
  assert err<1.5,(a['name'],level,actual,a['boundsBlender'])
  results.append({'name':a['name'],'level':level,'maxBoundsDeltaMetres':round(err,5),'meshes':sum(o.type=='MESH' for o in bpy.context.scene.objects)})
print('VERIFIED',json.dumps(results),flush=True)
(p/'import-verification.json').write_text(json.dumps(results,indent=2))
