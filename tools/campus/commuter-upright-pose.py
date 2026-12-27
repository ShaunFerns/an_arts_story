import bpy, math, sys, json
from pathlib import Path
from mathutils import Vector as V, Matrix
from math import sin,cos,pi,sqrt
out=Path(sys.argv[sys.argv.index('--')+1]).resolve();out.mkdir(exist_ok=True,parents=True)
rig=bpy.data.objects['TU_Cyclist_Rig'];ar=rig.data
rig.animation_data.action=None
for track in rig.animation_data.nla_tracks:track.mute=True
side={'L':1,'R':-1}
names=['Pelvis','Spine','Chest','Neck','Head']+[p+'.'+s for s in side for p in ['Thigh','Shin','Foot','UpperArm','Forearm','Hand']]
def reset():
 for b in rig.pose.bones:b.matrix_basis=Matrix.Identity(4)
 bpy.context.view_layer.update()
def target(n,h,d):
 b=rig.pose.bones[n];rest=ar.bones[n].matrix_local.copy();d0=(ar.bones[n].tail_local-ar.bones[n].head_local).normalized()
 q=d0.rotation_difference(V(d).normalized());m=(q.to_matrix()@rest.to_3x3()).to_4x4();m.translation=V(h);b.matrix=m
 bpy.context.view_layer.update()
def head(n):
 b=ar.bones[n];p=rig.pose.bones[b.parent.name]
 return p.matrix@b.parent.matrix_local.inverted()@b.head_local
def solve(a,c,l1,l2,bend):
 d=c-a;dist=min(d.length,l1+l2-.0001);u=d.normalized()
 x=(l1*l1-l2*l2+dist*dist)/(2*dist);h=sqrt(max(0,l1*l1-x*x));p=V(bend)-u*V(bend).dot(u);p.normalize()
 return a+u*x+p*h
def pose(phase,walking):
 reset()
 bob=(.012*(1-cos(2*phase)) if walking else .004*sin(phase))
 target('Pelvis',(0,0,.925+bob),(0,.018,1))
 target('Spine',head('Spine'),(0,.085 if walking else .035,1))
 target('Chest',head('Chest'),(0,.07,1))
 target('Neck',head('Neck'),(0,.08,1))
 target('Head',head('Head'),(0,.12,1))
 for s,sg in side.items():
  theta=phase+(0 if s=='L' else pi)
  # Half-cycle contact, half-cycle swing: no moonwalk at the stance speed.
  t=(theta%(2*pi))/(2*pi)
  if walking:
   if t<.58: fwd=.25-.5*t/.58;lift=0
   else:
    u=(t-.58)/.42;fwd=-.25+.5*(.5-.5*cos(pi*u));lift=.12*sin(pi*u)
  else:fwd=sg*.025;lift=0
  h=head('Thigh.'+s);a=V((sg*.103,fwd,.071+lift))
  k=solve(h,a,ar.bones['Thigh.'+s].length,ar.bones['Shin.'+s].length,(0,1,.05))
  target('Thigh.'+s,h,k-h);target('Shin.'+s,k,a-k);target('Foot.'+s,a,(0,1,.10*sin(theta) if walking else 0))
  h=head('UpperArm.'+s);swing=-.29*cos(theta) if walking else .035*sin(phase)
  d=V((sg*.12,sin(swing),-cos(swing))).normalized()
  k=h+d*ar.bones['UpperArm.'+s].length
  fd=V((sg*.018,sin(swing+.18),-cos(swing+.18))).normalized();a=k+fd*ar.bones['Forearm.'+s].length
  target('UpperArm.'+s,h,k-h);target('Forearm.'+s,k,a-k);target('Hand.'+s,a,(0,sin(swing+.18),-cos(swing+.18)))
def action(name,steps,walking):
 a=bpy.data.actions.new(name);rig.animation_data.action=a
 for i in range(steps+1):
  pose(2*pi*i/steps,walking)
  for n in names:
   b=rig.pose.bones[n]
   for prop in ['location','rotation_quaternion','scale']:b.keyframe_insert(prop,frame=1+i,group=n)
 for f in a.fcurves:
  for k in f.keyframe_points:k.interpolation='LINEAR'
 a.use_fake_user=True
 rig.animation_data.action=None
 tr=rig.animation_data.nla_tracks.new();tr.name=a.name;tr.strips.new(a.name,1,a);tr.mute=True
 return a
walk=action('CampusWalk',24,True);idle=action('CampusIdle',48,False)
scene=bpy.context.scene
# Keep an actual standing pose as the openable authoring scene.
rig.animation_data.action=idle;scene.frame_set(1);bpy.data.objects['Bicycle_Skinned'].hide_render=True;bpy.data.objects['Bicycle_Skinned'].hide_set(True)
scene.camera.location=(3.1,3.8,2.2);scene.camera.rotation_euler=(V((0,0,.91))-scene.camera.location).to_track_quat('-Z','Y').to_euler();scene.camera.data.ortho_scale=2.2
scene.render.engine='CYCLES';scene.cycles.samples=24;scene.cycles.use_denoising=True;scene.render.resolution_x=720;scene.render.resolution_y=820;scene.render.filepath=str(out/'Campus-Walker.png')
bpy.ops.wm.save_as_mainfile(filepath=str(out/'Campus-Commuter.blend'))
# For consistent bone coordinate conversion, use Blender's existing glTF exporter.
bpy.data.objects['Bicycle_Skinned'].hide_set(False)
rig.animation_data.action=None;scene.frame_set(1);reset();bpy.ops.object.select_all(action='DESELECT')
for ob in [rig,bpy.data.objects['Rider_Skinned'],bpy.data.objects['Bicycle_Skinned']]:ob.select_set(True)
bpy.context.view_layer.objects.active=rig
bpy.ops.export_scene.gltf(filepath=str(out/'Commuter-All-Clips.glb'),export_format='GLB',use_selection=True,export_yup=True,export_animations=True,export_animation_mode='ACTIONS',export_force_sampling=True)
rig.animation_data.action=idle;scene.frame_set(1)
bpy.ops.render.render(write_still=True)
print('WALK COMPLETE',json.dumps({'actions':[a.name for a in bpy.data.actions],'bones':len(ar.bones)}),flush=True)
