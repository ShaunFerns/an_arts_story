"""Final screenshot-led palette correction (Blender is the source)."""
import bpy,numpy as np,sys,pathlib
out=pathlib.Path(sys.argv[sys.argv.index('--')+1]);out.mkdir(exist_ok=True,parents=True)
rng=np.random.default_rng(12843);N=512;yy,xx=np.mgrid[0:N,0:N]/N
def noise(width):
 a=rng.normal(size=(N,N));f=np.fft.fft2(a);r=np.hypot(np.fft.fftfreq(N)[:,None],np.fft.fftfreq(N)[None,:]);a=np.fft.ifft2(f*np.exp(-r*r/width**2)).real;return a/(a.std()+1e-8)
fine=noise(.22);micro=noise(.44);cloud=noise(.045)
def write(name,rgb,file,normal=False):
 im=bpy.data.images['V4 | '+name];a=np.ones((N,N,4),np.float32);a[:,:,:3]=np.clip(rgb,0,1);im.pixels.foreach_set(a.ravel());im.update();im.pack()
 im.filepath_raw=str(out/file);im.file_format='PNG';im.save();im.pack()
def normals(height):
 dx=(np.roll(height,-1,1)-np.roll(height,1,1))*.7;dy=(np.roll(height,-1,0)-np.roll(height,1,0))*.7
 n=np.stack([-dx,-dy,np.ones_like(dx)],axis=-1);n/=np.linalg.norm(n,axis=-1,keepdims=True);return (n+1)/2
# Granite: neutral greys, no pastel/repeating colour stripes. Flag joints are
# narrow and tonal differences subtle; physical campus stripe inlays survive.
ri=np.floor(yy*4).astype(int);u=xx*2+(ri%2)*.5;ci=np.floor(u).astype(int)%2
px=u%1;py=(yy*4)%1
g=np.clip((np.minimum(np.minimum(px,1-px),np.minimum(py,1-py))+.0015*fine)/.015,0,1)
tone=np.array([[.014,-.012],[-.012,.014],[.006,-.007],[-.006,.007]])[ri,ci]
val=.58+tone+.006*cloud+.009*fine+.013*micro
rgb=val[:,:,None]*np.array([1.008,1.,.976]);rgb=rgb*g[:,:,None]+np.array([.50,.495,.485])*(1-g[:,:,None])
write('fine granite 600x300 flags',rgb,'granite.png')
write('fine granite 600x300 flags normal',normals(g*.045+fine*.003),'granite-normal.png',True)
# Historic ashlar: variable stone lengths by course, natural monochrome-grey
# limestone, subdued mortar and weathering instead of a checkerboard.
rows=7;v=np.floor(yy*rows).astype(int);f=yy*rows%1
tone=np.zeros_like(xx);seam=np.minimum(f,1-f)
for row in range(rows):
 widths=rng.uniform(.15,.32,5);widths/=widths.sum();edges=np.cumsum(np.r_[0,widths]);offset=rng.random()
 x=(xx+offset)%1
 for i in range(5):
  mask=(v==row)&(x>=edges[i])&(x<edges[i+1]);local=(x-edges[i])/widths[i]
  tone[mask]=rng.uniform(-.026,.028)
  seam[mask]=np.minimum(seam[mask],np.minimum(local[mask],1-local[mask]))
g=np.clip((seam+.006*fine)/.023,0,1)
val=.61+tone+.012*cloud+.019*fine+.024*micro
rgb=val[:,:,None]*np.array([1.012,1.,.968]);rgb=rgb*g[:,:,None]+np.array([.515,.51,.495])*(1-g[:,:,None])
write('historic limestone ashlar',rgb,'historic.png')
write('historic limestone ashlar normal',normals(g*.12+fine*.008+micro*.004),'historic-normal.png',True)
# Reduce far-field normal noise on the short lawn. This preserves realistic
# colour, while eliminating the repeating ripples seen in browser review.
for m in bpy.data.materials:
 if m.name.startswith(('Surface 8eaa76','V3 | lawn')):
  for node in m.node_tree.nodes:
   if node.type=='NORMAL_MAP':node.inputs['Strength'].default_value=.15
s=bpy.context.scene;s['Revision']='V4 final | physical palette corrected from live browser screenshots: neutral granite and variable historic limestone, restored original East Quad cladding, public realm and campus life.'
bpy.ops.file.pack_all();bpy.context.preferences.filepaths.save_version=0;bpy.ops.wm.save_as_mainfile(filepath=bpy.data.filepath,compress=True)
print('Final neutral stone and granite palette saved')
