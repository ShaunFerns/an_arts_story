export const TILE=256;
export const bounds=[-768,-2048,2304,1024];
export const key=(x,n)=>Math.floor(x/TILE)+'_'+Math.floor(n/TILE);
export const centre=points=>points.reduce((s,p)=>[s[0]+p[0]/points.length,s[1]+p[1]/points.length],[0,0]);
export function insideBounds(x,n,b=bounds){return x>b[0]+2&&x<b[2]-2&&n>b[1]+2&&n<b[3]-2;}
export function heightFor(tags={}) {
 const h=Number.parseFloat(tags.height), l=Number.parseFloat(tags['building:levels']);
 return h>1&&h<120?h:l>0&&l<40?l*3.1:9;
}
// Unknown storey counts remain explicit visual estimates. Small outbuildings
// should not become three-storey blocks; tagged heights always take priority.
export function estimatedUrbanHeight(f){
 const t=f.tags||{},h=Number.parseFloat(t.height),l=Number.parseFloat(t['building:levels']);
 if(h>1&&h<120||l>0&&l<40)return heightFor(t);
 let area=0;for(let i=1;i<f.coords.length;i++)area+=f.coords[i-1][0]*f.coords[i][1]-f.coords[i][0]*f.coords[i-1][1];
 area=Math.abs(area)/2;
 const seed=[...String(f.sourceId||f.id)].reduce((a,c)=>Math.imul(a,31)+c.charCodeAt(0),0)>>>0;
 if(area<22||['shed','garage','garages','roof','service'].includes(t.building))return 3.2;
 if(['industrial','warehouse'].includes(t.building))return 6.4;
 if(['apartments','office','commercial','retail','university','college'].includes(t.building))return (3+seed%3)*3.1;
 return (2+seed%2)*3.1;
}
export function legacyCovered(f,ids){
 if(!ids.has(f.sourceId||f.id))return false;
 const d=Math.hypot(...centre(ids.get(f.sourceId||f.id).coords));
 return ({building:d<510,road:d<640,barrier:d<540,land:d<470,tram:d<550})[f.kind]??false;
}
export function distanceToSegment(p,a,b){
 const dx=b[0]-a[0],dy=b[1]-a[1],l=dx*dx+dy*dy;
 const t=l?Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dy)/l)):0;
 return Math.hypot(p[0]-a[0]-t*dx,p[1]-a[1]-t*dy);
}
export function inPolygon(p,poly){let inside=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const a=poly[i],b=poly[j];if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])inside=!inside;}return inside;}
export function featuresWithin(x,n,r){const out=[];for(let i=Math.floor((x-r)/TILE);i<=Math.floor((x+r)/TILE);i++)for(let j=Math.floor((n-r)/TILE);j<=Math.floor((n+r)/TILE);j++)out.push(i+'_'+j);return out;}
export function roadWidth(t={}){const w=Number.parseFloat(t.width);if(w>=.8&&w<=28)return w;return ['primary','secondary','trunk'].includes(t.highway)?12:['tertiary','residential','unclassified'].includes(t.highway)?7:['footway','path','cycleway','steps','pedestrian'].includes(t.highway)?2.4:4.5;}
export function speedFor(mode,fast=false){return mode==='cycle'?(fast?8:5.5):(fast?3.5:1.75);}
// Physical rail graph only; not a Luas timetable or guaranteed operating service.
export function railPath(lines,origin,destination,maxSnap=65){
 const nodes=new Map(),edges=new Map();
 function add(p){const k=p.map(v=>Math.round(v*2)).join(',');if(!nodes.has(k)){nodes.set(k,p);edges.set(k,[]);}return k;}
 for(const line of lines)for(let i=1;i<line.length;i++){const a=add(line[i-1]),b=add(line[i]);if(a===b)continue;const w=Math.hypot(nodes.get(a)[0]-nodes.get(b)[0],nodes.get(a)[1]-nodes.get(b)[1]);edges.get(a).push([b,w]);edges.get(b).push([a,w]);}
 function snap(p){let best=null,d=maxSnap;for(const [k,q] of nodes){const n=Math.hypot(p[0]-q[0],p[1]-q[1]);if(n<d){best=k;d=n;}}return best;}
 const start=snap(origin),end=snap(destination);if(!start||!end||start===end)return null;
 const dist=new Map([[start,0]]),previous=new Map(),todo=new Set([start]);
 while(todo.size){let cur=null,value=Infinity;for(const k of todo)if(dist.get(k)<value){cur=k;value=dist.get(k);}todo.delete(cur);if(cur===end)break;for(const [k,w] of edges.get(cur)){if(value+w<(dist.get(k)??Infinity)){dist.set(k,value+w);previous.set(k,cur);todo.add(k);}}}
 if(!dist.has(end))return null;
 const route=[nodes.get(end)];for(let k=end;k!==start;){k=previous.get(k);if(!k)return null;route.push(nodes.get(k));}return route.reverse();
}
