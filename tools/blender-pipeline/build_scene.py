"""Cloud Blender vertical slice. Procedural, original campus-inspired test scene.
Run: blender -b --python-exit-code 1 --python build_scene.py -- OUTPUT_DIRECTORY
The scene is deliberately not a surveyed or verified TU Dublin building.
"""
import bpy, math, random, sys, json, os, struct
from mathutils import Vector
from pathlib import Path
random.seed(48)
out = Path(sys.argv[sys.argv.index("--")+1] if "--" in sys.argv else ".").resolve()
out.mkdir(parents=True, exist_ok=True)
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)
for m in list(bpy.data.materials): bpy.data.materials.remove(m)

# Colours are specified in linear RGB, not display RGB.
def mat(name, rgb, rough=.78, metallic=0):
    m=bpy.data.materials.new(name); m.diffuse_color=(*rgb,1); m.use_nodes=True
    p=m.node_tree.nodes.get('Principled BSDF'); p.inputs['Base Color'].default_value=(*rgb,1)
    p.inputs['Roughness'].default_value=rough; p.inputs['Metallic'].default_value=metallic
    return m

brick = [mat('Warm terracotta %d'%i,c) for i,c in enumerate([(0.36,.135,.064),(.44,.19,.093),(.31,.102,.049),(.40,.16,.077)])]
stone=mat('Pale limestone',(.68,.62,.48))
mortar=mat('Shadowed mortar',(.19,.12,.085))
roof=mat('Charcoal roof and frames',(.047,.063,.071),.63)
glass=[mat('Blue architectural glazing %d'%i,c,.23,.14) for i,c in enumerate([(.095,.22,.26),(.15,.31,.34),(.069,.145,.18)])]
glass_warm=mat('Warm entrance glass',(.26,.26,.17),.31,.10)
recess=mat('Deep window recess',(.024,.037,.042))
pave=[mat('Granite paving %d'%i,c) for i,c in enumerate([(.42,.43,.42),(.47,.47,.44),(.38,.40,.39)])]
tarmac=mat('Tarmac roadway',(.095,.105,.108))
cycle=mat('Muted red cycle surface',(.27,.105,.073))
line=mat('Ivory road paint',(.78,.78,.64))
soil=mat('Mulched beds',(.15,.085,.045))
grass=mat('Lawn',(.15,.28,.085))
bark=mat('Tree bark',(.19,.115,.065))
leaves=[mat('Leaf canopy %d'%i,c) for i,c in enumerate([(.18,.34,.075),(.27,.43,.10),(.10,.24,.055),(.32,.44,.13)])]
wood=mat('Oiled timber',(.39,.21,.091))
steel=mat('Powder coated metal',(.056,.076,.075),.56,.36)
white=mat('Wayfinding lettering',(.88,.90,.80))
lightmat=mat('Warm luminaire',(.88,.79,.51),.32)

# Keep all scene objects as exportable mesh geometry; simple geometry is instanced
# during authoring by helpers and merged by material per static chunk on export.
def mesh_obj(n, loc, vs, fs, m):
    me=bpy.data.meshes.new(n)
    me.from_pydata(vs,[],fs); me.update()
    ob=bpy.data.objects.new(n,me)
    bpy.context.collection.objects.link(ob)
    ob.location=loc
    me.materials.append(m)
    return ob

def cube(n,loc,dims,m):
    x,y,z=[d/2 for d in dims]
    vs=[(-x,-y,-z),(-x,-y,z),(-x,y,-z),(-x,y,z),(x,-y,-z),(x,-y,z),(x,y,-z),(x,y,z)]
    fs=[(0,2,6,4),(1,5,7,3),(0,4,5,1),(2,3,7,6),(0,1,3,2),(4,6,7,5)]
    return mesh_obj(n,loc,vs,fs,m)

def cyl(n,loc,radius,depth,m,verts=10):
    vs=[(radius*math.cos(i*math.tau/verts),radius*math.sin(i*math.tau/verts),z) for z in (-depth/2,depth/2) for i in range(verts)]
    fs=[tuple(reversed(range(verts))),tuple(range(verts,2*verts))]+[(i,(i+1)%verts,(i+1)%verts+verts,i+verts) for i in range(verts)]
    return mesh_obj(n,loc,vs,fs,m)

def rod(n,a,b,r,m,verts=8):
    a,b=Vector(a),Vector(b)
    ob=cyl(n,(a+b)/2,r,(b-a).length,m,verts)
    ob.rotation_euler=(b-a).to_track_quat('Z','Y').to_euler()
    return ob

def ico(n,loc,scale,m,sub=2):
    import bmesh
    bm=bmesh.new(); bmesh.ops.create_icosphere(bm,subdivisions=sub,radius=1)
    me=bpy.data.meshes.new(n); bm.to_mesh(me); bm.free()
    ob=bpy.data.objects.new(n,me); bpy.context.collection.objects.link(ob)
    ob.location=loc; ob.scale=scale; me.materials.append(m)
    return ob

# Site: road, segregated cycling surface, broad civic promenade and landscaped courtyard.
cube('Foundation',(0,0,-.25),(54,42,.35),grass)
cube('Street',(0,-11,-.055),(54,6.1,.12),tarmac)
cube('Cycle lane',(0,-6.8,-.012),(54,2.4,.13),cycle)
cube('Promenade',(0,-2.6,.02),(54,5.9,.18),pave[0])
cube('Building apron',(0,9,.02),(46,17,.18),pave[1])
# Intermittent road markings
for i in range(-23,25,5): cube('Dashed street center',(i,-11.0,.019),(2.3,.105,.015),line)
for y in (-7.92,-5.68): cube('Cycle edge line',(0,y,.07),(54,.07,.012),line)
for x in range(-26,27):
    cube('Stone kerb',(x,-5.41,.10),(.97,.23,.23),stone)
    cube('Road kerb',(x,-8.18,.065),(.97,.21,.16),stone)
# Paving joints and bands with varied restrained tones
for iy in range(6):
    for ix in range(26):
        x=-25.5+ix*2+((iy%2)*.5)
        cube('Promenade slab',(x,-5.0+iy*.91,.119),(1.975,.885,.035),random.choice(pave))
for x in (-19,-13,13,19):
    cube('Planter base',(x,-1.7,.25),(3.8,2.9,.55),stone)
    cube('Planting bed',(x,-1.7,.54),(3.48,2.57,.08),soil)

# Modern masonry academic pavilion. Rhythmic recessed windows and terracotta piers.
W,D,H=26,12,10.6
cube('Masonry volume',(0,7,H/2),(W,D,H),mortar)
cube('Limestone plinth',(0,7,.38),(W+.14,D+.14,.7),stone)
cube('Roof parapet',(0,7,10.53),(W+.34,D+.30,.31),stone)
cube('Flat roof',(0,7,10.74),(W+.26,D+.18,.18),roof)
for f in range(3):
    z=1.0+3.12*f
    cube('Front pale spandrel',(0,.90,z+.09),(W,.26,.2),stone)
    cube('Back pale spandrel',(0,13.1,z+.09),(W,.26,.2),stone)
    for i in range(10):
        x=-11.7+2.6*i
        # Central entry occupies two bays on ground floor.
        front_y=.76
        entrance=(f==0 and i in (4,5))
        for y in (front_y,13.24):
            if entrance and y==front_y: continue
            cube('Window recessed frame',(x,y,z+1.49),(1.96,.14,2.40),recess)
            cube('Window glass',(x,y+(-.084 if y<1 else .084),z+1.49),(1.78,.075,2.23),glass[(i+f)%3])
            for dx in (-.90,0,.90):
                cube('Vertical mullion',(x+dx,y+(-.143 if y<1 else .143),z+1.49),(.062,.11,2.27),roof)
            for dz in (-1.12,-.29,1.12):
                cube('Horizontal mullion',(x,y+(-.145 if y<1 else .145),z+1.49),(1.87,.11,.06),roof)
            cube('Window stone sill',(x,y+(-.18 if y<1 else .18),z+.29),(2.0,.30,.15),stone)
    # Continuous textured facade piers: alternating headers, subtle brick variation.
    for i in range(11):
        x=-13+i*2.6
        if f==0 and i==5: continue
        for row in range(22):
            zz=z+.22+row*.132
            for y in (.63,13.37):
                cube('Terracotta pier course',(x,y,zz),(.53,.43,.122),random.choice(brick))
    # Side elevation with matching masonry proportions
    for side in (-1,1):
        x=side*13.13
        for i in range(4):
            y=2.45+i*3.0
            cube('Side glazing recess',(x,y,z+1.48),(.15,2.14,2.35),recess)
            cube('Side glazing',(x+side*.09,y,z+1.48),(.09,1.96,2.20),glass[(i+f)%3])
            for dy in (-.98,0,.98):
                cube('Side mullion',(x+side*.15,y+dy,z+1.48),(.11,.06,2.23),roof)
            for dz in (-1.1,-.28,1.1):
                cube('Side transom',(x+side*.15,y,z+1.48+dz),(.11,2.00,.06),roof)
        for i in range(5):
            y=1+i*3
            cube('Side terracotta pilaster',(x+side*.14,y,z+1.43),(.40,.74,2.7),brick[(i+f)%4])
        cube('Side stone belt',(x,7,z+.09),(.30,D+.1,.2),stone)

# Glazed entrance and contemporary projected canopy
cube('Entrance portal',(0,.54,1.7),(5.5,.38,3.0),recess)
for i in range(5):
    x=-2.08+i*1.04
    cube('Entrance full-height glass',(x,.27,1.62),(.96,.11,2.81),glass_warm if i==2 else glass[1])
    cube('Door jamb',(x-.5,.17,1.62),(.07,.12,2.87),roof)
cube('Door transom',(0,.15,2.85),(5.2,.10,.08),roof)
cube('Deep limestone canopy',(0,-.32,3.31),(6.1,2.5,.28),stone)
for x in (-2.72,2.72): cyl('Canopy column',(x,-1.32,1.67),.11,3.14,steel,12)
for i in range(3):
    cube('Entrance step',(0,-.62-i*.41,.16-i*.04),(5.8,1.1,.24-i*.06),stone)
# A wayfinding sign: generic text, not an official sign.
def textmesh(body, loc, size, m, rot=(math.pi/2,0,0)):
    bpy.ops.object.text_add(location=loc, rotation=rot)
    o=bpy.context.object; o.data.body=body; o.data.size=size; o.data.align_x='CENTER'; o.data.align_y='CENTER'
    o.data.extrude=.002; o.data.materials.append(m)
    bpy.ops.object.convert(target='MESH'); o.name=body
textmesh('CAMPUS STUDIOS',(0,-1.584,3.30),.22,roof)

# Vegetation: branched trunks, varied overlapping low-poly crowns, planted edges.
def tree(x,y,h):
    cyl('Tree trunk',(x,y,h*.30+.2),.16,h*.60,bark,9)
    for i in range(4):
        a=i*math.tau/4+.2; dx=math.cos(a); dy=math.sin(a)
        rod('Branch',(x,y,h*.36),(x+dx*.92,y+dy*.92,h*.75),.075,bark)
        ico('Leaf cluster',(x+dx*.72,y+dy*.72,h*.76),(1.20,1.0,1.42),leaves[i],2)
    ico('Crown',(x,y,h*.94), (1.34,1.20,1.46), leaves[1],2)
    for i in range(10):
        a=i*math.tau/10; r=1.15
        ico('Underplanting',(x+math.cos(a)*r,y+math.sin(a)*r,.78),(.33,.30,.37),leaves[i%4],1)
for x in (-19,-13,13,19): tree(x,-1.7,4.7+random.random()*.6)
for x,y in [(-23,5),(21,5),(-22,13),(22,13)]: tree(x,y,5.4)
# Benches, street lights, bike stands and signpost lend human scale.
def bench(x,y):
    for dx in (-.75,.75):
        cube('Bench steel support',(x+dx,y,.33),(.10,.57,.60),steel)
    for i in range(4):
        cube('Timber seat slat',(x,y-.23+i*.15,.62),(2.0,.12,.08),wood)
    for i in range(3):
        cube('Timber backrest slat',(x,y+.30,.78+i*.15),(2.0,.07,.12),wood)
    for dx in (-.75,.75): rod('Bench upright',(x+dx,y+.25,.46),(x+dx,y+.30,1.12),.05,steel)
for x in (-8,8,16): bench(x,-3.6)
for x in (-18,-6,6,18):
    cyl('Lamp pole',(x,-5.17,2.65),.075,5.15,steel)
    cube('Modern lamp arm',(x,-5.46,5.1),(.12,.75,.12),steel)
    cube('Lamp head',(x,-5.89,5.07),(.26,.45,.12),lightmat)
for i in range(5):
    x=4.3+i*.64; y=-1.52
    rod('Bicycle stand leg',(x,y-.4,.16),(x,y-.4,.99),.042,steel)
    rod('Bicycle stand leg',(x,y+.4,.16),(x,y+.4,.99),.042,steel)
    rod('Bicycle stand top',(x,y-.4,.99),(x,y+.4,.99),.042,steel)
cube('Wayfinding post',(-4.5,-4.1,.91),(.11,.11,1.65),steel)
cube('Wayfinding panel',(-4.5,-4.1,1.53),(1.6,.13,.55),roof)
textmesh('CAMPUS  >',(-4.5,-4.177,1.53),.14,white)

# Save the individually editable model before exporting a batched runtime mesh.
print('Scene built', flush=True)
scene=bpy.context.scene
scene.unit_settings.system='METRIC'
scene.render.engine='CYCLES'; scene.cycles.samples=64
scene.cycles.use_denoising=False
scene.render.resolution_x=1200; scene.render.resolution_y=750; scene.render.resolution_percentage=100
scene.world.color=(.28,.34,.41)
scene.world.use_nodes=True
scene.world.node_tree.nodes.get('Background').inputs[0].default_value=(.51,.67,.91,1)
scene.world.node_tree.nodes.get('Background').inputs[1].default_value=.32
bpy.ops.object.light_add(type='SUN',location=(0,0,15)); sun=bpy.context.object
sun.name='Late afternoon sun'; sun.data.energy=3.0; sun.data.angle=math.radians(7)
sun.rotation_euler=(math.radians(34),math.radians(-38),math.radians(-20))
bpy.ops.object.camera_add(location=(18.0,-23,8.0))
cam=bpy.context.object; cam.name='Campus approach'
cam.rotation_euler=(Vector((0,3.5,4.3))-cam.location).to_track_quat('-Z','Y').to_euler()
cam.data.lens=34; scene.camera=cam
scene.view_settings.view_transform='AgX'
scene.render.image_settings.file_format='PNG'; scene.render.filepath=str(out/'Campus-Blender-Preview.png')
# Save source file, then batch export. Leave camera and lights out of runtime.
bpy.ops.wm.save_as_mainfile(filepath=str(out/'Campus-Blender-Source.blend'))
bpy.ops.render.render(write_still=True)

# Static chunk batching: collapse same-material meshes to reduce draw calls.
meshes=[o for o in scene.objects if o.type=='MESH']
source_objects=len(meshes)
groups={}
for o in meshes:
    key=o.data.materials[0].name if len(o.data.materials) else 'none'
    groups.setdefault(key,[]).append(o)
bpy.context.view_layer.update()
for key, objs in groups.items():
    vertices, faces = [], []
    for o in objs:
        offset=len(vertices)
        vertices.extend([tuple(o.matrix_world @ v.co) for v in o.data.vertices])
        faces.extend([tuple(offset+i for i in p.vertices) for p in o.data.polygons])
    material=objs[0].data.materials[0]
    mesh_obj('Campus chunk / '+key,(0,0,0),vertices,faces,material)
for o in meshes: bpy.data.objects.remove(o,do_unlink=True)
bpy.context.view_layer.update()
bpy.ops.object.select_all(action='DESELECT')
for o in scene.objects:
    if o.type=='MESH': o.select_set(True)
bpy.ops.export_scene.gltf(filepath=str(out/'Campus-Blender-Test.glb'),export_format='GLB',use_selection=True,export_yup=True,export_apply=True)
runtime_meshes=[o for o in scene.objects if o.type=='MESH']
triangles=sum(sum(len(p.vertices)-2 for p in o.data.polygons) for o in runtime_meshes)
report={'blender':bpy.app.version_string,'source_mesh_objects':source_objects,'runtime_mesh_objects':len(runtime_meshes),'triangles':triangles,'glb_bytes':(out/'Campus-Blender-Test.glb').stat().st_size,'coordinate_system':'glTF Y-up, metres','note':'Original campus-inspired test scene, not an accurate model of Grangegorman.'}
(out/'metrics.json').write_text(json.dumps(report,indent=2))
print('PIPELINE_REPORT',json.dumps(report))
