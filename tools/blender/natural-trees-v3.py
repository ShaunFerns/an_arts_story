import bpy,sys,numpy as np,math,random
from mathutils import Vector
from math import sin,cos,pi
rng=np.random.default_rng(4332);random.seed(4332)
n=256
yy,xx=np.mgrid[0:n,0:n]/(n-1)
rgba=np.zeros((n,n,4),np.float32)
# A procedurally painted irregular, tapered leaf spray. Alpha is the actual
# silhouette, not a green billboard. Colour variation and fine midribs are baked.
# Curved stem with eight alternate lateral twigs.
stem=(abs(xx-.5-.08*(yy-.5))<.007)&(yy>.05)&(yy<.94)
rgba[stem]=(.30,.23,.13,1)
for j in range(10):
 t=.14+j*.077
 for side in (-1,1):
  length=.32*(1-abs(t-.49)*1.25)
  end=(.5+side*length,t+.105)
  start=(.5+.08*(t-.5),t)
  dx,dy=end[0]-start[0],end[1]-start[1]
  f=np.clip(((xx-start[0])*dx+(yy-start[1])*dy)/(dx*dx+dy*dy),0,1)
  dist=np.hypot(xx-start[0]-f*dx,yy-start[1]-f*dy)
  branch=dist<.0035
  rgba[branch]=(.29,.25,.13,1)
  for k in range(3):
   a=(k+.55)/3;cx=start[0]+dx*a;cy=start[1]+dy*a
   ang=math.atan2(dy,dx)+side*rng.uniform(-.75,.65)
   # tapered pointed elliptical leaves, serrated outline
   rr=rng.uniform(.065,.10);ww=rng.uniform(.027,.047)
   X=(xx-cx)*cos(ang)+(yy-cy)*sin(ang);Y=-(xx-cx)*sin(ang)+(yy-cy)*cos(ang)
   outline=(X/rr)**2+(Y/ww)**2 < (1+.075*np.cos(X*190))
   base=np.array([rng.uniform(.20,.32),rng.uniform(.36,.48),rng.uniform(.105,.18)])
   grad=(.88+.20*(Y/ww)+.06*np.sin(X*180))
   rgba[outline,:3]=np.clip(base*grad[outline,None],0,1)
   rgba[outline,3]=1
   vein=outline&(abs(Y)<.0017)&(abs(X)<rr*.83);rgba[vein,:3]=base*1.23
im=bpy.data.images.new('V3 | natural broadleaf spray RGBA',width=n,height=n,alpha=True);im.colorspace_settings.name='sRGB';im.pixels.foreach_set(rgba.ravel());im.update();im.pack()
mat=bpy.data.materials.new('V3 | natural leaf spray');mat.use_nodes=True;nt=mat.node_tree;bs=nt.nodes.get('Principled BSDF');t=nt.nodes.new('ShaderNodeTexImage');t.image=im;uvnode=nt.nodes.new('ShaderNodeUVMap');uvnode.uv_map='UVMap';nt.links.new(uvnode.outputs[0],t.inputs[0]);nt.links.new(t.outputs['Color'],bs.inputs['Base Color']);nt.links.new(t.outputs['Alpha'],bs.inputs['Alpha']);bs.inputs['Roughness'].default_value=.94;mat.diffuse_color=(.17,.30,.083,1);mat.use_backface_culling=False;mat.surface_render_method='DITHERED'
col=bpy.data.collections['V3 | Central Quad landscape and campus planting']
old=[o for o in col.objects if 'canopy' in o.name or 'foliage at recovered mature tree' in o.name]
# Reconstruct foliage around the exact existing crown positions using
# internally overlapping sprays and a more fine-grained outline.
nverts=nfaces=0
for o in old:
 pts=np.array([tuple(o.matrix_world@Vector(v)) for v in o.bound_box]);center=pts.mean(axis=0);extent=(pts.max(axis=0)-pts.min(axis=0))/2;verts=[];faces=[]
 # Uniform ellipsoid sample with more foliage near outer silhouette, interleaved orientations.
 for i in range(125):
  a=i*2.399963;z=1-2*(i+.5)/125;l=math.sqrt(max(0,1-z*z));r=random.uniform(.38,.93)
  p=Vector(tuple(center+extent*r*np.array([cos(a)*l,sin(a)*l,z])))
  a2=random.random()*2*pi;tilt=random.uniform(-.7,.7);u=Vector((cos(a2),sin(a2),tilt)).normalized();v=Vector((-sin(a2)*tilt,cos(a2)*tilt,1)).normalized()
  scale=random.uniform(.30,.63)*max(.8,max(extent[:2]))
  u*=scale;v*=scale*random.uniform(.9,1.3);k=len(verts);verts.extend([tuple(p-u-v),tuple(p+u-v),tuple(p+u+v),tuple(p-u+v)]);faces.append((k,k+1,k+2,k+3))
 me=bpy.data.meshes.new(o.name+' | leaf geometry');me.from_pydata(verts,[],faces);me.update();me.materials.append(mat);uv=me.uv_layers.new(name='UVMap')
 for p in me.polygons:
  for i,q in enumerate([(0,0),(1,0),(1,1),(0,1)]):uv.data[p.loop_start+i].uv=q
 obj=bpy.data.objects.new(o.name+' | broadleaf sprays',me);col.objects.link(obj)
 bpy.data.objects.remove(o,do_unlink=True);nverts+=len(verts);nfaces+=len(faces)
# Low limestone and timber seats soften the broad library forecourt without
# obstructing the entrance axis. Placement is an environment-design study.
def box(name,loc,dimensions,mat):
 x,y,z=loc;a,b,c=[q/2 for q in dimensions];vs=[(x+i*a,y+j*b,z+k*c) for k in (-1,1) for j in (-1,1) for i in (-1,1)]
 me=bpy.data.meshes.new(name);me.from_pydata(vs,[],[(0,2,3,1),(4,5,7,6),(0,1,5,4),(2,6,7,3),(0,4,6,2),(1,3,7,5)]);me.update();me.materials.append(mat)
 obj=bpy.data.objects.new(name,me);col.objects.link(obj)
seat=bpy.data.materials['V3 | oiled timber'];limestone=bpy.data.materials.new('V3 | library seating stone');limestone.diffuse_color=(.42,.42,.40,1);limestone.use_nodes=True;limestone.node_tree.nodes.get('Principled BSDF').inputs['Base Color'].default_value=(.42,.42,.40,1)
for x,y in [(-262,110),(-256,110),(-219,107)]:
 for dx in [-.95,.95]:box('AH | stone seat support',(x+dx,y,.24),(.32,.54,.48),limestone)
 for dy in [-.21,-.105,0,.105,.21]:box('AH | timber bench slat',(x,y+dy,.52),(2.65,.094,.07),seat)
bpy.context.scene['Revision']='V3 environment production pass with original natural leaf-spray textures; reference-informed architectural and landscape exterior, not survey-grade.'
bpy.ops.file.pack_all();bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=sys.argv[sys.argv.index('--')+1],compress=True)
print('Leaf-spray geometry',len(old),'canopies',nverts,'vertices',nfaces,'quads')
