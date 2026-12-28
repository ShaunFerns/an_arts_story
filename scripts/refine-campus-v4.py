"""Non-destructive V4 authoring pass, using original materials and geography."""
import bpy, math, mathutils, numpy as np, pathlib, sys, random, bmesh, json
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from math import sin,cos,pi
out=pathlib.Path(sys.argv[sys.argv.index('--')+1]);out.mkdir(exist_ok=True,parents=True)
s=bpy.context.scene
assets={o.get('assetName'):o for o in s.objects if o.get('role')=='authored-building'}
rng=np.random.default_rng(4332);random.seed(4332)
# High frequency, metre-scale, tileable PBR textures. Moderated large-scale variation
# prevents the conspicuous repeated noise of the earlier surfaces.
N=512;yy,xx=np.mgrid[0:N,0:N]/N
def noise(width):
 a=rng.normal(size=(N,N)); f=np.fft.fft2(a);r=np.hypot(np.fft.fftfreq(N)[:,None],np.fft.fftfreq(N)[None,:]);a=np.fft.ifft2(f*np.exp(-r*r/width**2)).real;return a/(a.std()+1e-8)
cloud=noise(.025);micro=noise(.43);fine=noise(.16)
def image(name,rgb,non=False):
 im=bpy.data.images.new('V4 | '+name,width=N,height=N,alpha=False);im.colorspace_settings.name='Non-Color' if non else 'sRGB'
 a=np.ones((N,N,4),np.float32);a[:,:,:3]=np.clip(rgb,0,1);im.pixels.foreach_set(a.ravel());im.update();im.pack();return im
def normals(name,height,power=1):
 dx=(np.roll(height,-1,1)-np.roll(height,1,1))*power;dy=(np.roll(height,-1,0)-np.roll(height,1,0))*power
 normal=np.stack([-dx,-dy,np.ones_like(dx)],axis=-1);normal/=np.linalg.norm(normal,axis=-1,keepdims=True)
 return image(name+' normal',(normal+1)/2,True)
def masonry(name,base,rows,cols,joint=.03,stagger=True,amp=.065,mortar=None,irreg=.006):
 ri=np.floor(yy*rows).astype(int);u=xx*cols+(ri%2)*.5*stagger;ci=np.floor(u).astype(int)%cols
 px=u%1;py=(yy*rows)%1
 seam=np.minimum(np.minimum(px,1-px),np.minimum(py,1-py))+irreg*fine
 g=np.clip(seam/joint,0,1);t=rng.uniform(-amp,amp,(rows,cols))[ri,ci]
 tint=rng.uniform(-.027,.027,(rows,cols,3))[ri,ci]
 rgb=np.array(base)[None,None,:]*(1+t[:,:,None]+.014*cloud[:,:,None]+.018*fine[:,:,None]+.023*micro[:,:,None])+tint
 if mortar is None:mortar=np.array(base)*.78
 rgb=rgb*g[:,:,None]+np.array(mortar)[None,None,:]*(1-g[:,:,None])
 return image(name,rgb),normals(name,g*.14+fine*.008+micro*.005,1.5)
def plain(name,base,amp=.018,grain=.038):
 rgb=np.array(base)[None,None,:]*(1+amp*cloud[:,:,None]+grain*micro[:,:,None]+.018*fine[:,:,None])
 return image(name,rgb),normals(name,micro*.01+fine*.007,.6)
# Real courses in the textured brick, larger flags, finely grained stone.
brick=masonry('grey-buff brick',(0.49,.455,.409),12,5,.045,True,.18,(.525,.49,.445),.004)
historic=masonry('historic limestone ashlar',(.65,.635,.59),7,4,.034,True,.085,(.50,.49,.45),.012)
limestone=plain('honed pale limestone',(.70,.685,.654),.018,.025)
precast=plain('warm reconstituted stone',(.72,.704,.665),.012,.020)
paving=masonry('fine granite 600x300 flags',(.57,.565,.545),4,2,.017,True,.045,(.43,.425,.407),.002)
setts=masonry('granite setts',(.55,.545,.525),10,5,.028,True,.062,(.41,.405,.39),.006)
slate=masonry('blue-grey slate',(.30,.325,.345),8,5,.025,True,.10,(.235,.255,.27),.002)
asphalt=plain('fine asphalt aggregate',(.31,.325,.332),.025,.075)
grass=plain('fescue ryegrass short lawn',(.345,.415,.245),.025,.16)
roof=plain('zinc and membrane roof',(.37,.39,.39),.018,.035)
wood=plain('oiled oak slats',(.47,.32,.19),.018,.035)
soil=plain('dark moist planting soil',(.215,.175,.131),.04,.10)
def mat(name,color,rough=.8,metal=0):
 m=bpy.data.materials.get(name) or bpy.data.materials.new(name);m.use_nodes=True;bs=m.node_tree.nodes.get('Principled BSDF');bs.inputs['Base Color'].default_value=(*color,1);bs.inputs['Roughness'].default_value=rough;bs.inputs['Metallic'].default_value=metal;m.diffuse_color=(*color,1);return m
def apply(m,tex,scale,rough=.87,metal=0,vertical=False):
 if not m:return
 m.use_nodes=True;nt=m.node_tree;bs=next(n for n in nt.nodes if n.type=='BSDF_PRINCIPLED')
 # use exactly one active texture chain; original images remain packed
 for key in ['Base Color','Normal','Roughness','Metallic']:
  for l in list(bs.inputs[key].links):nt.links.remove(l)
 uv=nt.nodes.new('ShaderNodeUVMap');uv.uv_map='Surface metres'
 ims=tex if isinstance(tex,tuple) else (tex,)
 t=nt.nodes.new('ShaderNodeTexImage');t.image=ims[0];nt.links.new(uv.outputs[0],t.inputs[0]);nt.links.new(t.outputs['Color'],bs.inputs['Base Color'])
 if len(ims)>1:
  t=nt.nodes.new('ShaderNodeTexImage');t.image=ims[1];nt.links.new(uv.outputs[0],t.inputs[0]);nm=nt.nodes.new('ShaderNodeNormalMap');nm.uv_map='Surface metres';nm.inputs['Strength'].default_value=.58;nt.links.new(t.outputs['Color'],nm.inputs['Color']);nt.links.new(nm.outputs[0],bs.inputs['Normal'])
 bs.inputs['Roughness'].default_value=rough;bs.inputs['Metallic'].default_value=metal;m['v4Scale']=scale;m['v4Vertical']=vertical
def restore(m,image_name,rough=.42,metal=.38):
 # Restore source UVs and the exact author-created anodised gold cladding.
 nt=m.node_tree;bs=nt.nodes.get('Principled BSDF')
 for key in ['Base Color','Normal','Roughness','Metallic']:
  for l in list(bs.inputs[key].links):nt.links.remove(l)
 t=next(n for n in nt.nodes if n.type=='TEX_IMAGE' and n.image and n.image.name==image_name)
 for l in list(t.inputs['Vector'].links):nt.links.remove(l)
 uv=nt.nodes.new('ShaderNodeUVMap');uv.uv_map='UVMap';nt.links.new(uv.outputs[0],t.inputs[0]);nt.links.new(t.outputs['Color'],bs.inputs['Base Color'])
 bs.inputs['Roughness'].default_value=rough;bs.inputs['Metallic'].default_value=metal
 for k in ['v3Scale','v3Vertical','v4Scale','v4Vertical']:
  if k in m:del m[k]
# Match masonry by authored image and architectural purpose. Preserve signage,
# stained glass, PV modules, gold panels, stripe colours and original UVs.
for m in list(bpy.data.materials):
 name=m.name
 if not m.use_nodes:continue
 ims=[n.image.name for n in m.node_tree.nodes if n.type=='TEX_IMAGE' and n.image]
 if name.startswith('Surface ffffff 059345'):restore(m,'Image_40')
 elif 'Image_39' in ims or name.startswith('Surface ffffff c766ca'):apply(m,brick,1/.99,.91,vertical=True)
 elif name.startswith(('Surface c2b7a3 3feb38','Surface 959698 7f7bbe','Surface b5a38b 5dbd2a','Surface a9a69a 264a5b','Surface a9a593 e03e1b','Surface 817f7a cb69c9','Surface 9a8e7d','Surface 99988c','Surface b6afa2')):
  apply(m,historic,1/1.6,.88,vertical=True)
 elif name.startswith(('Surface 858a86','Surface c8c6bf','Surface 9f9e94','Surface c5c2b7 10290a','V3 | library seating stone')):apply(m,limestone,1/1.2,.76,vertical=True)
 elif name.startswith(('Surface b9b4a7','Surface c9beb0 26b449','CQ | warm reconstituted','V3 | limestone seat walls','CQ | light vertical stone ribs')):apply(m,precast,1/1.2,.83,vertical=True)
 elif name.startswith(('Surface ffffff f05dcc','Surface 50575a','Surface 454a52')):apply(m,slate,1/1.52,.83,vertical=True)
 elif name.startswith('Surface 686966'):apply(m,roof,.6)
 elif name.startswith(('Surface ffffff 68da30','Surface ffffff 56156b','V3 | granite flags')):apply(m,paving,1/1.18,.92)
 elif name.startswith(('Surface 8eaa76','V3 | lawn')):apply(m,grass,1/.66,.98)
 elif name.startswith('Surface 52666e'):apply(m,asphalt,1/.9,.98)
 elif name.startswith(('Surface ffffff 076056','Surface ffffff c9ca61')):apply(m,setts,1/1.0,.90)
 elif name.startswith(('V3 | oiled timber','Surface 8e613b')):apply(m,wood,1.2,.68)
 elif name.startswith(('Surface 514b3c','Surface 575041')):apply(m,soil,1/.82,.97)
 # Real copper-gold vertical cladding and matching reveals.
 if name.startswith(('Surface 9c8968','Surface b3a28a','Surface c29a64')):
  bs=m.node_tree.nodes.get('Principled BSDF')
  if bs:bs.inputs['Metallic'].default_value=.30;bs.inputs['Roughness'].default_value=.40
 # Glazing receives reflection of the real-time environment. Keep variation.
 if name.startswith(('Surface 415c6d','Surface 496b7d','Surface 365760','Surface 395764','Surface 69828b','Surface 749bb5','Surface 597e89')):
  bs=m.node_tree.nodes.get('Principled BSDF')
  if bs: bs.inputs['Metallic'].default_value=.28;bs.inputs['Roughness'].default_value=.22
# Modify only measured original courtyard walls, maintaining their footprints
# and collision. The mapped default height is not appropriate for seat walls.
low=mat('V4 | Central Quad pale stone seatwall',(.51,.49,.44),.88);apply(low,limestone,.83,.88,vertical=True)
w=bpy.data.objects['wall.006'];me=w.data;me.materials.append(low);mi=len(me.materials)-1
bm=bmesh.new();bm.from_mesh(me);seen=set();count=0;inv=w.matrix_world.inverted()
for vert in bm.verts:
 if vert in seen:continue
 stack=[vert];com=[];seen.add(vert)
 while stack:
  a=stack.pop();com.append(a)
  for e in a.link_edges:
   q=e.other_vert(a)
   if q not in seen:seen.add(q);stack.append(q)
 pts=[w.matrix_world@v.co for v in com];lo=np.min(pts,axis=0);hi=np.max(pts,axis=0)
 # courtyard footprint, avoiding external historic perimeter walls
 if lo[0]>=-172 and hi[0]<=-124 and lo[1]>=110 and hi[1]<=149 and .75<hi[2]-lo[2]<3.2:
  for v,p in zip(com,pts):
   p.z=lo[2]+(p.z-lo[2])*.44/(hi[2]-lo[2]);v.co=inv@p
   for f in v.link_faces:f.material_index=mi
  count+=1
bm.to_mesh(me);bm.free();me.update()
print('Lowered courtyard wall components:',count,flush=True)
# Planting enhancements are placed only on original authored planting beds or
# in documented courtyard/forecourt study zones. No model is removed.
col=bpy.data.collections['V3 | Central Quad landscape and campus planting']
def mesh(name,verts,faces,mats,inds=None,uvs=None):
 me=bpy.data.meshes.new(name);me.from_pydata(verts,[],faces);me.update()
 for m in mats:me.materials.append(m)
 if inds is not None:
  for p,i in zip(me.polygons,inds):p.material_index=i
 o=bpy.data.objects.new(name,me);col.objects.link(o)
 if uvs:
  uv=me.uv_layers.new(name='UVMap')
  for p in me.polygons:
   for i in range(p.loop_total):uv.data[p.loop_start+i].uv=uvs[p.loop_total][i]
 return o
def bvh(obs):
 vs=[];fs=[]
 for o in obs:
  k=len(vs);vs.extend(o.matrix_world@v.co for v in o.data.vertices);fs.extend(tuple(k+i for i in p.vertices) for p in o.data.polygons)
 return BVHTree.FromPolygons(vs,fs)
terrain=bvh([o for o in bpy.data.collections['Terrain and campus grading'].all_objects if o.type=='MESH'])
def ground(x,y):
 p,*_=terrain.ray_cast(Vector((x,y,40)),Vector((0,0,-1)),80);return p.z if p else 0
# Brighten foliage and correct density instead of opaque dark clumps.
leafmat=bpy.data.materials['V3 | natural leaf spray'];leafimg=next(n.image for n in leafmat.node_tree.nodes if n.type=='TEX_IMAGE')
rgba=np.empty(len(leafimg.pixels),np.float32);leafimg.pixels.foreach_get(rgba);rgba=rgba.reshape(-1,4)
mask=rgba[:,3]>.3;rgba[mask,:3]=np.clip(rgba[mask,:3]*np.array([1.37,1.28,1.25])+np.array([.025,.028,.018]),0,1)
leafimg.pixels.foreach_set(rgba.ravel());leafimg.update();leafimg.pack()
leafmat.node_tree.nodes.get('Principled BSDF').inputs['Roughness'].default_value=.90
# Additional foliage is allocated around the actual existing branch tips. Cards
# have pruned, alpha-cut silhouettes, no spherical plastic tree models.
def sprays(name,center,extent,number,scale=.48):
 vs=[];fs=[]
 for i in range(number):
  a=i*2.399963;z=1-2*(i+.5)/number;l=math.sqrt(max(0,1-z*z));r=random.uniform(.38,.95)
  c=Vector(tuple(np.array(center)+np.array(extent)*r*np.array([cos(a)*l,sin(a)*l,z])))
  a2=random.random()*2*pi;tilt=random.uniform(-.55,.55);u=Vector((cos(a2),sin(a2),tilt)).normalized();v=Vector((-sin(a2)*tilt,cos(a2)*tilt,1)).normalized()
  length=random.uniform(.7,1.2)*scale;u*=length;v*=length*random.uniform(.9,1.3);k=len(vs);vs.extend([tuple(c-u-v),tuple(c+u-v),tuple(c+u+v),tuple(c-u+v)]);fs.append((k,k+1,k+2,k+3))
 return mesh(name,vs,fs,[leafmat],uvs={4:[(0,0),(1,0),(1,1),(0,1)]})
# A single mature tree and a smaller ornamental at the courtyard edges,
# with extended trunk and broad crown clear of the pedestrian circulation.
bark=mat('V4 | natural bark',(.19,.13,.084),.95)
def limb(name,a,b,r1,r2):
 a=Vector(a);b=Vector(b);d=b-a;axis=d.normalized();u=axis.cross(Vector((1,0,0)))
 if u.length<.05:u=axis.cross(Vector((0,1,0)))
 u.normalize();v=axis.cross(u);vs=[tuple(p+r*(u*cos(i*pi/4)+v*sin(i*pi/4))) for p,r in [(a,r1),(b,r2)] for i in range(8)]
 return mesh(name,vs,[(i,(i+1)%8,(i+1)%8+8,i+8) for i in range(8)],[bark])
for o in list(col.objects):
 if o.name.startswith('CQ | courtyard canopy') or o.name.startswith('CQ | courtyard tree trunk'):bpy.data.objects.remove(o,do_unlink=True)
for x,y,h,r in [(-159,124,8.4,3.8),(-140,135,5.3,1.8)]:
 z=ground(x,y)
 limb('CQ | branching tree trunk',(x,y,z),(x+.19,y+.05,z+h*.66),.22 if h>6 else .12,.075)
 for j in range(9):
  a=j*2.399963;bx=x+cos(a)*r*.64;by=y+sin(a)*r*.64;bz=z+h*(.68+.17*(j%3)/2)
  limb('CQ | natural branch',(x+.1,y,z+h*.40),(bx,by,bz),.075,.022)
  sprays('CQ | mature crown', (bx,by,bz+.5),(r*.62,r*.60,h*.185),125,r*.22)
# Fill the gap in the 13m EQ tree, using recovered trunk bounds as guide.
for o in bpy.data.collections['Authored landmarks and landscaping'].all_objects:
 if o.type!='MESH' or 'trunks and branc' not in o.name or o.dimensions.z<8:continue
 pts=np.array([tuple(o.matrix_world@v.co) for v in o.data.vertices]);top=pts[pts[:,2]>np.percentile(pts[:,2],78)]
 if len(top)<20:continue
 for j,chunk in enumerate(np.array_split(top,4)):
  center=chunk.mean(axis=0);extent=np.clip((np.percentile(chunk,90,axis=0)-np.percentile(chunk,10,axis=0))/2,1.0,2.7)
  sprays('EQ | canopy at mature branch tips',center+np.array([0,0,.4]),extent,145,.76)
# Plant texture and individually modelled narrow leaves, grass heads and
# flowers in the mapped East Quad beds, not on walkable paths.
grassmats=[mat('V4 | ornamental grasses '+str(i),c,.93) for i,c in enumerate([(.24,.32,.076),(.32,.43,.105),(.18,.28,.068),(.40,.43,.19),(.48,.43,.25)])]
flowermats=[mat('V4 | perennial flowers '+str(i),c,.85) for i,c in enumerate([(.58,.42,.67),(.76,.72,.56),(.77,.59,.22)])]
def tuft_batch(name,centers):
 vs=[];fs=[];mi=[]
 for x,y,z,sz in centers:
  for j in range(random.randint(8,13)):
   a=random.random()*2*pi;h=sz*random.uniform(.55,1.2);w=random.uniform(.012,.036);lean=h*random.uniform(.17,.56);u=Vector((cos(a),sin(a),0));side=Vector((-sin(a),cos(a),0))*w;p=Vector((x,y,z));k=len(vs)
   vs.extend([tuple(p-side*.24),tuple(p+side*.24),tuple(p+u*lean*.37+Vector((0,0,h*.53))+side),tuple(p+u*lean+Vector((0,0,h))),tuple(p+u*lean*.37+Vector((0,0,h*.53))-side)])
   fs.extend([(k,k+1,k+2,k+4),(k+4,k+2,k+3)]);mi.extend([j%5,j%5])
  if random.random()<.30:
   for j in range(3):
    a=j*2.094;h=sz*1.25;cx=x+.14*cos(a);cy=y+.14*sin(a);k=len(vs);r=.035
    vs.extend([(cx-r,cy,z+h-.04),(cx+r,cy,z+h-.04),(cx,cy,z+h+.045),(cx,cy-r,z+h-.04),(cx,cy+r,z+h-.04)])
    fs.extend([(k,k+1,k+2),(k+3,k+4,k+2)]);mi.extend([5+j%3,5+j%3])
 return mesh(name,vs,fs,grassmats+flowermats,mi)
# Sample real foliage footprint vertices near the ground, preventing plants
# escaping original planted beds even where their shape is irregular.
for o in bpy.data.collections['Authored landmarks and landscaping'].all_objects:
 if o.type!='MESH' or 'planted bed' not in o.name or 'foliage' not in o.name:continue
 a=np.array([tuple(o.matrix_world@v.co) for v in o.data.vertices]);a=a[a[:,2]<np.min(a[:,2])+.6]
 if len(a)<20:continue
 keys=np.unique(np.floor(a[:,:2]/.42),axis=0);centers=[]
 for px,py in keys[::2]:
  x=float((px+.5)*.42);y=float((py+.5)*.42);centers.append((x,y,ground(x,y)+.12,random.uniform(.35,.76)))
 tuft_batch('EQ | mixed grasses and seasonal perennial drifts',centers)
# Smaller perennial beds only around the existing Academic Hub seats, behind
# seating (not across the entrance axis), and at original Rathdown island.
def cuboid(name,center,dims,material):
 x,y,z=center;a,b,c=[q/2 for q in dims]
 vs=[(x+i*a,y+j*b,z+k*c)for k in [-1,1]for j in [-1,1]for i in [-1,1]]
 return mesh(name,vs,[(0,2,3,1),(4,5,7,6),(0,1,5,4),(2,6,7,3),(0,4,6,2),(1,3,7,5)],[material])
earth=mat('V4 | planting bed soil',(.20,.15,.10));apply(earth,soil,1.2)
planter=mat('V4 | limestone planting edge',(.49,.48,.43));apply(planter,limestone,1,.85,vertical=True)
for x,y,wid in [(-262,111.1,2.6),(-256,111.1,2.6),(-219,108.1,2.6)]:
 z=ground(x,y);cuboid('AH | integrated low seat planter',(x,y,z+.13),(wid,.65,.26),planter);cuboid('AH | planted bed',(x,y,z+.28),(wid-.12,.53,.06),earth)
 tuft_batch('AH | ornamental grass and flowers',[(x+dx,y,z+.32,random.uniform(.3,.55)) for dx in np.arange(-wid/2+.18,wid/2-.1,.20)])
# Slate, limestone and paving use real-world dimensions on every face.
countuv=0
for o in s.objects:
 if o.type!='MESH' or not any(m and 'v4Scale' in m for m in o.data.materials):continue
 me=o.data;uv=me.uv_layers.get('Surface metres') or me.uv_layers.new(name='Surface metres',do_init=False)
 v=np.empty(len(me.vertices)*3,np.float32);me.vertices.foreach_get('co',v);mw=np.array(o.matrix_world);world=v.reshape(-1,3)@mw[:3,:3].T+mw[:3,3]
 ix=np.empty(len(me.loops),dtype=np.int32);me.loops.foreach_get('vertex_index',ix);coords=world[ix,:2].copy()
 for p in me.polygons:
  matx=me.materials[p.material_index];sl=slice(p.loop_start,p.loop_start+p.loop_total);scale=matx.get('v4Scale',matx.get('v3Scale',.625)) if matx else .625
  if matx and matx.get('v4Vertical',matx.get('v3Vertical',False)):
   n=o.matrix_world.to_3x3()@p.normal;ii=ix[sl]
   if abs(n.z)<.7:
    t=np.array([-n.y,n.x]);t/=max(np.linalg.norm(t),1e-8);coords[sl,0]=world[ii,:2]@t;coords[sl,1]=world[ii,2]
  coords[sl]*=scale
 uv.data.foreach_set('uv',coords.astype(np.float32).ravel());countuv+=1
# Preserve the editable authoring file, original geometry, existing textures
# and mapped context. All added work is native Blender mesh and PBR materials.
s['Revision']='V4 | restored East Quad anodised cladding, real-scale PBR surfaces, courtyard wall height correction, mature trees, layered seasonal planting, historic masonry, natural glazing.'
s['Architecture references']='https://www.mfsgroup.com/project/tu-dublin-academic-hub-grangegorman/ ; https://fcbstudios.com/projects/central-quad-for-tu-dublin/ ; https://www.ste.ie/east-quad-grangegorman-ahr-architects'
s.view_settings.look='AgX - Medium High Contrast'
bpy.ops.file.pack_all();bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(out/'Grangegorman-Campus-Architectural-v4.blend'),compress=True)
print('COMPLETE',len(assets),len(col.objects),countuv,'courtyard walls',count,flush=True)
