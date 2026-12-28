"""Non-destructive, reference-informed material and Central Quad facade pass.
Run from an existing architectural master, never from a blank scene.
blender -b MASTER.blend --python refine-campus.py -- OUTPUT_DIRECTORY
"""
import bpy, math, sys, json, random
import numpy as np
from pathlib import Path
from mathutils import Vector
out=Path(sys.argv[sys.argv.index('--')+1]).resolve();out.mkdir(parents=True,exist_ok=True)
scene=bpy.context.scene
assets={o.get('assetName'):o for o in scene.objects if o.get('role')=='authored-building'}
assert len(assets)==18
def bs(mat):return next(n for n in mat.node_tree.nodes if n.type=='BSDF_PRINCIPLED')
def simple(name,color,rough=.7,metal=0):
 m=bpy.data.materials.new(name);m.use_nodes=True;s=bs(m);s.inputs['Base Color'].default_value=(*color,1);s.inputs['Roughness'].default_value=rough;s.inputs['Metallic'].default_value=metal;m.diffuse_color=(*color,1);return m
def set_surface(m,color,rough,metal=0):
 s=bs(m);s.inputs['Base Color'].default_value=(*color,1);s.inputs['Roughness'].default_value=rough;s.inputs['Metallic'].default_value=metal;s.inputs['Coat Weight'].default_value=.22 if metal else 0;s.inputs['Coat Roughness'].default_value=.16;m.diffuse_color=(*color,1)
# Opaque reflection proxy, rather than intersecting transparent glass boxes.
# Actual reflection in Blender; glTF standard metallic-roughness in the game.
glass_colors={
 '496b7d':((.19,.235,.245),.20,.42),'7799a1':((.33,.38,.39),.16,.45),'749bb5':((.25,.32,.35),.20,.42),
 '395764':((.085,.11,.115),.19,.38),'69828b':((.19,.225,.23),.24,.34),
 '597e89':((.16,.195,.205),.22,.37),'365760':((.085,.12,.13),.22,.40),
 '344952':((.075,.095,.105),.22,.39)}
adjusted=[]
for m in list(bpy.data.materials):
 key=m.name.removeprefix('Surface ').split('.')[0]
 if key in glass_colors:
  set_surface(m,*glass_colors[key]);adjusted.append(m.name)
 if key=='b9b4a7':set_surface(m,(.74,.72,.66),.82)
 if key=='52666e':set_surface(m,(.048,.052,.054),.91)
# Add Central Quad's characteristic pale grid, inset ribbed infill and bronze
# frames. The source 12-triangle boxes encode glazing bays. Retain all of them.
# Approximate pattern, not a measured facade schedule; change above ground only.
cq=assets['Central Quad'];col=cq.users_collection[0]
infill=simple('CQ | warm reconstituted stone infill',(.37,.33,.28),.87)
rib=simple('CQ | light vertical stone ribs',(.64,.61,.54),.83)
bronze=simple('CQ | anodised window frame',(.29,.215,.13),.43,.30)
verts=[];faces=[];mi=[]
def box(c,u,v,w,du,dv,dw,mat):
 k=len(verts)
 for z in (-1,1):
  for y in (-1,1):
   for x in (-1,1):verts.append(tuple(c+u*(du/2*x)+v*(dv/2*y)+w*(dw/2*z)))
 for f in [(0,2,3,1),(4,5,7,6),(0,1,5,4),(2,6,7,3),(0,4,6,2),(1,3,7,5)]:faces.append(tuple(k+i for i in f));mi.append(mat)
added=0
for o in cq.children_recursive:
 if o.type!='MESH' or not o.name.startswith(('Campus façade glass|','Campus façade glassLight|')):continue
 polys=list(o.data.polygons)
 if len(polys)%12:continue
 for j in range(0,len(polys),12):
  coords=np.array([list(o.matrix_world@o.data.vertices[i].co) for p in polys[j:j+12] for i in p.vertices])
  if len(coords)!=36:continue
  z0,z1=coords[:,2].min(),coords[:,2].max()
  if z0<4.2 or z1-z0<2.1:continue
  xy=coords[:,:2];centre=xy.mean(axis=0);_,_,vt=np.linalg.svd(xy-centre,full_matrices=False)
  horiz=vt[0];depth=vt[1];span=np.ptp((xy-centre)@horiz);thick=np.ptp((xy-centre)@depth)
  if not (1.7<span<5.5 and .025<thick<.35):continue
  u=Vector((*horiz,0));v=Vector((*depth,0));w=Vector((0,0,1));c=Vector((*centre,(z0+z1)/2))
  # Pattern based on location so each vertical stack receives the same inset.
  side=1 if (int(round(centre[0]/3))+int(round(centre[1]/3)))%2 else -1
  panel_width=span*(.32 if (int(round(centre[0]+centre[1]))%3) else .44)
  pc=c+u*side*(span-panel_width)/2
  box(pc,u,v,w,panel_width,thick+.035,z1-z0,0)
  for t in range(1,4):box(pc+u*((t/4-.5)*panel_width),u,v,w,.032,thick+.055,z1-z0,1)
  box(c+u*side*(span/2-panel_width),u,v,w,.062,thick+.065,z1-z0,2)
  added+=1
me=bpy.data.meshes.new('Central Quad | reference-informed upper-facade infill');me.from_pydata(verts,[],faces);me.update()
for m in (infill,rib,bronze):me.materials.append(m)
for p,i in zip(me.polygons,mi):p.material_index=i
ob=bpy.data.objects.new('CQ | reconstituted stone and ribbed window bay study',me);col.objects.link(ob);ob.parent=cq;ob.matrix_parent_inverse=cq.matrix_world.inverted()
ob['source']='FCB Studios Central Quad photographs, visual bay pattern study (not surveyed)'
# Original tileable PBR colour textures at real-world scale. No external photos.
rng=np.random.default_rng(42);n=512;y,x=np.mgrid[0:n,0:n]/n
def noise():
 f=rng.normal(size=(n,n));F=np.fft.fft2(f);fx=np.fft.fftfreq(n);r=np.hypot(fx[:,None],fx[None,:]);F*=np.exp(-r*r/(.035**2));a=np.fft.ifft2(F).real;return a/(a.std()+1e-8)
mottling=noise();fine=rng.normal(size=(n,n));variation=np.clip(.09*mottling+.055*fine,-.28,.28)
def img(name,rgb,noncolor=False):
 if rgb.ndim==2:rgb=np.repeat(rgb[:,:,None],3,axis=2)
 rgba=np.ones((n,n,4),dtype=np.float32);rgba[:,:,:3]=np.clip(rgb,0,1)
 im=bpy.data.images.new(name,width=n,height=n,alpha=False);im.colorspace_settings.name='Non-Color' if noncolor else 'sRGB';im.pixels.foreach_set(rgba.ravel());im.update();im.pack();return im
grass=img('Original | mown lawn colour',np.array([.31,.42,.22])[None,None,:]*(1+variation[:,:,None]))
# Fine joint pattern at 20cm x 10cm, offset rows, tiled over 1.6m square.
rows=np.floor(y*16);px=(x*8+(rows%2)*.5)%1;py=(y*16)%1
joint=(np.minimum(px,1-px)<.018)|(np.minimum(py,1-py)<.032)
paver=np.array([.63,.60,.55])[None,None,:]*(1+.045*mottling[:,:,None]+.025*fine[:,:,None])
paver[joint]*=.69
pg=img('Original | stone-sett texture',paver)
asph=img('Original | bituminous aggregate',np.array([.23,.235,.23])[None,None,:]*(1+.11*fine[:,:,None]+.045*mottling[:,:,None]))
def attach(m,im,scale,keep=False):
 s=bs(m);nodes=m.node_tree.nodes;links=m.node_tree.links
 tex=nodes.new('ShaderNodeTexImage');tex.image=im;tex.extension='REPEAT';tex.label='Original material texture'
 uv=nodes.new('ShaderNodeUVMap');uv.uv_map='Surface metres';links.new(uv.outputs['UV'],tex.inputs['Vector']);links.new(tex.outputs['Color'],s.inputs['Base Color'])
 s.inputs['Roughness'].default_value=.92
 # Store the scale in material custom properties for repeatable export UVs.
 m['SurfaceMetresScale']=scale
ground_mats={}
for m in list(bpy.data.materials):
 if m.name.startswith('Surface 8eaa76'):attach(m,grass,.5);ground_mats[m.name]=m
 elif m.name=='Surface 52666e':attach(m,asph,1.0);ground_mats[m.name]=m
 elif m.name=='Surface ffffff 68da30.003':attach(m,pg,.625);ground_mats[m.name]=m
# A normal texture for the forecourt without replacing the recovered stripe
# colour pattern. Recovered UVs retained; second UV set uses metre coordinates.
height=np.where(joint,.0,.08)+.003*fine
dx=(np.roll(height,-1,1)-np.roll(height,1,1))*.7;dy=(np.roll(height,-1,0)-np.roll(height,1,0))*.7
norm=np.stack([-dx,-dy,np.ones_like(dx)],axis=-1);norm/=np.linalg.norm(norm,axis=-1,keepdims=True)
nm=img('Original | stone paving normal',(norm+1)/2,True)
for name in ['Surface ffffff 56156b','Surface ffffff 9351aa','Surface ffffff 25d639']:
 m=bpy.data.materials.get(name)
 if not m:continue
 s=bs(m);nodes=m.node_tree.nodes;links=m.node_tree.links
 t=nodes.new('ShaderNodeTexImage');t.image=nm;uv=nodes.new('ShaderNodeUVMap');uv.uv_map='Surface metres';links.new(uv.outputs['UV'],t.inputs['Vector'])
 normal=nodes.new('ShaderNodeNormalMap');normal.uv_map='Surface metres';normal.inputs['Strength'].default_value=.85;links.new(t.outputs['Color'],normal.inputs['Color']);links.new(normal.outputs['Normal'],s.inputs['Normal']);m['SurfaceMetresScale']=.625;ground_mats[m.name]=m
count=0
for o in scene.objects:
 if o.type!='MESH' or not any(m and m.name in ground_mats for m in o.data.materials):continue
 # Fast vectorized loop UV generation, independent of recovered original UVs.
 mesh=o.data;uv=mesh.uv_layers.get('Surface metres') or mesh.uv_layers.new(name='Surface metres',do_init=False)
 v=np.empty(len(mesh.vertices)*3,np.float32);mesh.vertices.foreach_get('co',v);vv=v.reshape(-1,3)
 mw=np.array(o.matrix_world);world=vv@mw[:3,:3].T+mw[:3,3]
 ix=np.empty(len(mesh.loops),dtype=np.int32);mesh.loops.foreach_get('vertex_index',ix)
 scales=np.full(len(mesh.loops),.625,dtype=np.float32)
 for p in mesh.polygons:
  m=mesh.materials[p.material_index];scales[p.loop_start:p.loop_start+p.loop_total]=m.get('SurfaceMetresScale',.625) if m else .625
 uv.data.foreach_set('uv',(world[ix,:2]*scales[:,None]).astype(np.float32).ravel());count+=1
# More natural mid-morning light while retaining source geometry.
sky=next(n for n in scene.world.node_tree.nodes if n.type=='TEX_SKY')
sky.sun_elevation=math.radians(38);sky.air_density=1.0;sky.dust_density=1.2
scene.world.node_tree.nodes.get('Background').inputs['Strength'].default_value=.32
sun=bpy.data.objects.get('Irish winter sunlight');sun.data.energy=2.6;sun.data.angle=math.radians(4)
scene.view_settings.look='AgX - Medium High Contrast'
scene.cycles.samples=48;scene.cycles.use_denoising=False
eq=next(o for o in bpy.data.objects if o.type=='CAMERA' and o.name.startswith('East Quad | north entrance'));eq.name='Review camera | East Quad north entrance';scene.camera=eq
scene['Revision']='Reference-informed exterior pass 2; no survey geometry changes. CQ bay infill is a visual approximation.'
scene['Review references']='https://www.ste.ie/east-quad-grangegorman-ahr-architects ; https://clayandco.com/projects/tud-campus ; https://fcbstudios.com/projects/central-quad-for-tu-dublin/'
report={'named_assets':len(assets),'mapped_buildings':sum(o.get('role')=='mapped-context' for o in scene.objects),'glass_materials':adjusted,'central_quad_infill_bays':added,'surface_uv_objects':count,'triangles':sum(sum(len(p.vertices)-2 for p in o.data.polygons) for o in scene.objects if o.type=='MESH'),'notes':'Reference-informed material and upper-facade studies; existing building footprint and parts preserved. Actual window schedule and material dimensions not surveyed.'}
bpy.data.texts.new('REVISION 02 | material and facade notes').write(json.dumps(report,indent=2))
bpy.ops.file.pack_all();bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(out/'Grangegorman-Campus-Architectural-v2.blend'),compress=True)
(out/'refinement-report.json').write_text(json.dumps(report,indent=2));print('REFINEMENT',json.dumps(report),flush=True)
scene.render.resolution_x=1440;scene.render.resolution_y=920;scene.render.resolution_percentage=100
for cam,file in [('Review camera | East Quad north entrance','Grangegorman-East-Quad-v2.png'),('Central Quad and Academic Hub | campus aerial','Grangegorman-North-Campus-v2.png')]:
 scene.camera=bpy.data.objects[cam];scene.render.filepath=str(out/file);bpy.ops.render.render(write_still=True)
