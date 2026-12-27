import bpy,sys
from pathlib import Path
from mathutils import Vector
p=Path(sys.argv[sys.argv.index('--')+1]).resolve();p.mkdir(exist_ok=True,parents=True)
s=bpy.context.scene
s.render.resolution_x=720;s.render.resolution_y=720;s.cycles.samples=10;s.cycles.use_denoising=False
s.camera.location=(4.8,1.9,1.95);s.camera.rotation_euler=(Vector((0,.0,.91))-s.camera.location).to_track_quat('-Z','Y').to_euler();s.camera.data.ortho_scale=2.3
for i,f in enumerate(range(1,49,2)):
 s.frame_set(f);s.render.filepath=str(p/f'frame_{i:03d}.png');bpy.ops.render.render(write_still=True)
