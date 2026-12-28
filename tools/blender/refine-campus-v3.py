import bpy, math, mathutils, numpy as np, pathlib, sys, json, random
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from math import sin,cos,pi
out=pathlib.Path(sys.argv[sys.argv.index('--')+1]);out.mkdir(exist_ok=True,parents=True)
s=bpy.context.scene
assets={o.get('assetName'):o for o in s.objects if o.get('role')=='authored-building'}
rng=np.random.default_rng(20261228); random.seed(20261228)
N=256; yy,xx=np.mgrid[0:N,0:N]/N
def noise(width):
 a=rng.normal(size=(N,N)); f=np.fft.fft2(a);r=np.hypot(np.fft.fftfreq(N)[:,None],np.fft.fftfreq(N)[None,:]);a=np.fft.ifft2(f*np.exp(-r*r/width**2)).real;return a/(a.std()+1e-8)
cloud=noise(.034);grain=noise(.32)
def image(name,rgb,non=False):
 im=bpy.data.images.new(name,width=N,height=N,alpha=False);im.colorspace_settings.name='Non-Color' if non else 'sRGB'
 a=np.ones((N,N,4),np.float32);a[:,:,:3]=np.clip(rgb,0,1);im.pixels.foreach_set(a.ravel());im.update();im.pack();return im
def stone(name,base,rows,cols,joint=.024,stagger=True,amp=.065):
 ri=np.floor(yy*rows).astype(int); u=xx*cols+(ri%2)*.5*stagger; ci=np.floor(u).astype(int)%cols
 px=u%1;py=(yy*rows)%1
 seam=np.minimum(np.minimum(px,1-px),np.minimum(py,1-py))
 g=np.clip(seam/joint,0,1);t=rng.uniform(-amp,amp,(rows,cols))[ri,ci]
 rgb=np.array(base)[None,None,:]*(1+t[:,:,None]+.025*cloud[:,:,None]+.022*grain[:,:,None])
 mortar=np.array(base)*.68
 rgb=rgb*g[:,:,None]+mortar*(1-g[:,:,None])
 height=g*.07+grain*.003;dx=(np.roll(height,-1,1)-np.roll(height,1,1))*.8;dy=(np.roll(height,-1,0)-np.roll(height,1,0))*.8
 normal=np.stack([-dx,-dy,np.ones_like(dx)],axis=-1);normal/=np.linalg.norm(normal,axis=-1,keepdims=True)
 return image(name,rgb),image(name+' normal',(normal+1)/2,True)
def plain(name,base,strength=.08):
 return image(name,np.array(base)[None,None,:]*(1+strength*cloud[:,:,None]+.035*grain[:,:,None]))
brick=stone('V3 | East Quad multi-tone grey buff brick',(.61,.57,.51),12,4,.038,True,.10) # repeat 1.0x.85m
stonegrey=stone('V3 | honed Kilkenny limestone ashlar',(.65,.65,.63),4,2,.020,True,.047)
precast=stone('V3 | warm-grey precast stone',(.72,.72,.69),2,2,.018,False,.022)
pavers=stone('V3 | granite campus flags',(.57,.565,.54),6,4,.025,True,.046)
setts=stone('V3 | fine granite setts',(.55,.55,.53),8,5,.032,True,.07)
roof=plain('V3 | weathered roof membrane',(.33,.355,.36),.065)
grass=plain('V3 | mixed fescue lawn',(.28,.39,.20),.12)
asphalt=plain('V3 | fine asphalt aggregate',(.255,.26,.26),.05)
harling=plain('V3 | pale lime harling',(.69,.675,.64),.034)
leaf=plain('V3 | broadleaf green',(.31,.43,.22),.15)
def material(name,color,rough=0.85,metal=0):
 m=bpy.data.materials.get(name) or bpy.data.materials.new(name);m.use_nodes=True;n=next(x for x in m.node_tree.nodes if x.type=='BSDF_PRINCIPLED');n.inputs['Base Color'].default_value=(*color,1);n.inputs['Roughness'].default_value=rough;n.inputs['Metallic'].default_value=metal;m.diffuse_color=(*color,1);return m
def apply(m,tex,scale,rough=.86,metal=0,vertical=False):
 if not m:return
 m.use_nodes=True;nt=m.node_tree;bs=next(n for n in nt.nodes if n.type=='BSDF_PRINCIPLED')
 # Only disconnect the affected surface channels; keep original texture assets packed.
 for key in ['Base Color','Normal']:
  for l in list(bs.inputs[key].links):nt.links.remove(l)
 uv=nt.nodes.new('ShaderNodeUVMap');uv.uv_map='Surface metres'
 ims=tex if isinstance(tex,tuple) else (tex,)
 t=nt.nodes.new('ShaderNodeTexImage');t.image=ims[0];nt.links.new(uv.outputs[0],t.inputs[0]);nt.links.new(t.outputs['Color'],bs.inputs['Base Color'])
 if len(ims)>1:
  t=nt.nodes.new('ShaderNodeTexImage');t.image=ims[1];nt.links.new(uv.outputs[0],t.inputs[0]);nm=nt.nodes.new('ShaderNodeNormalMap');nm.uv_map='Surface metres';nm.inputs['Strength'].default_value=.65;nt.links.new(t.outputs['Color'],nm.inputs['Color']);nt.links.new(nm.outputs[0],bs.inputs['Normal'])
 bs.inputs['Roughness'].default_value=rough;bs.inputs['Metallic'].default_value=metal;m['v3Scale']=scale;m['v3Vertical']=vertical
# Replace exaggerated posterized brick with detailed courses; keep original geometry and gold panel pattern.
for m in list(bpy.data.materials):
 name=m.name
 if name.startswith('Surface ffffff c766ca') or name.startswith('Surface ffffff 059345'):apply(m,brick,1.0,.90,vertical=True)
 elif name.startswith('Surface c5c2b7 10290a'):apply(m,harling,.75,.93,vertical=True)
 elif name.startswith(('Surface 858a86','Surface c8c6bf','Surface 9f9e94')):apply(m,stonegrey,.55,.80,vertical=True)
 elif name.startswith(('Surface b9b4a7','Surface c9beb0 26b449','CQ | warm reconstituted')):apply(m,precast,.55,.83,vertical=True)
 elif name.startswith('Surface 686966'):apply(m,roof,.6)
 elif name.startswith('Surface ffffff 68da30'):apply(m,pavers,.55)
 elif name.startswith('Surface 8eaa76'):apply(m,grass,.44,.96)
 elif name.startswith('Surface 52666e'):apply(m,asphalt,1.2,.96)
 elif name.startswith('Surface ffffff 56156b'):apply(m,pavers,.6)
 elif name.startswith(('Surface ffffff 076056','Surface ffffff c9ca61')):apply(m,setts,.7)
 elif name.startswith(('Surface 85a76f','Surface 6a925e')):apply(m,leaf,1.0,.95)
# Improved courtyard ground, placed only within the surveyed open roof-plan of the
# recovered massing. Existing entrance/stair geometry is retained, no geometry is removed.
col=bpy.data.collections.new('V3 | Central Quad landscape and campus planting');s.collection.children.link(col)
lawnmat=material('V3 | lawn',(.11,.18,.065));apply(lawnmat,grass,.44,.96)
pavemat=material('V3 | granite flags',(.36,.36,.33));apply(pavemat,pavers,.55)
edge=material('V3 | limestone seat walls',(.45,.44,.41));apply(edge,stonegrey,.55,vertical=True)
wood=material('V3 | oiled timber',(.22,.115,.052),.68)
steel=material('V3 | powder-coated steel',(.045,.054,.052),.65,.3)
leafmats=[material('V3 | leaf canopy '+str(i),c,.9) for i,c in enumerate([(.095,.19,.055),(.15,.26,.087),(.20,.31,.11),(.26,.35,.13)])]
bark=material('V3 | bark',(.13,.092,.057),.98)
def mesh(name,verts,faces,mats,inds=None):
 m=bpy.data.meshes.new(name);m.from_pydata(verts,[],faces);m.update()
 for mat in mats:m.materials.append(mat)
 if inds:
  for p,i in zip(m.polygons,inds):p.material_index=i
 o=bpy.data.objects.new(name,m);col.objects.link(o);return o
def bvh(obs):
 vs=[];fs=[]
 for o in obs:
  k=len(vs);vs.extend(o.matrix_world@v.co for v in o.data.vertices);fs.extend(tuple(k+i for i in p.vertices) for p in o.data.polygons)
 return BVHTree.FromPolygons(vs,fs)
terrain=bvh([o for o in bpy.data.collections['Terrain and campus grading'].all_objects if o.type=='MESH'])
def ground(x,y):
 p,*_=terrain.ray_cast(Vector((x,y,40)),Vector((0,0,-1)),80);return p.z if p else 0
cq=bvh([o for o in assets['Central Quad'].children_recursive if o.type=='MESH'])
def clear(x,y):
 p,*_=cq.ray_cast(Vector((x,y,40)),Vector((0,0,-1)),80);return p is None or p.z<.3
# 24 x 16m central grass garden and granite perimeter. Inspect massing to
# reject every cell that overlaps a recovered building or elevated court.
for name,rect,mat,lift in [('CQ | granite courtyard',(-166,-126,116,146),pavemat,.045),('CQ | central lawn',(-162,-137,121,139),lawnmat,.065)]:
 x0,x1,y0,y1=rect;vs=[];fs=[]
 for x in range(x0,x1):
  for y in range(y0,y1):
   if not all(clear(a,b) for a,b in [(x-.15,y-.15),(x+1.15,y-.15),(x-.15,y+1.15),(x+1.15,y+1.15),(x+.5,y+.5)]):continue
   k=len(vs);vs.extend([(a,b,ground(a,b)+lift) for a,b in [(x,y),(x+1,y),(x+1,y+1),(x,y+1)]]);fs.append((k,k+1,k+2,k+3))
 if fs:mesh(name,vs,fs,[mat])
def cube(name,center,dims,mat):
 x,y,z=center;a,b,c=[d/2 for d in dims];v=[(x+i*a,y+j*b,z+k*c)for k in [-1,1]for j in [-1,1]for i in [-1,1]]
 return mesh(name,v,[(0,2,3,1),(4,5,7,6),(0,1,5,4),(2,6,7,3),(0,4,6,2),(1,3,7,5)],[mat])
for x,y in [(-160,119.7),(-151,119.7),(-142,119.7),(-160,140.7),(-151,140.7),(-142,140.7)]:
 if not all(clear(x+a,y+b) for a,b in [(-1.5,0),(1.5,0),(0,0)]):continue
 z=ground(x,y)
 for dx in [-.95,.95]:cube('CQ | limestone bench plinth',(x+dx,y,z+.23),(.3,.52,.46),edge)
 for dy in [-.20,-.10,0,.10,.20]:cube('CQ | timber seat slat',(x,y+dy,z+.49),(2.65,.088,.08),wood)
# Natural foliage geometry using layered irregular low-poly crowns, rather than
# spherical plastic trees or cost-heavy individual leaves.
def crown(name,x,y,z,r,h):
 vs=[];fs=[];mi=[]
 for j in range(13):
  a=j*2.399963;rad=r*(.25+.46*(j%4)/3);cx=x+cos(a)*rad;cy=y+sin(a)*rad;cz=z+h*.55+(j%5-2)*h*.11
  rr=r*random.uniform(.39,.65);hh=h*random.uniform(.23,.36);k=len(vs)
  vs.append((cx,cy,cz+hh))
  for ring,zz in [(0.8,.42),(1.,0),(.72,-.55)]:
   for q in range(8):
    ang=2*pi*q/8+j*.8;rv=rr*ring*random.uniform(.8,1.18);vs.append((cx+cos(ang)*rv,cy+sin(ang)*rv,cz+zz*hh))
  vs.append((cx,cy,cz-hh))
  for q in range(8):
   fs.append((k,k+1+q,k+1+(q+1)%8));mi.append(random.randrange(1,4))
   for ring in range(2):
    b=k+1+ring*8;d=b+8;fs.append((b+q,d+q,d+(q+1)%8,b+(q+1)%8));mi.append(random.randrange(4))
   b=k+17;fs.append((b+q,k+25,b+(q+1)%8));mi.append(random.randrange(3))
 o=mesh(name,vs,fs,leafmats,mi)
 for p in o.data.polygons:p.use_smooth=True
 return o
def tree(x,y,h=4.5):
 z=ground(x,y);vs=[];fs=[]
 for height,r in [(0,.14),(h*.72,.055)]:
  for q in range(8):vs.append((x+cos(q*pi/4)*r,y+sin(q*pi/4)*r,z+height))
 for q in range(8):fs.append((q,(q+1)%8,(q+1)%8+8,q+8))
 mesh('CQ | courtyard tree trunk',vs,fs,[bark]);crown('CQ | courtyard canopy',x,y,z+h*.38,h*.32,h*.67)
for x,y in [(-159,124),(-140,135)]:
 if clear(x,y):tree(x,y,4.7)
# Canopies over recovered mature East Quad trunks (not hedge trunks), preserving
# source tree positions. Group connected clusters of terminal branches by 2.5m cells.
for o in bpy.data.collections['Authored landmarks and landscaping'].all_objects:
 if o.type!='MESH' or 'trunks and branches' not in o.name or o.dimensions.z<3:continue
 pts=np.array([tuple(o.matrix_world@v.co) for v in o.data.vertices]);base=pts[:,2].min();top=pts[pts[:,2]>base+2.7]
 if len(top)<8:continue
 keys=np.floor(top[:,:2]/2.8).astype(int)
 for key in np.unique(keys,axis=0):
  a=top[np.all(keys==key,axis=1)]
  if len(a)<45:continue
  x,y=a[:,:2].mean(axis=0);z=float(np.percentile(a[:,2],35));h=float(np.clip(a[:,2].max()-z+1.5,1.6,3))
  crown('EQ | foliage at recovered mature tree',float(x),float(y),z-.5,1.15,h)
# Metre UVs for all updated materials, using face-local dominant axis on walls.
count=0
for o in s.objects:
 if o.type!='MESH' or not any(m and 'v3Scale' in m for m in o.data.materials):continue
 me=o.data;uv=me.uv_layers.get('Surface metres') or me.uv_layers.new(name='Surface metres',do_init=False)
 v=np.empty(len(me.vertices)*3,np.float32);me.vertices.foreach_get('co',v);mw=np.array(o.matrix_world);world=v.reshape(-1,3)@mw[:3,:3].T+mw[:3,3]
 ix=np.empty(len(me.loops),dtype=np.int32);me.loops.foreach_get('vertex_index',ix)
 coords=world[ix,:2].copy()
 for p in me.polygons:
  mat=me.materials[p.material_index];sl=slice(p.loop_start,p.loop_start+p.loop_total);scale=mat.get('v3Scale',.625) if mat else .625
  if mat and mat.get('v3Vertical'):
   n=o.matrix_world.to_3x3()@p.normal;ii=ix[sl]
   if abs(n.z)<.7:
    # wall metres projected along the face's horizontal tangent, no diagonal stretch
    t=np.array([-n.y,n.x]);t/=max(np.linalg.norm(t),1e-8);coords[sl,0]=world[ii,:2]@t;coords[sl,1]=world[ii,2]
  coords[sl]*=scale
 uv.data.foreach_set('uv',coords.astype(np.float32).ravel());count+=1
# Color-managed natural light. No change to building placement or historic geometry.
s['Revision']='V3 environment production pass; real-scale masonry, paving, courtyards, plantings, recovered public realm; not a measured landscape survey.'
s['Architecture references']='https://www.mfsgroup.com/project/tu-dublin-academic-hub-grangegorman/ ; https://fcbstudios.com/projects/central-quad-for-tu-dublin/'
s.view_settings.look='AgX - Medium High Contrast'
bpy.ops.file.pack_all();bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(out/'Grangegorman-Campus-Architectural-v3.blend'),compress=True)
print('COMPLETE',len(assets),len(col.objects),count,flush=True)
