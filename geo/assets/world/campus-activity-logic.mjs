// Map-based ambience, independent of Three.js. Every segment is sampled
// against the same collision and planter rules used by the local player.
const d=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const lerp=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
export function permitted(f,mode){
 const t=f.tags||{};if(f.kind!=='road'||f.coords?.length<2||t.area==='yes'||['private','no'].includes(t.access))return false;
 if(mode==='cycle')return ['cycleway','footway','path','pedestrian','living_street','residential','service','unclassified'].includes(t.highway)&&t.bicycle!=='no'&&t.highway!=='footway'||(['footway','path','pedestrian'].includes(t.highway)&&['yes','designated','permissive'].includes(t.bicycle));
 return ['footway','path','pedestrian','living_street','steps','cycleway'].includes(t.highway)&&t.foot!=='no'&&t.highway!=='steps';
}
export function activityPaths(features,x,n,canUse,mode='walk',radius=105){
 const seen=new Set(),out=[];
 for(const f of features){
  if(!permitted(f,mode))continue;const id=f.sourceId||f.id;if(seen.has(id))continue;seen.add(id);
  const pts=f.coords;if(!pts.some(p=>d(p,[x,n])<radius+35)&&!pts.slice(1).some((b,i)=>d(lerp(pts[i],b,.5),[x,n])<radius+35))continue;
  let points=[],len=0,part=0;
  const flush=()=>{if(len>=12&&points.length>=2){out.push({id:id+'-'+part++,points,length:len});}points=[];len=0;};
  for(let i=1;i<pts.length;i++){
   const a=pts[i-1],b=pts[i],length=d(a,b),steps=Math.ceil(length/1.5);
   if(steps>650){flush();continue;}
   for(let j=0;j<=steps;j++){const p=lerp(a,b,j/Math.max(1,steps));if(d(p,[x,n])>radius+12||!canUse(...p)){flush();continue;}
    if(!points.length){points=[p];continue;}
    const inc=d(points.at(-1),p);if(inc>.01&&inc<=2){points.push(p);len+=inc;}else if(inc>2){flush();points=[p];}
   }
  }flush();
 }
 return out;
}
export function samplePath(path,distance){
 let q=Math.max(0,Math.min(path.length,distance));
 for(let i=1;i<path.points.length;i++){const a=path.points[i-1],b=path.points[i],len=d(a,b);if(q<=len||i===path.points.length-1)return {point:lerp(a,b,len?Math.max(0,Math.min(1,q/len)):0),angle:Math.atan2(a[0]-b[0],b[1]-a[1])};q-=len;}
 return {point:path.points[0],angle:0};
}
export function advancePath(distance,dir,length,travel){
 let q=distance+dir*travel;
 if(q>length){q=Math.max(0,length-(q-length));dir=-1;}else if(q<0){q=Math.min(length,-q);dir=1;}
 return {distance:q,dir};
}
