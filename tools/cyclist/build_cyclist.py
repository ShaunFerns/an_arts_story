"""Original stylised campus commuter, fully skinned rider and articulated hybrid bicycle.
Blender 4.x. Metres, +Y forward, Z up; exported glTF: -Z forward, Y up.
Run blender -b --python-exit-code 1 --python build_cyclist.py -- output
"""
import bpy, math, sys, json
from pathlib import Path
from mathutils import Vector, Matrix, Quaternion
from mathutils.kdtree import KDTree
import numpy as np
from collections import defaultdict
from math import sin, cos, pi, tau
V=Vector
out=Path(sys.argv[sys.argv.index('--')+1] if '--' in sys.argv else 'output').resolve();out.mkdir(parents=True,exist_ok=True)
bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
for a in list(bpy.data.actions): bpy.data.actions.remove(a)

# Palette is authored in linear RGB; all materials export as standard PBR.
def M(name,c,rough=.65,metal=0):
 m=bpy.data.materials.new(name);m.diffuse_color=(*c,1);m.use_nodes=True
 p=m.node_tree.nodes.get('Principled BSDF');p.inputs['Base Color'].default_value=(*c,1);p.inputs['Roughness'].default_value=rough;p.inputs['Metallic'].default_value=metal
 return name,m
mats=dict([M('Pine green shell',(.022,.095,.102)),M('Jacket seam',(.013,.034,.038)),M('Warm saffron trim',(.47,.25,.074)),M('Dark slate trousers',(.038,.061,.084)),M('Trouser seam',(.031,.041,.052)),M('Warm skin',(.42,.235,.145)),M('Skin shadow',(.24,.102,.056)),M('Hair',(.066,.035,.021)),M('Eye white',(.8,.78,.70),.42),M('Eye iris',(.027,.047,.044),.28),M('Shoe fabric',(.055,.078,.081)),M('Ivory rubber',(.73,.71,.62)),M('Shoe rubber',(.034,.04,.043)),M('Helmet sandstone',(.065,.095,.103)),M('Helmet vents',(.023,.035,.039)),M('Backpack ochre',(.185,.103,.057)),M('Bag trim',(.072,.048,.036)),M('Frame enamel',(.027,.16,.22),.25,.25),M('Frame highlight',(.2,.52,.62),.3,.15),M('Tyre',(.022,.025,.025),.85),M('Tyre sidewall',(.055,.049,.043),.83),M('Brushed alloy',(.50,.54,.56),.35,.8),M('Spoke steel',(.35,.42,.45),.35,.7),M('Black anodised',(.037,.045,.052),.43,.45),M('Saddle and grips',(.035,.040,.045),.8),M('Reflector red',(.61,.038,.026),.27),M('Reflector cream',(.80,.73,.51),.31)])

# PBR textures are created procedurally and packed in the editable blend/GLB.
# Tiled fabric detail, not flat colours: small weave, irregular fibre and micro normal.
def packed_texture(name,arr,noncolor=False):
 h,w,_=arr.shape; im=bpy.data.images.new(name,width=w,height=h,alpha=True)
 im.colorspace_settings.name='Non-Color' if noncolor else 'sRGB'
 im.pixels.foreach_set(np.asarray(arr,dtype=np.float32).reshape(-1));im.update();im.pack();return im
Ntex=256
yy,xx=np.meshgrid(np.arange(Ntex),np.arange(Ntex),indexing='ij')
rng=np.random.default_rng(42)
weave=np.sin(2*np.pi*xx/8)*np.cos(2*np.pi*yy/8)*.026
noise=(rng.random((Ntex,Ntex))-.5)*.045
pattern=weave+noise
# Normal texture uses tiny alternating fibres, preserving natural softness.
dx=(np.roll(pattern,-1,1)-np.roll(pattern,1,1))*.30
dy=(np.roll(pattern,-1,0)-np.roll(pattern,1,0))*.30
nrm=np.stack([.5+dx,.5+dy,np.ones_like(dx),np.ones_like(dx)],axis=-1)
normaltex=packed_texture('Woven fabric micro-normal',nrm,True)
for name in ['Pine green shell','Dark slate trousers','Backpack ochre','Bag trim','Shoe fabric']:
 m=mats[name];nodes=m.node_tree.nodes;links=m.node_tree.links;bs=nodes.get('Principled BSDF')
 c=np.array(m.diffuse_color[:3]);variation=np.clip(c[None,None,:]*(1+pattern[:,:,None]),0,1)
 base=packed_texture(name+' woven albedo',np.concatenate([variation,np.ones((Ntex,Ntex,1))],axis=2))
 tex=nodes.new('ShaderNodeTexImage');tex.image=base;tex.extension='REPEAT';links.new(tex.outputs['Color'],bs.inputs['Base Color'])
 n=nodes.new('ShaderNodeTexImage');n.image=normaltex;n.extension='REPEAT'
 mapn=nodes.new('ShaderNodeNormalMap');mapn.inputs['Strength'].default_value=.28;links.new(n.outputs['Color'],mapn.inputs['Color']);links.new(mapn.outputs['Normal'],bs.inputs['Normal'])
 bs.inputs['Sheen Weight'].default_value=.14
for name in ('Frame enamel','Helmet sandstone'):
 bs=mats[name].node_tree.nodes.get('Principled BSDF')
 bs.inputs['Coat Weight'].default_value=.34;bs.inputs['Coat Roughness'].default_value=.26
bs=mats['Warm skin'].node_tree.nodes.get('Principled BSDF');bs.inputs['Subsurface Weight'].default_value=.08
# Skeleton in seated rest configuration. Two-bone geometry is solved against real pedals/grips.
side={'L':1,'R':-1}
rear=V((0,-.56,.345));front=V((0,.59,.345));bb=V((0,-.01,.36));crankRadius=.165
steerHead=V((0,.44,.84));steerTail=V((0,.57,.40));steerAxis=(steerTail-steerHead).normalized()
hips={s:V((sg*.09,-.30,1.065)) for s,sg in side.items()}
shoulders={s:V((sg*.185,.145,1.445)) for s,sg in side.items()}
grips={s:V((sg*.275,.55,1.045)) for s,sg in side.items()}
def pedal_point(s,angle=0):
 sg=side[s];return bb+V((sg*.178,sg*crankRadius*sin(angle),sg*crankRadius*cos(angle)))
def ankle(s,angle=0):
 return pedal_point(s,angle)+V((0,-.055,.052))
def solve(a,c,l1,l2,bend):
 d=c-a;dist=d.length;u=d.normalized()
 x=(l1*l1-l2*l2+dist*dist)/(2*dist);h=math.sqrt(max(0,l1*l1-x*x))
 p=V(bend)-u*V(bend).dot(u);p.normalize()
 return a+u*x+p*h
def knee(s,angle=0):return solve(hips[s],ankle(s,angle),.445,.435,(side[s]*.08,1,.06))
def elbow(s,grip=None):return solve(shoulders[s],grips[s] if grip is None else grip,.315,.30,(side[s]*.10,-.1,-1))
B={}
def bone(n,h,t,parent=None):B[n]=(V(h),V(t),parent);return n
bone('Root',(0,0,0),(0,0,.2))
bone('BikeFrame',bb,bb+V((0,0,.18)),'Root')
bone('Steer',steerHead,steerTail,'BikeFrame')
bone('FrontWheel',front,front+V((.15,0,0)),'Steer')
bone('RearWheel',rear,rear+V((.15,0,0)),'BikeFrame')
bone('Crank',bb,bb+V((.15,0,0)),'BikeFrame')
for s in side:
 p=pedal_point(s);bone('Pedal.'+s,p,p+V((.10,0,0)),'Crank')
bone('Pelvis',(0,-.305,1.045),(0,-.235,1.16),'Root')
bone('Spine',(0,-.235,1.16),(0,.045,1.36),'Pelvis')
bone('Chest',(0,.045,1.36),(0,.145,1.46),'Spine')
bone('Neck',(0,.145,1.46),(0,.18,1.535),'Chest')
bone('Head',(0,.18,1.535),(0,.205,1.735),'Neck')
for s in side:
 h,k,a=hips[s],knee(s),ankle(s)
 bone('Thigh.'+s,h,k,'Pelvis');bone('Shin.'+s,k,a,'Thigh.'+s);bone('Foot.'+s,a,a+V((0,.16,0)),'Shin.'+s)
 h,k,a=shoulders[s],elbow(s),grips[s]
 bone('UpperArm.'+s,h,k,'Chest');bone('Forearm.'+s,k,a,'UpperArm.'+s);bone('Hand.'+s,a,a+V((0,.08,-.015)),'Forearm.'+s)

ar=bpy.data.armatures.new('Commuter skeleton');rig=bpy.data.objects.new('TU_Cyclist_Rig',ar);bpy.context.collection.objects.link(rig);bpy.context.view_layer.objects.active=rig;rig.select_set(True);bpy.ops.object.mode_set(mode='EDIT')
for n,(h,t,p) in B.items():
 b=ar.edit_bones.new(n);b.head=h;b.tail=t
 if p:b.parent=ar.edit_bones[p]
bpy.ops.object.mode_set(mode='OBJECT');rig.show_in_front=True;ar.display_type='OCTAHEDRAL'
for b in rig.pose.bones:b.rotation_mode='QUATERNION'

# Collect indexed smooth geometry into just two skinned meshes; vertices carry explicit bone weights.
class Geo:
 def __init__(self):self.v=[];self.f=[];self.fm=[];self.w=[]
 def add(self,vs,fs,material,weights):
  n=len(self.v);self.v.extend([tuple(x) for x in vs]);self.f.extend([tuple(i+n for i in f) for f in fs]);self.fm.extend([material]*len(fs))
  self.w.extend([weights]*len(vs) if isinstance(weights,dict) else weights)
 def remesh_material(self,material,voxel,keep_faces,smooth_iters=5):
  # Union overlapping garment components into a seamless skin; transfer the
  # pre-authored skeletal influences to the resulting sculpted/retopologised surface.
  faces=[f for f,m in zip(self.f,self.fm) if m==material]
  used=sorted(set(i for f in faces for i in f));index={i:j for j,i in enumerate(used)}
  vs=[self.v[i] for i in used];fs=[tuple(index[i] for i in f) for f in faces]
  me=bpy.data.meshes.new('GarmentUnion');me.from_pydata(vs,[],fs);me.update()
  ob=bpy.data.objects.new('GarmentUnion',me);bpy.context.collection.objects.link(ob)
  bpy.ops.object.select_all(action='DESELECT');ob.select_set(True);bpy.context.view_layer.objects.active=ob
  bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.mesh.normals_make_consistent(inside=False);bpy.ops.object.mode_set(mode='OBJECT')
  ob.data.remesh_voxel_size=voxel;ob.data.use_remesh_preserve_volume=True
  bpy.ops.object.voxel_remesh()
  sm=ob.modifiers.new('Smooth tailored garment','SMOOTH');sm.factor=.65;sm.iterations=smooth_iters
  bpy.ops.object.modifier_apply(modifier=sm.name)
  if len(ob.data.polygons)>keep_faces:
   dec=ob.modifiers.new('Mobile retopology','DECIMATE');dec.ratio=min(1.,keep_faces/len(ob.data.polygons))
   bpy.ops.object.modifier_apply(modifier=dec.name)
  # Transfer normalized inverse-distance skeletal weights from nearby source vertices.
  kd=KDTree(len(vs))
  for j,v in enumerate(vs):kd.insert(V(v),j)
  kd.balance()
  nv=[tuple(v.co) for v in ob.data.vertices];nf=[tuple(f.vertices) for f in ob.data.polygons];nw=[]
  for pos in nv:
   nearest=kd.find_n(V(pos),5);w=defaultdict(float)
   for _,j,dist in nearest:
    d=1/max(.004,dist)**2
    for bn,value in self.w[used[j]].items():w[bn]+=d*value
   w=dict(sorted(w.items(),key=lambda x:-x[1])[:4]);total=sum(w.values());nw.append({bn:v/total for bn,v in w.items()})
  bpy.data.objects.remove(ob,do_unlink=True)
  remaining=[(f,m) for f,m in zip(self.f,self.fm) if m!=material]
  active=sorted(set(i for f,m in remaining for i in f));mp={old:new for new,old in enumerate(active)}
  self.v=[self.v[i] for i in active];self.w=[self.w[i] for i in active]
  self.f=[tuple(mp[i] for i in f) for f,m in remaining];self.fm=[m for f,m in remaining]
  self.add(nv,nf,material,nw)
  print('CONTINUOUS GARMENT',material,len(nv),len(nf),flush=True)
 def object(self,name):
  me=bpy.data.meshes.new(name);me.from_pydata(self.v,[],self.f);me.update()
  o=bpy.data.objects.new(name,me);bpy.context.collection.objects.link(o)
  names=list(dict.fromkeys(self.fm));idx={n:i for i,n in enumerate(names)}
  for n in names:me.materials.append(mats[n])
  for f,n in zip(me.polygons,self.fm):f.material_index=idx[n];f.use_smooth=True
  # Seamless repeating texels projected in metres by the dominant face axis.
  uv=me.uv_layers.new(name='SurfaceUV')
  for f in me.polygons:
   axis=max(range(3),key=lambda a:abs(f.normal[a]));axes=[a for a in range(3) if a!=axis]
   for li in f.loop_indices:
    v=me.vertices[me.loops[li].vertex_index].co
    uv.data[li].uv=(v[axes[0]]*14,v[axes[1]]*14)
  groups={n:o.vertex_groups.new(name=n) for n in B}
  for i,w in enumerate(self.w):
   for n,val in w.items():
    if val>1e-5:groups[n].add([i],val,'REPLACE')
  mod=o.modifiers.new('Skeletal skinning','ARMATURE');mod.object=rig;mod.use_deform_preserve_volume=True;o.parent=rig
  return o
rider=Geo();bike=Geo()
def W(n):return {n:1.0}
def basis(d):
 d=V(d).normalized();u=V((1,0,0))
 if abs(d.dot(u))>.92:u=V((0,0,1))
 u=(u-d*u.dot(d)).normalized();v=d.cross(u).normalized()
 return u,v
def tube(g,points,radii,mat,weights,N=12):
 ps=[V(p) for p in points];vs=[];ws=[];fs=[]
 if isinstance(weights,dict):weights=[weights]*len(ps)
 for i,p in enumerate(ps):
  d=(ps[min(i+1,len(ps)-1)]-ps[max(i-1,0)]).normalized();u,v=basis(d)
  a,b=(radii[i],radii[i]) if isinstance(radii[i],(float,int)) else radii[i]
  for j in range(N):
   t=tau*j/N;vs.append(p+a*cos(t)*u+b*sin(t)*v);ws.append(weights[i])
 for i in range(len(ps)-1):
  for j in range(N):fs.append((i*N+j,i*N+(j+1)%N,(i+1)*N+(j+1)%N,(i+1)*N+j))
 fs.extend([tuple(reversed(range(N))),tuple((len(ps)-1)*N+j for j in range(N))])
 g.add(vs,fs,mat,ws)
def link(g,a,b,r,mat,bn,N=12,r2=None):
 tube(g,[a,b],[r,r if r2 is None else r2],mat,W(bn),N)
def ell(g,c,sc,mat,bn,N=20,K=12,rot=None):
 c=V(c);vs=[];fs=[]
 # unique poles plus latitude rings
 vs.append(c+V((0,0,-sc[2])) if rot is None else c+rot@V((0,0,-sc[2])))
 for i in range(1,K):
  phi=-pi/2+pi*i/K
  for j in range(N):
   t=tau*j/N;v=V((sc[0]*cos(phi)*cos(t),sc[1]*cos(phi)*sin(t),sc[2]*sin(phi)))
   vs.append(c+(rot@v if rot else v))
 vs.append(c+V((0,0,sc[2])) if rot is None else c+rot@V((0,0,sc[2])))
 for j in range(N):fs.append((0,1+(j+1)%N,1+j))
 for i in range(K-2):
  for j in range(N):fs.append((1+i*N+j,1+i*N+(j+1)%N,1+(i+1)*N+(j+1)%N,1+(i+1)*N+j))
 top=len(vs)-1
 for j in range(N):fs.append((top,top-N+j,top-N+(j+1)%N))
 g.add(vs,fs,mat,W(bn))
def tor(g,c,R,r,mat,bn,N=64,K=10):
 c=V(c);vs=[];fs=[]
 for i in range(N):
  a=tau*i/N
  for j in range(K):
   b=tau*j/K;vs.append(c+V((r*sin(b),(R+r*cos(b))*cos(a),(R+r*cos(b))*sin(a))))
 for i in range(N):
  for j in range(K):fs.append((i*K+j,((i+1)%N)*K+j,((i+1)%N)*K+(j+1)%K,i*K+(j+1)%K))
 g.add(vs,fs,mat,W(bn))
def box(g,c,dim,mat,bn):
 x,y,z=[a/2 for a in dim];c=V(c);vs=[c+V((sx*x,sy*y,sz*z)) for sx,sy,sz in [(-1,-1,-1),(-1,-1,1),(-1,1,-1),(-1,1,1),(1,-1,-1),(1,-1,1),(1,1,-1),(1,1,1)]]
 g.add(vs,[(0,2,6,4),(1,5,7,3),(0,4,5,1),(2,3,7,6),(0,1,3,2),(4,6,7,5)],mat,W(bn))

# Bicycle: actual tubes, wheel rims, spokes, hubs, crank, pedals, chain, brake and bar assembly.
frame='BikeFrame';st='Steer';top=V((0,-.26,.76));headBottom=V((0,.44,.70));headTop=V((0,.41,.83));seat=V((0,-.26,.98))
for a,b,r,r2 in [(bb,top,.032,.026),(bb,headBottom,.035,.026),(top,headTop,.026,.023),(headTop,headBottom,.032,.030)]:
 link(bike,a,b,r,'Frame enamel',frame,16,r2)
for sg in (-1,1):
 link(bike,bb+V((sg*.035,0,0)),rear+V((sg*.058,0,0)),.014,'Frame enamel',frame)
 link(bike,top,rear+V((sg*.058,0,0)),.013,'Frame enamel',frame)
 link(bike,headBottom,front+V((sg*.055,0,0)),.018,'Frame enamel',st,12,.013)
# seatpost and saddle
link(bike,top,seat,.018,'Brushed alloy',frame,16)
ell(bike,seat+V((0,-.038,.018)),(.083,.142,.030),'Saddle and grips',frame,24,10)
ell(bike,seat+V((0,.075,.016)),(.039,.071,.022),'Saddle and grips',frame,16,8)
# steering stem, sweep bars and rubber grips
link(bike,headTop,(0,.38,.99),.022,'Black anodised',st,16)
link(bike,(0,.38,.99),(0,.50,1.03),.023,'Black anodised',st)
tube(bike,[(-.29,.55,1.045),(-.19,.55,1.045),(-.10,.51,1.025),(0,.50,1.025),(.10,.51,1.025),(.19,.55,1.045),(.29,.55,1.045)],[.012]*7,'Brushed alloy',W(st),12)
for sg in (-1,1):
 link(bike,(sg*.19,.55,1.045),(sg*.315,.55,1.045),.019,'Saddle and grips',st,16)
 link(bike,(sg*.20,.575,1.04),(sg*.285,.60,1.025),.006,'Black anodised',st)
# tyres, rims, spokes and disc rotors
for c,bn in [(front,'FrontWheel'),(rear,'RearWheel')]:
 tor(bike,c,.314,.031,'Tyre',bn,72,12)
 for sg in (-1,1):tor(bike,c+V((sg*.017,0,0)),.292,.009,'Tyre sidewall',bn,72,8)
 tor(bike,c,.282,.012,'Brushed alloy',bn,72,8)
 link(bike,c+V((-.061,0,0)),c+V((.061,0,0)),.018,'Black anodised',bn,16)
 for i in range(24):
  a=i*tau/24;sg=(-1 if i%2 else 1);off=.048
  p=c+V((sg*off,.018*cos(a+.22),.018*sin(a+.22)));q=c+V((0,.275*cos(a),.275*sin(a)))
  link(bike,p,q,.0018,'Spoke steel',bn,6)
 tor(bike,c+V((-.042,0,0)),.071,.005,'Brushed alloy',bn,32,8)
 for i in range(6):
  a=tau*i/6;link(bike,c+V((-.042,.012*cos(a),.012*sin(a))),c+V((-.042,.068*cos(a),.068*sin(a))),.0035,'Brushed alloy',bn,8)
# drivetrain
link(bike,bb+V((-.16,0,0)),bb+V((.16,0,0)),.013,'Black anodised','Crank',16)
tor(bike,bb+V((.052,0,0)),.083,.009,'Brushed alloy','Crank',48,10)
for i in range(5):
 a=tau*i/5;link(bike,bb+V((.052,0,0)),bb+V((.052,.080*cos(a),.080*sin(a))),.010,'Black anodised','Crank',8)
tor(bike,rear+V((.052,0,0)),.047,.008,'Brushed alloy','RearWheel',32,8)
for sg in (-1,1):
 link(bike,bb+V((.057,-0.01,sg*.079)),rear+V((.057,0,sg*.045)),.005,'Black anodised',frame,8)
for s in side:
 sg=side[s];p=pedal_point(s)
 link(bike,bb+V((sg*.11,0,0)),p-V((sg*.035,0,0)),.012,'Brushed alloy','Crank',12)
 box(bike,p,(.105,.10,.018),'Black anodised','Pedal.'+s)
 for d in (-1,1):box(bike,p+V((0,d*.049,0)),(.088,.009,.013),'Warm saffron trim','Pedal.'+s)
# utility fittings: bottle, light and reflector
ell(bike,(0,.11,.56),(.048,.048,.105),'Frame highlight',frame,16,8,Quaternion((1,0,0),-.4))
ell(bike,(0,.48,.96),(.032,.050,.029),'Black anodised',st,16,8)
ell(bike,(0,.521,.96),(.023,.012,.020),'Reflector cream',st,16,8)
ell(bike,(0,-.408,.988),(.026,.015,.022),'Reflector red',frame,16,8)

# Rider: smoothly shaped garment shells with blended skinning across bends.
def lerp(a,b,t):return V(a).lerp(V(b),t)
def limb(g,h,k,a,b1,b2,mat,upper,lower):
 points=[h,lerp(h,k,.25),lerp(h,k,.72),lerp(h,k,.92),k,lerp(k,a,.10),lerp(k,a,.40),lerp(k,a,.80),a]
 rad=[upper[0],upper[1],upper[2],upper[3],upper[3],lower[0],lower[1],lower[2],lower[3]]
 w=[W(b1),W(b1),W(b1),{b1:.80,b2:.20},{b1:.5,b2:.5},{b1:.20,b2:.80},W(b2),W(b2),W(b2)]
 tube(g,points,rad,mat,w,20)
# trousers, pelvis and jacket
ell(rider,(0,-.29,1.10),(.182,.132,.138),'Dark slate trousers','Pelvis',24,14)
for s in side:
 h,k,a=hips[s],knee(s),ankle(s)
 limb(rider,h,k,a,'Thigh.'+s,'Shin.'+s,'Dark slate trousers',[(.093,.10),(.090,.091),(.066,.075),(.058,.059)],[(.055,.056),(.061,.060),(.043,.043),(.038,.037)])
 # sneaker at fixed ankle orientation, toe points forward
 toe=a+V((0,.077,-.021));heel=a+V((0,.044,-.038))
 ell(rider,toe,(.051,.118,.049),'Shoe fabric','Foot.'+s,24,12)
 ell(rider,heel+V((0,.026,-.017)),(.055,.116,.020),'Ivory rubber','Foot.'+s,24,10)
 ell(rider,heel+V((0,.026,-.029)),(.056,.116,.010),'Shoe rubber','Foot.'+s,24,8)
 for j in range(4):link(rider,a+V((-.030,.017+j*.020,.028-j*.006)),a+V((.030,.017+j*.020,.028-j*.006)),.0025,'Ivory rubber','Foot.'+s,8)
# shaped torso rings, pelvis-to-spine-to-chest with blended weights
tube(rider,[(0,-.292,1.095),(0,-.245,1.17),(0,-.12,1.24),(0,-.01,1.32),(0,.095,1.415),(0,.142,1.453)],[(.170,.118),(.163,.122),(.155,.119),(.183,.124),(.204,.113),(.118,.079)],'Pine green shell',[W('Pelvis'),{'Pelvis':.6,'Spine':.4},W('Spine'),{'Spine':.65,'Chest':.35},W('Chest'),W('Chest')],28)
# collar and neck
ell(rider,(0,.156,1.464),(.104,.082,.046),'Jacket seam','Chest',24,10)
link(rider,(0,.154,1.466),(0,.186,1.55),.055,'Warm skin','Neck',20)
# arms, cuffs and hand with gloved-like finger segments around the grips
for s,sg in side.items():
 h,k,a=shoulders[s],elbow(s),grips[s]
 ell(rider,h+V((-sg*.020,-.006,-.013)),(.068,.073,.064),'Pine green shell','UpperArm.'+s,24,14)
 limb(rider,h,k,a,'UpperArm.'+s,'Forearm.'+s,'Pine green shell',[(.064,.060),(.065,.065),(.050,.054),(.048,.046)],[(.046,.044),(.049,.046),(.034,.032),(.032,.031)])
 p=lerp(k,a,.92);link(rider,p,a,.034,'Jacket seam','Forearm.'+s,16)
 ell(rider,a+V((0,.012,.009)),(.040,.047,.030),'Warm skin','Hand.'+s,16,10)
 for j in range(4):
  x=sg*(.020-j*.012)
  ell(rider,a+V((x,.035,-.005)),(.008,.020,.013),'Warm skin','Hand.'+s,12,8)
 ell(rider,a+V((-sg*.032,-.005,-.009)),(.013,.029,.013),'Skin shadow','Hand.'+s,12,8)
# Anatomical head: dense smooth facial topology with carved sockets, brow,
# integrated nose, cheeks, chin and lips instead of separate sphere features.
head='Head'
profiles=[(1.515,.025,.044,.197),(1.530,.048,.055,.207),(1.548,.061,.065,.207),(1.570,.080,.073,.204),(1.595,.094,.084,.197),(1.625,.096,.086,.194),(1.655,.091,.083,.188),(1.680,.087,.079,.184),(1.705,.074,.066,.180),(1.727,.046,.048,.176),(1.735,.008,.009,.176)]
def interp_profile(z):
 for i in range(len(profiles)-1):
  a,b=profiles[i],profiles[i+1]
  if z<=b[0]+1e-8:
   t=(z-a[0])/(b[0]-a[0]);return tuple((1-t)*a[j]+t*b[j] for j in (1,2,3))
 return profiles[-1][1:]
def gaussian(x,z,cx,cz,sx,sz):return math.exp(-((x-cx)/sx)**2-((z-cz)/sz)**2)
def relief(x,z):
 v=.020*gaussian(x,z,0,1.601,.015,.033)+.020*gaussian(x,z,0,1.584,.019,.012)
 v+=.008*gaussian(x,z,0,1.572,.022,.010)+.005*gaussian(x,z,0,1.542,.033,.016)
 for sg in (-1,1):
  v-=.013*gaussian(x,z,sg*.037,1.622,.027,.014)
  v+=.006*gaussian(x,z,sg*.039,1.647,.031,.011)
  v+=.006*gaussian(x,z,sg*.058,1.596,.029,.022)
 return v
N=64;K=39;vs=[];fs=[]
for i in range(K):
 z=profiles[0][0]+(profiles[-1][0]-profiles[0][0])*i/(K-1);w,d,y=interp_profile(z)
 for j in range(N):
  t=tau*j/N;x=w*cos(t);yy=y+d*sin(t)+relief(x,z)*max(0,sin(t))**3;vs.append((x,yy,z))
for i in range(K-1):
 for j in range(N):fs.append((i*N+j,i*N+(j+1)%N,(i+1)*N+(j+1)%N,(i+1)*N+j))
fs.extend([tuple(reversed(range(N))),tuple((K-1)*N+j for j in range(N))]);rider.add(vs,fs,'Warm skin',W(head))
for sg in (-1,1):
 ell(rider,(sg*.088,.188,1.604),(.020,.016,.034),'Warm skin',head,20,12)
 ell(rider,(sg*.100,.198,1.605),(.008,.010,.022),'Skin shadow',head,16,10)
 # Small inset eye with upper/lower lids nestled in the socket.
 ell(rider,(sg*.037,.261,1.622),(.017,.010,.008),'Eye white',head,24,12)
 ell(rider,(sg*.037,.270,1.622),(.0065,.0035,.0067),'Eye iris',head,20,10)
 ell(rider,(sg*.037-.0017,.273,1.624),(.0015,.001,.0015),'Eye white',head,10,8)
 tube(rider,[(sg*.020,.265,1.622),(sg*.027,.271,1.629),(sg*.041,.273,1.630),(sg*.055,.266,1.623)],[.002,.0028,.0028,.0018],'Skin shadow',W(head),10)
 tube(rider,[(sg*.020,.265,1.622),(sg*.030,.269,1.616),(sg*.045,.270,1.616),(sg*.055,.266,1.623)],[.0018,.002,.002,.0017],'Warm skin',W(head),10)
 tube(rider,[(sg*.019,.272,1.645),(sg*.034,.275,1.649),(sg*.049,.271,1.647),(sg*.062,.265,1.643)],[.0020,.0028,.0025,.0013],'Hair',W(head),10)
 tube(rider,[(sg*.014,.290,1.581),(sg*.019,.286,1.578),(sg*.022,.284,1.581)],[.0014,.0020,.0013],'Skin shadow',W(head),8)
# Subtle shaped lips instead of a painted smile.
tube(rider,[(-.024,.264,1.558),(-.012,.274,1.560),(0,.278,1.558),(.012,.274,1.560),(.024,.264,1.558)],[.0013,.0021,.0020,.0021,.0013],'Skin shadow',W(head),12)
tube(rider,[(-.019,.266,1.553),(0,.278,1.553),(.019,.266,1.553)],[.001,.0025,.001],'Warm skin',W(head),12)
# Low hairline and elongated commuter helmet, with inset vent channels.
ell(rider,(0,.162,1.674),(.096,.086,.058),'Hair',head,32,14)
for sg in (-1,1):
 ell(rider,(sg*.086,.175,1.638),(.008,.035,.021),'Hair',head,20,10)
profiles=[(1.648,.098,.113,.171),(1.660,.109,.126,.170),(1.679,.112,.129,.171),(1.705,.108,.122,.171),(1.730,.092,.111,.170),(1.751,.067,.083,.168),(1.766,.022,.038,.168),(1.771,.005,.009,.168)]
N=48;vs=[];fs=[];fm=[]
# Indent the channel vertices, retaining a closed shell.
vent_sectors={3,4,8,9,15,16,21,22,27,28,33,34,39,40,44,45}
for i,(z,w,d,y) in enumerate(profiles):
 for j in range(N):
  t=tau*j/N
  depress=.008 if 2<=i<=5 and j in vent_sectors else 0
  vs.append(((w-depress)*cos(t),y+(d-depress)*sin(t),z-depress*.5))
for i in range(len(profiles)-1):
 for j in range(N):
  f=(i*N+j,i*N+(j+1)%N,(i+1)*N+(j+1)%N,(i+1)*N+j)
  fs.append(f);fm.append('Helmet vents' if i in (0,1) or (2<=i<=4 and j in vent_sectors and (j+1)%N in vent_sectors) else 'Helmet sandstone')
fs.append(tuple((len(profiles)-1)*N+j for j in range(N)));fm.append('Helmet sandstone')
for n in ('Helmet sandstone','Helmet vents'):rider.add(vs,[f for f,m in zip(fs,fm) if m==n],n,W(head))
ell(rider,(0,.277,1.658),(.082,.053,.012),'Helmet vents',head,32,10)
for sg in (-1,1):
 tube(rider,[(sg*.100,.178,1.660),(sg*.095,.193,1.602),(sg*.072,.222,1.554),(sg*.024,.240,1.538)],[.0035,.0035,.0035,.0035],'Helmet vents',W(head),10)
# Student backpack fits the tilted back, with pockets, piping and shoulder straps.
tilt=Quaternion((1,0,0),-.73)
def superbag(center,sc,mat,bn,rot,N=32,K=20):
 c=V(center);vs=[];fs=[]
 def sp(x,p=.48):return math.copysign(abs(x)**p,x)
 for i in range(K+1):
  phi=-pi/2+pi*i/K
  for j in range(N):
   t=tau*j/N
   v=V((sc[0]*sp(cos(phi))*sp(cos(t)),sc[1]*sp(cos(phi))*sp(sin(t)),sc[2]*sp(sin(phi))))
   vs.append(c+rot@v)
 for i in range(K):
  for j in range(N):fs.append((i*N+j,i*N+(j+1)%N,(i+1)*N+(j+1)%N,(i+1)*N+j))
 rider.add(vs,fs,mat,W(bn))
bagCenter=V((0,-.17,1.345))
superbag(bagCenter,(.143,.067,.153),'Backpack ochre','Spine',tilt)
pocket=bagCenter+tilt@V((0,-.069,-.043))
superbag(pocket,(.117,.035,.080),'Bag trim','Spine',tilt)
def bagpt(p):return bagCenter+tilt@V(p)
tube(rider,[bagpt((-.108,-.093,-.012)),bagpt((-.075,-.104,.020)),bagpt((.075,-.104,.020)),bagpt((.108,-.093,-.012))],[.004]*4,'Shoe rubber',W('Spine'),10)
tube(rider,[bagpt((-.04,0,.146)),bagpt((-.033,0,.178)),bagpt((.033,0,.178)),bagpt((.04,0,.146))],[.006]*4,'Bag trim',W('Spine'),10)
for sg in (-1,1):
 tube(rider,[bagpt((sg*.105,.035,.125)),(sg*.105,.006,1.468),(sg*.135,.12,1.462),(sg*.14,.205,1.40),(sg*.135,.145,1.31),(sg*.11,.025,1.235)],[(.014,.004)]*6,'Bag trim',[W('Spine'),W('Chest'),W('Chest'),W('Chest'),W('Chest'),W('Spine')],12)
# garment details: central zipper and bright upper arm bands
tube(rider,[(0,-.18,1.15),(0,-.02,1.24),(0,.105,1.33),(0,.207,1.40)],[.003]*4,'Jacket seam',[W('Pelvis'),W('Spine'),W('Spine'),W('Chest')],8)
for s in side:
 h,k=shoulders[s],elbow(s)
 p=lerp(h,k,.30);q=lerp(h,k,.39)
 tube(rider,[lerp(h,k,.33),lerp(h,k,.36)],[.064,.063],'Jacket seam',W('UpperArm.'+s),20)

# Tailored silhouette: unite shirt/arms and trousers into continuous meshes.
rider.remesh_material('Pine green shell',.0045,10500,6)
rider.remesh_material('Dark slate trousers',.0045,9500,5)
# Additional garment seam details. The subtle stitched lines follow weighted bones.
for s,sg in side.items():
 h,k,a=hips[s],knee(s),ankle(s)
 for x,y,bn in [(h,k,'Thigh.'+s),(k,a,'Shin.'+s)]:
  pts=[lerp(x,y,t)+V((sg*(.067 if bn.startswith('Thigh') else .043),0,0)) for t in (.15,.45,.75,.9)]
  tube(rider,pts,[.0015]*4,'Trouser seam',W(bn),8)
for sg in (-1,1):
 tube(rider,[(sg*.085,-.035,1.238),(sg*.125,.004,1.27),(sg*.145,.03,1.31)],[.0028]*3,'Jacket seam',W('Spine'),10)
# Bike finishing: cables and hydraulic lines, bottle cage, reflectors and hub detail.
tube(bike,[(.20,.575,1.04),(.13,.62,1.02),(.04,.54,.93),(.027,.49,.79)],[.004]*4,'Black anodised',W(st),10)
tube(bike,[(-.20,.575,1.04),(-.13,.62,1.02),(-.04,.55,.92),(-.025,.49,.76)],[.004]*4,'Black anodised',W(st),10)
for sg in (-1,1):
 link(bike,(sg*.054,.15,.51),(sg*.054,.2,.60),.005,'Black anodised',frame,8)
 link(bike,(sg*.054,.2,.60),(sg*.034,.16,.68),.005,'Black anodised',frame,8)
for c,bn in [(front,'FrontWheel'),(rear,'RearWheel')]:
 # Shallow chevron markings near tyre shoulders.
 for i in range(48):
  a=i*tau/48
  for sg in (-1,1):
   p=c+V((sg*.017,.339*cos(a),.339*sin(a)));q=c+V((sg*.005,.345*cos(a+.022),.345*sin(a+.022)))
   link(bike,p,q,.0019,'Tyre sidewall',bn,6)
rider_obj=rider.object('Rider_Skinned');bike_obj=bike.object('Bicycle_Skinned')
# Recalculate normals for all closed surfaces (some composite meshes have intersecting shells).
for ob in (rider_obj,bike_obj):
 bpy.context.view_layer.objects.active=ob;bpy.ops.object.select_all(action='DESELECT');ob.select_set(True)
 bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.mesh.normals_make_consistent(inside=False);bpy.ops.object.mode_set(mode='OBJECT')

# Pose target matrices preserve bone head and twist while solving the hinge at every sample.
def world_pose(n,h,t):
 b=rig.pose.bones[n];rest=ar.bones[n].matrix_local.copy();d0=(B[n][1]-B[n][0]).normalized();d1=(V(t)-V(h)).normalized()
 q=d0.rotation_difference(d1);rot=q.to_matrix()@rest.to_3x3();m=rot.to_4x4();m.translation=V(h);b.matrix=m
 bpy.context.view_layer.update()
def reset():
 for b in rig.pose.bones:b.matrix_basis=Matrix.Identity(4)
 bpy.context.view_layer.update()
def localrot(n,angle):
 rig.pose.bones[n].rotation_quaternion=Quaternion((0,1,0),angle)
 bpy.context.view_layer.update()
def leg_pose(angle):
 # Positive local X axle angle maps z to -y in Blender; chosen negative rotation.
 localrot('Crank',-angle)
 for s in side:
  localrot('Pedal.'+s,angle)
  h,k,a=hips[s],knee(s,angle),ankle(s,angle)
  world_pose('Thigh.'+s,h,k);world_pose('Shin.'+s,k,a);world_pose('Foot.'+s,a,a+V((0,.16,0)))
def steering_pose(angle):
 localrot('Steer',angle)
 rot=Quaternion(steerAxis,angle)
 for s in side:
  a=steerHead+rot@(grips[s]-steerHead);h=shoulders[s];k=elbow(s,a)
  world_pose('UpperArm.'+s,h,k);world_pose('Forearm.'+s,k,a)
  world_pose('Hand.'+s,a,a+rot@V((0,.08,-.015)))
def key(names,f):
 for n in names:
  b=rig.pose.bones[n]
  b.keyframe_insert('location',frame=f,group=n);b.keyframe_insert('rotation_quaternion',frame=f,group=n);b.keyframe_insert('scale',frame=f,group=n)
def newaction(name):
 rig.animation_data_create();a=bpy.data.actions.new(name);rig.animation_data.action=a;return a
def linear(a):
 for f in a.fcurves:
  for k in f.keyframe_points:k.interpolation='LINEAR'
pedal_names=['Crank','Pedal.L','Pedal.R','FrontWheel','RearWheel']+[p+'.'+s for s in side for p in ['Thigh','Shin','Foot']]
a=newaction('RideCycle');reset()
checks=[]
for f in range(1,50):
 phase=tau*(f-1)/48;leg_pose(phase)
 localrot('FrontWheel',-phase*2);localrot('RearWheel',-phase*2)
 key(pedal_names,f)
 for s in side:
  check=(rig.pose.bones['Pedal.'+s].head-pedal_point(s,phase)).length
  checks.append(check)
linear(a);a.use_fake_user=True
# Steering sweep, feet and crank stationary.
b=newaction('SteerSweep');reset()
steer_names=['Steer']+[p+'.'+s for s in side for p in ['UpperArm','Forearm','Hand']]
steer_checks=[]
for f in range(1,50):
 angle=.32*sin(tau*(f-1)/48);steering_pose(angle);key(steer_names,f)
 for s in side:
  target=steerHead+Quaternion(steerAxis,angle)@(grips[s]-steerHead)
  steer_checks.append((rig.pose.bones['Hand.'+s].head-target).length)
linear(b);b.use_fake_user=True
# NLA tracks group independent actions; export as two separate animation clips.
rig.animation_data.action=None;reset()
for action in (a,b):
 track=rig.animation_data.nla_tracks.new();track.name=action.name;strip=track.strips.new(action.name,1,action)
 track.mute=True
# Keep the pedal action active for render previews, NLA tracks are retained in authoring file.
rig.animation_data.action=a
scene=bpy.context.scene;scene.unit_settings.system='METRIC';scene.render.fps=24;scene.frame_start=1;scene.frame_end=49;scene.frame_set(9)

# Studio scene: no floor/cameras/lights in the GLB export.
floor_mat=bpy.data.materials.new('Studio');floor_mat.diffuse_color=(.21,.26,.28,1)
bpy.ops.mesh.primitive_plane_add(size=200,location=(0,0,-.006));floor=bpy.context.object;floor.name='Studio floor';floor.data.materials.append(floor_mat)
scene.world.use_nodes=True;scene.world.node_tree.nodes['Background'].inputs[0].default_value=(.53,.67,.85,1);scene.world.node_tree.nodes['Background'].inputs[1].default_value=.36
def light(name,loc,energy,size,color):
 bpy.ops.object.light_add(type='AREA',location=loc);l=bpy.context.object;l.name=name;l.data.energy=energy;l.data.shape='DISK';l.data.size=size;l.data.color=color
 l.rotation_euler=(V((0,0,.9))-l.location).to_track_quat('-Z','Y').to_euler()
light('Key',(3,3,5),550,4,(1,.85,.67));light('Fill',(-3,1,3),375,3,(.72,.87,1));light('Rim',(1,-4,4),620,3,(1,.89,.75))
bpy.ops.object.camera_add(location=(3.25,3.8,2.25));cam=bpy.context.object;cam.rotation_euler=(V((0,.0,.91))-cam.location).to_track_quat('-Z','Y').to_euler();cam.data.type='ORTHO';cam.data.ortho_scale=2.42;scene.camera=cam
scene.render.engine='CYCLES';scene.cycles.samples=96;scene.cycles.adaptive_threshold=.015;scene.cycles.use_denoising=False;scene.render.resolution_x=1200;scene.render.resolution_y=1100;scene.render.resolution_percentage=100;scene.view_settings.view_transform='AgX';scene.render.image_settings.file_format='PNG'
scene.render.filepath=str(out/'Campus-Cyclist-Preview.png')
bpy.ops.wm.save_as_mainfile(filepath=str(out/'Campus-Cyclist.blend'));bpy.ops.render.render(write_still=True)
cam.location=(3.5,-4.3,2.5);cam.rotation_euler=(V((0,0,.91))-cam.location).to_track_quat('-Z','Y').to_euler()
scene.render.filepath=str(out/'Campus-Cyclist-Rear.png');bpy.ops.render.render(write_still=True)
# Export using ACTIONS mode, all fake-user armature actions; no cameras, lights or floor.
scene.frame_set(1);rig.animation_data.action=None;reset();bpy.ops.object.select_all(action='DESELECT')
for ob in (rig,rider_obj,bike_obj):ob.select_set(True)
bpy.context.view_layer.objects.active=rig
bpy.ops.export_scene.gltf(filepath=str(out/'Campus-Cyclist.glb'),export_format='GLB',use_selection=True,export_yup=True,export_animations=True,export_animation_mode='ACTIONS',export_force_sampling=True)
report={'blender':bpy.app.version_string,'bones':len(B),'rider_vertices':len(rider.v),'bike_vertices':len(bike.v),'triangles':sum(sum(len(f)-2 for f in g.f) for g in (rider,bike)),'glb_bytes':(out/'Campus-Cyclist.glb').stat().st_size,'pedal_max_position_error_m':max(checks),'hand_max_position_error_m':max(steer_checks),'actions':[x.name for x in (a,b)],'note':'Original stylised rider; one skeleton, weighted character and rigid-weight mechanical bike parts.'}
(out/'metrics.json').write_text(json.dumps(report,indent=2));print('RIG_REPORT',json.dumps(report),flush=True)
