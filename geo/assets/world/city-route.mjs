// Map-matched, mode-aware navigation; road graph only, never a straight-line
// "route". OSM geometry remains authoritative, not the decorative 3D assets.
const d=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
function road(f,mode){
 const t=f.tags||{};if(f.kind!=='road'||f.coords?.length<2||t.area==='yes'||['no','private'].includes(t.access)||['motorway','motorway_link','trunk','trunk_link','construction','proposed','raceway'].includes(t.highway)||!t.highway)return false;
 return mode==='cycle'?t.bicycle!=='no'&&t.highway!=='steps'&&!(t.highway==='footway'&&t.bicycle==='dismount'):t.foot!=='no';
}
export function findCampusRoute(features,from,to,mode='cycle'){
 const nodes=new Map(),edges=new Map(),seen=new Set();
 const key=p=>p.map(x=>Math.round(x*2)).join(',');
 function node(p){const k=key(p);if(!nodes.has(k)){nodes.set(k,p);edges.set(k,[]);}return k;}
 function link(a,b,t){const len=d(nodes.get(a),nodes.get(b));if(len<.1)return;const foot=['footway','path','pedestrian'].includes(t.highway),main=['primary','secondary','tertiary'].includes(t.highway);
  const penalty=mode==='cycle'?(main?1.32:foot&&t.bicycle!=='designated'&&t.bicycle!=='yes'?1.16:t.highway==='cycleway'?.88:1):main?1.18:1;edges.get(a).push([b,len*penalty]);}
 for(const f of features){if(!road(f,mode))continue;const id=f.sourceId||f.id;if(seen.has(id))continue;seen.add(id);const t=f.tags||{},one=mode==='cycle'&&t['oneway:bicycle']!=='no'?(t['oneway:bicycle']||t.oneway):null;
  for(let i=1;i<f.coords.length;i++){
   // Intermediate graph nodes reduce snap distances to longer streets.
   const a=f.coords[i-1],b=f.coords[i],s=Math.max(1,Math.ceil(d(a,b)/9));let last=node(a);
   for(let j=1;j<=s;j++){const q=j===s?b:[a[0]+(b[0]-a[0])*j/s,a[1]+(b[1]-a[1])*j/s],next=node(q);if(last!==next){if(one!=='-1')link(last,next,t);if(one!=='yes'&&one!=='1'&&one!=='true')link(next,last,t);}last=next;}
  }
 }
 const closest=(p,howMany=5)=>[...nodes].map(([k,q])=>[k,d(p,q)]).filter(([k,dist])=>dist<85).sort((a,b)=>a[1]-b[1]).slice(0,howMany);
 const starts=closest(from),ends=closest(to);if(!starts.length||!ends.length)return null;
 // Multi-source Dijkstra using a binary heap. Penalize snaps, so short route
 // distance cannot substitute for a long off-network shortcut.
 const goal=new Map(ends),dist=new Map(),prev=new Map(),heap=[];
 function push(item){let i=heap.length;heap.push(item);while(i){const p=(i-1)>>1;if(heap[p][1]<=item[1])break;heap[i]=heap[p];i=p;}heap[i]=item;}
 function pop(){const a=heap[0],last=heap.pop();if(heap.length){let i=0;while(i*2+1<heap.length){let c=i*2+1;if(c+1<heap.length&&heap[c+1][1]<heap[c][1])c++;if(heap[c][1]>=last[1])break;heap[i]=heap[c];i=c;}heap[i]=last;}return a;}
 for(const [k,s] of starts){dist.set(k,s*2.6);push([k,s*2.6]);}
 let best=null,score=Infinity,iterations=0;
 while(heap.length&&iterations++<150000){const [k,v]=pop();if(v!==dist.get(k)||v>score)continue;if(goal.has(k)&&v+goal.get(k)*2.6<score){score=v+goal.get(k)*2.6;best=k;}
  for(const [q,w] of edges.get(k)){const v2=v+w;if(v2<(dist.get(q)??Infinity)&&v2<score){dist.set(q,v2);prev.set(q,k);push([q,v2]);}}
 }
 if(!best)return null;
 const points=[nodes.get(best)];for(let k=best;prev.has(k);){k=prev.get(k);points.push(nodes.get(k));}points.reverse();if(points.length<2)return null;
 const metres=points.slice(1).reduce((sum,p,i)=>sum+d(p,points[i]),0);
 return {points,metres,fromSnap:d(from,points[0]),toSnap:d(to,points.at(-1)),mode};
}
export function routeRemaining(route,pos){
 if(!route)return null;let best=null;
 for(let i=1;i<route.points.length;i++){const a=route.points[i-1],b=route.points[i],dx=b[0]-a[0],dn=b[1]-a[1],l=dx*dx+dn*dn,t=l?Math.max(0,Math.min(1,((pos[0]-a[0])*dx+(pos[1]-a[1])*dn)/l)):0,q=[a[0]+t*dx,a[1]+t*dn],dist=d(pos,q);if(!best||dist<best.distance)best={distance:dist,i,q};}
 if(!best)return null;const points=[best.q,...route.points.slice(best.i)];let metres=points.slice(1).reduce((sum,p,i)=>sum+d(p,points[i]),0);
 return {points,metres,offRoute:best.distance};
}
