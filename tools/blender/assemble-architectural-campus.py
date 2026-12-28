"""Reconstruct the native authoring scene from the historical game geometry acquisition."""
import bpy, bmesh, json, math, sys
from pathlib import Path
from mathutils import Vector
src,out=(Path(p).resolve() for p in sys.argv[sys.argv.index('--')+1:])
out.mkdir(parents=True,exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(src))
scene=bpy.context.scene
scene.unit_settings.system='METRIC';scene.unit_settings.scale_length=1
root=next(o for o in scene.objects if o.name.startswith('Grangegorman | game environment'))
def collection(name,parent):
 c=bpy.data.collections.new(name);parent.children.link(c);return c
campus=collection('01 | Grangegorman architectural world',scene.collection)
def transfer(o,c):
 for old in list(o.users_collection):old.objects.unlink(o)
 c.objects.link(o)
def descend(node,col):
 transfer(node,col)
 for ch in list(node.children):
  if ch.type=='EMPTY' and ch.children:
   sub=collection(ch.name,col);descend(ch,sub)
   if ch.get('role')=='authored-building':
    sub.name='Asset | '+ch.get('assetName',ch.name)
    sub['osmId']=ch.get('osmId','')
    sub['Source']='Recovered December 2026 architectural geometry; visual estimates'
    if hasattr(sub,'asset_mark'):
     sub.asset_mark()
     sub.asset_data.description='Editable campus building geometry, original position in metre coordinates; not BIM.'
    ch.empty_display_size=2;ch.empty_display_type='CUBE'
  else:descend(ch,col)
descend(root,campus)
for c in list(bpy.data.collections):
 if c!=campus and not c.objects and not c.children:bpy.data.collections.remove(c)
bpy.context.view_layer.update()
for ob in campus.all_objects:
 if ob.type=='MESH' and ob.name.startswith('Base terrain'):
  bm=bmesh.new();bm.from_mesh(ob.data);bmesh.ops.delete(bm,geom=[v for v in bm.verts if not v.link_faces],context='VERTS');bm.to_mesh(ob.data);bm.free();ob.data.update()
authored=[o for o in campus.all_objects if o.get('role')=='authored-building']
context=[o for o in campus.all_objects if o.get('role')=='mapped-context']
assert len(authored)==18 and len(context)==2146,(len(authored),len(context))
matids=set()
for a in authored:
 # Each collection is an asset with an insertion origin at the building's pivot.
 col=a.users_collection[0];col.instance_offset=a.matrix_world.translation
 for o in a.children_recursive:
  if o.type!='MESH': continue
  source_name=o.get('source','')
  if source_name and (source_name.startswith('MissionDoor') or 'mesh ' in o.name):
   name=source_name.replace('MissionDoor-','Entrance | ').replace(' · ',' | ')
   o.name=name[:60]
  for mat in o.data.materials:
   if mat:matids.add(mat)
# Native PBR roughness and subtle microstructure on original masonry/roof textures.
bump_count=coat_count=0
for mat in matids:
 if not mat.use_nodes:continue
 nodes=mat.node_tree.nodes;links=mat.node_tree.links
 bs=next((n for n in nodes if n.type=='BSDF_PRINCIPLED'),None)
 if not bs:continue
 rough=bs.inputs['Roughness'];color=bs.inputs['Base Color'];rgba=color.default_value
 if (not rough.is_linked and rough.default_value>=.68 and color.is_linked
     and not bs.inputs['Normal'].is_linked and bs.inputs['Alpha'].default_value>.99
     and not bs.inputs['Alpha'].is_linked):
  tex=color.links[0].from_node
  if tex.type=='TEX_IMAGE':
   bump=nodes.new('ShaderNodeBump');bump.label='Architectural surface micro-relief'
   bump.inputs['Strength'].default_value=.18;bump.inputs['Distance'].default_value=.018
   bump.location=(-125,-220)
   links.new(tex.outputs['Color'],bump.inputs['Height']);links.new(bump.outputs['Normal'],bs.inputs['Normal'])
   bump_count+=1
 if (not rough.is_linked and rough.default_value<=.48 and not color.is_linked and rgba[2]>rgba[0]*1.12 and rgba[2]>.055 and rgba[2]>rgba[1]*.92):
  bs.inputs['Coat Weight'].default_value=.18;bs.inputs['Coat Roughness'].default_value=.18
  coat_count+=1
overlay_count=0
for o in campus.all_objects:
 if o.type!='MESH':continue
 n=o.name.lower().split('.')[0]
 if n in {'grass','paving','asphalt','cycle','curb','steel','mark','road','lane'} or n.startswith('base terrain') or (o.dimensions.z<.16 and any(w in n for w in ['paving','path','sidewalk','forecourt','courtyard','asphalt','approach','ground','grass','marking'])):
  o.visible_shadow=False;overlay_count+=1
studio=collection('02 | Lighting and review cameras',scene.collection)
world=bpy.data.worlds.new('Dublin daylight');scene.world=world;world.use_nodes=True
nodes=world.node_tree.nodes;links=world.node_tree.links;bg=nodes.get('Background')
sky=nodes.new('ShaderNodeTexSky');sky.sky_type='NISHITA';sky.sun_elevation=math.radians(31);sky.sun_rotation=math.radians(225);sky.sun_disc=False;sky.altitude=.04;sky.air_density=1.1;sky.dust_density=1.6
links.new(sky.outputs['Color'],bg.inputs['Color']);bg.inputs['Strength'].default_value=.20
sun_data=bpy.data.lights.new('Irish winter sunlight','SUN');sun_data.energy=2.2;sun_data.angle=math.radians(6);sun=bpy.data.objects.new('Irish winter sunlight',sun_data);studio.objects.link(sun)
sun.location=(-250,200,300);sun.rotation_euler=(Vector((0,0,0))-sun.location).to_track_quat('-Z','Y').to_euler()
def camera(name,location,target,lens=45,ortho=None):
 d=bpy.data.cameras.new(name);o=bpy.data.objects.new(name,d);studio.objects.link(o);o.location=location;o.rotation_euler=(Vector(target)-o.location).to_track_quat('-Z','Y').to_euler();d.lens=lens;d.clip_end=3500
 if ortho is not None:d.type='ORTHO';d.ortho_scale=ortho
 return o
overview=camera('Campus aerial | complete study area',(470,-590,560),(0,-25,0),ortho=960)
focus=camera('Grangegorman | campus overview',(260,-300,240),(-35,-15,2),ortho=540)
eq=camera('East Quad | north entrance',(129,-60,2.1),(105,-117,11.0),lens=32)
south=camera('East Quad | south landscape',(110,-182,6.0),(91,-120,12.0),lens=32)
rath=camera('Rathdown House | campus approach',(16,-32,3.8),(0,0,7),lens=35)
north=camera('Central Quad and Academic Hub | campus aerial',(-65,8,105),(-185,145,5),ortho=282)
scene.camera=focus
scene.render.engine='CYCLES';scene.cycles.samples=48;scene.cycles.use_denoising=False;scene.cycles.adaptive_threshold=.055
scene.render.resolution_x=1440;scene.render.resolution_y=1000;scene.render.resolution_percentage=100
scene.render.image_settings.file_format='PNG';scene.view_settings.view_transform='AgX';scene.view_settings.look='AgX - Medium High Contrast'
scene['Source']='TU Dublin Three.js City Explorer; OpenStreetMap contributors (ODbL 1.0); recovered original December 2026 architectural modelling'
scene['Origin']='Rathdown House; X east, Y north, Z elevation, metres'
scene['Scope']='One-kilometre study area; approximate terrain and heights; existing game visual geometry, not BIM or survey'
scene['Workflow']='18 named architectural assets and 2146 separate mapped context building models. Edit components, then export selected assets as optimized glTF using original metre origin.'
scene['Refinement']='Original architectural proportions and photo-reference details recovered. Native material micro-relief, glazing coat and lighting; visually estimated, not measured.'
readme=bpy.data.texts.new('READ ME - Architectural Asset Library')
readme.write("""GRANGEGORMAN | Architectural Asset Library

Recovered geometry from the December 2026 campus models, before realtime batching.
18 named architectural building collections, individually editable parts.
The East Quad original cladding palette and detailed approach geometry are retained.
2,146 contextual mapped buildings remain separate editable mesh objects, grouped by map tile.
These contextual buildings are map-derived, not individually photo-modelled.

Select an Asset collection in the Outliner or Asset Browser. To move the whole building,
select its parent empty and move it; to refine, select child meshes or materials.
All locations are in the original metre coordinate system, centred at Rathdown House.
Use the named cameras to review the campus, East Quad and the northern campus.
Textures are packed. The game has not been changed by this native Blender refinement.

Source: TU Dublin campus project, earlier December 2026 original models;
OpenStreetMap contributors, ODbL 1.0 (https://www.openstreetmap.org/copyright).
Architectural dimensions and terrain are visual estimates, not survey or BIM.
""")
meshobs=[o for o in campus.all_objects if o.type=='MESH']
tris=sum(sum(max(0,len(p.vertices)-2) for p in o.data.polygons) for o in meshobs)
report={'source_glb':src.name,'objects':len(meshobs),'triangles':tris,'materials':len(bpy.data.materials),'images':len(bpy.data.images),'authored_assets':len(authored),'editable_context_buildings':len(context),'bump_materials':bump_count,'coat_materials':coat_count,'shadow_overlays':overlay_count,'collections':[c.name for c in bpy.data.collections if c.name.startswith('Asset | ')],'blender':bpy.app.version_string}
(out/'Blender-import-report.json').write_text(json.dumps(report,indent=2))
bpy.ops.object.select_all(action='DESELECT')
for screen in bpy.data.screens:
 for area in screen.areas:
  if area.type=='VIEW_3D':
   region=area.spaces.active.region_3d
   region.view_distance=540;region.view_location=(0,-15,0);region.view_rotation=focus.rotation_euler.to_quaternion();region.view_perspective='PERSP'
   area.spaces.active.shading.color_type='MATERIAL'
bpy.ops.file.pack_all();bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(out/'Grangegorman-Campus-Architectural.blend'),compress=True)
print('Verified scene',json.dumps(report),flush=True)
# Review renders. Prefer CPU denoising if available; otherwise preserve a clean sampled render.
scene.render.resolution_x=1320;scene.render.resolution_y=920
scene.cycles.samples=36
for cam,name in [(focus,'Grangegorman-Architectural-Campus.png'),(eq,'Grangegorman-Architectural-East-Quad.png'),(north,'Grangegorman-Architectural-North-Campus.png')]:
 scene.camera=cam;scene.render.filepath=str(out/name);bpy.ops.render.render(write_still=True)
print('COMPLETED',flush=True)
