import bpy, bmesh, sys, math, json
from pathlib import Path
from mathutils import Vector as V, Matrix
from mathutils.kdtree import KDTree
from math import sin,cos,pi,sqrt
from collections import defaultdict
out=Path(sys.argv[sys.argv.index('--')+1]).resolve();out.mkdir(exist_ok=True,parents=True)
rig=bpy.data.objects['TU_Cyclist_Rig'];ar=rig.data;old=bpy.data.objects['Rider_Skinned'];bike=bpy.data.objects['Bicycle_Skinned']
# Bake the neutral upright identity from the original rig, including exactly the
# same head, shoes, hands, helmet, backpack and texture materials.
bpy.context.scene.frame_set(1);bpy.context.view_layer.update()
deps=bpy.context.evaluated_depsgraph_get();ev=old.evaluated_get(deps)
mesh=bpy.data.meshes.new_from_object(ev,preserve_all_data_layers=True,depsgraph=deps)
old.data=mesh
pose={b.name:b.matrix.copy() for b in rig.pose.bones}
rig.animation_data_clear()
for b in rig.pose.bones:b.matrix=pose[b.name]
bpy.context.view_layer.update()
bpy.ops.object.select_all(action='DESELECT');rig.select_set(True);bpy.context.view_layer.objects.active=rig
bpy.ops.object.mode_set(mode='POSE');bpy.ops.pose.armature_apply();bpy.ops.object.mode_set(mode='OBJECT')
# Original seated garment folds were unnatural in the standing pose; retain
# the identity-specific details and retopologise the jacket and trousers.
remove={'Pine green shell','Dark slate trousers','Jacket seam','Trouser seam'}
bm=bmesh.new();bm.from_mesh(old.data)
bmesh.ops.delete(bm,geom=[f for f in bm.faces if old.data.materials[f.material_index].name in remove],context='FACES')
bmesh.ops.delete(bm,geom=[v for v in bm.verts if not v.link_faces],context='VERTS')
bm.to_mesh(old.data);bm.free();old.data.update()
old.name='Commuter | original face, accessories and footwear';bpy.data.objects.remove(bike,do_unlink=True)
for mod in old.modifiers:
 if mod.type=='ARMATURE': mod.use_deform_preserve_volume=True
# Make a single continuous standing garment shell with metre-scale UVs and
# skinning weights reprojected after union remesh. No borrowed character assets.
class Build:
 def __init__(self):self.v=[];self.f=[];self.w=[]
 def ringtube(self,points,radii,weights,vertical=False,N=32):
  idx=len(self.v)
  for i,p in enumerate(points):
   p=V(p)
   axis=V((0,0,1)) if vertical else (V(points[min(i+1,len(points)-1)])-V(points[max(i-1,0)])).normalized()
   u=V((1,0,0));u=(u-axis*u.dot(axis)).normalized();v=axis.cross(u).normalized()
   rx,ry=radii[i]
   for j in range(N):
    t=j*2*pi/N;self.v.append(tuple(p+u*(rx*cos(t))+v*(ry*sin(t))));self.w.append(weights[i])
  for i in range(len(points)-1):
   for j in range(N):self.f.append((idx+i*N+j,idx+i*N+(j+1)%N,idx+(i+1)*N+(j+1)%N,idx+(i+1)*N+j))
  self.f.append(tuple(idx+j for j in reversed(range(N))));self.f.append(tuple(idx+(len(points)-1)*N+j for j in range(N)))
 def finish(self,name,mat,voxel=.0048,faces=11000):
  me=bpy.data.meshes.new(name);me.from_pydata(self.v,[],self.f);me.update();ob=bpy.data.objects.new(name,me);bpy.context.collection.objects.link(ob)
  bpy.ops.object.select_all(action='DESELECT');ob.select_set(True);bpy.context.view_layer.objects.active=ob
  bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.mesh.normals_make_consistent(inside=False);bpy.ops.object.mode_set(mode='OBJECT')
  ob.data.remesh_voxel_size=voxel;ob.data.use_remesh_preserve_volume=True;bpy.ops.object.voxel_remesh()
  sm=ob.modifiers.new('Tailored shell smoothing','SMOOTH');sm.factor=.65;sm.iterations=5;bpy.ops.object.modifier_apply(modifier=sm.name)
  if len(ob.data.polygons)>faces:
   d=ob.modifiers.new('Mobile retopology','DECIMATE');d.ratio=faces/len(ob.data.polygons);bpy.ops.object.modifier_apply(modifier=d.name)
  kd=KDTree(len(self.v))
  for i,p in enumerate(self.v):kd.insert(V(p),i)
  kd.balance()
  groups={}
  for i,p in enumerate(ob.data.vertices):
   weights=defaultdict(float)
   for _,j,dist in kd.find_n(p.co,4):
    for k,w in self.w[j].items():weights[k]+=w/max(.003,dist)**2
   values=sorted(weights.items(),key=lambda x:-x[1])[:4];total=sum(w for _,w in values)
   for k,w in values:
    if k not in groups:groups[k]=ob.vertex_groups.new(name=k)
    groups[k].add([i],w/total,'REPLACE')
  ob.data.materials.append(bpy.data.materials[mat]);uv=ob.data.uv_layers.new(name='SurfaceUV')
  for f in ob.data.polygons:
   f.use_smooth=True;axis=max(range(3),key=lambda j:abs(f.normal[j]));a,b=[i for i in range(3) if i!=axis]
   for li in f.loop_indices:
    p=ob.data.vertices[ob.data.loops[li].vertex_index].co;uv.data[li].uv=(p[a]*14,p[b]*14)
  mod=ob.modifiers.new('Standing skeleton','ARMATURE');mod.object=rig;mod.use_deform_preserve_volume=True;ob.parent=rig
  return ob
def W(n):return {n:1.}
def head(n):return ar.bones[n].head_local.copy()
def lerp(a,b,t):return V(a).lerp(V(b),t)
def limb(build,h,k,a,b1,b2,radii):
 pts=[h,lerp(h,k,.25),lerp(h,k,.67),lerp(h,k,.9),k,lerp(k,a,.15),lerp(k,a,.50),lerp(k,a,.85),a]
 ws=[W(b1),W(b1),W(b1),{b1:.8,b2:.2},{b1:.5,b2:.5},{b1:.2,b2:.8},W(b2),W(b2),W(b2)]
 if b1.startswith('UpperArm'):
  d=(h-k).normalized();pts=[h+d*.067,h+d*.052,h+d*.027]+pts;radii=[(.016,.016),(.049,.046),(.066,.065)]+radii;ws=[{'Chest':.65,b1:.35},{'Chest':.35,b1:.65},W(b1)]+ws
 build.ringtube(pts,radii,ws)
jack=Build();pants=Build()
jack.ringtube([(0,.005,.985),(0,.008,1.04),(0,.010,1.14),(0,.013,1.25),(0,.018,1.40),(0,.024,1.49),(0,.025,1.53)],[(.167,.112),(.166,.109),(.161,.112),(.176,.115),(.197,.115),(.188,.104),(.095,.076)],[W('Pelvis'),{'Pelvis':.6,'Spine':.4},W('Spine'),W('Spine'),{'Spine':.45,'Chest':.55},W('Chest'),W('Chest')],True)
pants.ringtube([(0,-.005,.865),(0,-.005,.89),(0,0,.92),(0,0,.97),(0,0,1.02)],[(.124,.069),(.163,.088),(.173,.106),(.166,.102),(.161,.10)],[W('Pelvis')]*5,True)
for s in ('L','R'):
 h,k,a=head('UpperArm.'+s),head('Forearm.'+s),head('Hand.'+s)
 limb(jack,h,k,a,'UpperArm.'+s,'Forearm.'+s,[(.071,.070),(.065,.067),(.057,.054),(.050,.050),(.050,.050),(.048,.047),(.043,.043),(.036,.039),(.034,.036)])
 h,k,a=head('Thigh.'+s),head('Shin.'+s),head('Foot.'+s)
 limb(pants,h,k,a+V((0,0,.025)),'Thigh.'+s,'Shin.'+s,[(.092,.106),(.088,.096),(.073,.080),(.061,.066),(.060,.063),(.058,.063),(.053,.056),(.045,.047),(.039,.043)])
jackob=jack.finish('Commuter | tailored standing jacket','Pine green shell',faces=11500);pantsob=pants.finish('Commuter | standing trousers','Dark slate trousers',faces=10500)
# New walk cycle in the upright bind space. Same metre-scale proportions.
names=['Pelvis','Spine','Chest','Neck','Head']+[p+'.'+s for s in ('L','R') for p in ['Thigh','Shin','Foot','UpperArm','Forearm','Hand']]
def reset():
 for b in rig.pose.bones:b.matrix_basis=Matrix.Identity(4)
 bpy.context.view_layer.update()
def target(n,h,d):
 b=rig.pose.bones[n];rest=ar.bones[n].matrix_local.copy();d0=(ar.bones[n].tail_local-ar.bones[n].head_local).normalized()
 q=d0.rotation_difference(V(d).normalized());m=(q.to_matrix()@rest.to_3x3()).to_4x4();m.translation=V(h);b.matrix=m;bpy.context.view_layer.update()
def posed_head(n):
 b=ar.bones[n];p=rig.pose.bones[b.parent.name];return p.matrix@b.parent.matrix_local.inverted()@b.head_local
def solve(a,c,l1,l2):
 d=c-a;dist=min(d.length,l1+l2-.0001);u=d.normalized();x=(l1*l1-l2*l2+dist*dist)/(2*dist);h=sqrt(max(0,l1*l1-x*x));p=V((0,1,.05))-u*V((0,1,.05)).dot(u);p.normalize();return a+u*x+p*h
def pose_idle_walk(phase,moving):
 reset()
 h=head('Pelvis')+V((.012*sin(phase) if moving else 0,0,(-.045+.018*(1-cos(2*phase))) if moving else .002*sin(phase)))
 target('Pelvis',h,(0,.018,1))
 for n,d in [('Spine',(0,.07 if moving else .035,1)),('Chest',(0,.07,1)),('Neck',(0,.08,1)),('Head',(0,.12,1))]:target(n,posed_head(n),d)
 for s,sg in [('L',1),('R',-1)]:
  angle=phase+(0 if s=='L' else pi);t=(angle%(2*pi))/(2*pi)
  if moving:
   if t<.58:fwd=.31-.62*t/.58;lift=0
   else:
    u=(t-.58)/.42;fwd=-.31+.62*(.5-.5*cos(pi*u));lift=.12*sin(pi*u)
  else:fwd=sg*.025;lift=0
  h=posed_head('Thigh.'+s);a=V((sg*.103,fwd,.071+lift));k=solve(h,a,ar.bones['Thigh.'+s].length,ar.bones['Shin.'+s].length)
  target('Thigh.'+s,h,k-h);target('Shin.'+s,k,a-k);target('Foot.'+s,a,(0,1,0.10*sin(angle) if moving else 0))
  h=posed_head('UpperArm.'+s);swing=-.29*cos(angle) if moving else .024*sin(phase)
  d=V((sg*.12,sin(swing),-cos(swing))).normalized();k=h+d*ar.bones['UpperArm.'+s].length
  fd=V((sg*.018,sin(swing+.18),-cos(swing+.18))).normalized();a=k+fd*ar.bones['Forearm.'+s].length
  target('UpperArm.'+s,h,k-h);target('Forearm.'+s,k,a-k);target('Hand.'+s,a,fd)
def action(name,steps,moving):
 rig.animation_data_create();a=bpy.data.actions.new(name);rig.animation_data.action=a
 for i in range(steps+1):
  pose_idle_walk(i*2*pi/steps,moving)
  for n in names:
   for prop in ['location','rotation_quaternion','scale']:rig.pose.bones[n].keyframe_insert(prop,frame=1+i,group=n)
 for f in a.fcurves:
  for k in f.keyframe_points:k.interpolation='LINEAR'
 a.use_fake_user=True;rig.animation_data.action=None
 tr=rig.animation_data.nla_tracks.new();tr.name=a.name;tr.strips.new(a.name,1,a);tr.mute=True
 return a
# Remove inactive cycling clips, which use the original seated bind.
for a in list(bpy.data.actions):bpy.data.actions.remove(a)
walk=action('CampusWalk',24,True);idle=action('CampusIdle',48,False)
sc=bpy.context.scene;rig.animation_data.action=idle;sc.frame_set(1)
sc.cycles.use_denoising=False;sc.cycles.samples=20; bpy.context.preferences.filepaths.save_version=0;sc.render.filepath=str(out/'Campus-Walker-Refined.png')
bpy.ops.wm.save_as_mainfile(filepath=str(out/'Campus-Walking-Character.blend'))
bpy.ops.render.render(write_still=True)
rig.animation_data.action=None;reset();bpy.ops.object.select_all(action='DESELECT')
for ob in [rig,old,jackob,pantsob]:ob.select_set(True)
bpy.context.view_layer.objects.active=rig
bpy.ops.export_scene.gltf(filepath=str(out/'Campus-Walking-Character.glb'),export_format='GLB',use_selection=True,export_yup=True,export_animations=True,export_animation_mode='ACTIONS',export_force_sampling=True)
print('WALKER EXPORT COMPLETE',flush=True)
