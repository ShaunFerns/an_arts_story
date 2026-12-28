import {routeRemaining} from './city-route.mjs';
export function createCityUI({city,travel,keys,zone,mobile=false,pose,changeView,board,home}){
 document.title='TU Dublin · City Explorer';
 const $=id=>document.getElementById(id);
 const styles=document.createElement('style');styles.textContent=`
 body.city-mode #hud{display:none} body.city-mode{overscroll-behavior:none;touch-action:none} .city-panel,.city-panel button,.city-touch{-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;-webkit-tap-highlight-color:transparent}.city-panel button{touch-action:manipulation}.city-panel{position:fixed;inset:0;pointer-events:none;color:#f6f5f0;font:13px system-ui;z-index:6}
 .city-top,.city-nav,.city-bottom{pointer-events:auto;background:#243e3eef;border:1px solid #ffffff24;border-radius:14px;box-shadow:0 6px 21px #0003}
 .city-top{position:absolute;top:14px;left:14px;padding:12px 16px;min-width:135px}
 .city-top h1{font-size:12px;font-weight:650;letter-spacing:.045em;margin:0 0 7px;color:#c6d6d4}.city-top p{margin:0;color:#d9e2dd}
 #citySpeed{font-size:23px;font-weight:700;letter-spacing:-.05em;line-height:1.15;font-variant-numeric:tabular-nums}
 .city-top #cityCoverage{font-size:10px;color:#a8c0bb;margin-top:6px;max-width:180px}
 .city-nav{position:absolute;top:14px;right:14px;width:210px;padding:9px;max-width:42vw}
 .city-nav canvas{display:block;width:100%;height:auto;background:#273a41;border-radius:9px;margin:6px 0}
 .city-nav select{width:100%;padding:7px;background:#24363d;color:white;border:1px solid #ffffff35;border-radius:7px;margin:4px 0;font:inherit;}
 .city-nav label{font-size:11px;color:#abc0c0}.city-nav p{margin:5px 0 0;font-size:11px;color:#d5dfde}.city-nav summary{cursor:pointer;font-size:11px;color:#c9d6d3;margin:10px 0 3px}
 .city-nav a{color:#c3d6d1;font-size:10px}
 .city-nav-header{display:flex;align-items:center;justify-content:space-between;font-size:11px;font-weight:600;letter-spacing:.06em;text-transform:uppercase}
 .city-bottom{position:absolute;bottom:15px;left:14px;padding:7px;display:flex;flex-wrap:wrap;gap:5px;align-items:center;max-width:calc(100vw - 28px)}
 .city-panel button{background:#385c59;border:1px solid #ffffff16;border-radius:8px;color:white;padding:9px 10px;font:inherit;cursor:pointer}
 .city-panel button:focus-visible{outline:2px solid #e6cb81}.city-panel button[aria-pressed=true]{background:#e9ce8d;color:#292b29}.city-panel button:disabled{opacity:.5}
 #cityModeButton{background:#3e665e}#cityMapToggle{font-size:11px;padding:4px 8px}#cityStory{font-size:11px;color:#bbc8c7}
 .city-help{position:absolute;bottom:70px;left:15px;color:#fff;text-shadow:0 1px 5px #000;font-size:11px;background:#18262b85;border-radius:5px;padding:5px 8px}
  .city-touch{position:absolute;inset:auto 0 max(18px,env(safe-area-inset-bottom)) 0;display:none;pointer-events:none;justify-content:space-between;align-items:end;padding:0 16px}
 .city-touch-group{pointer-events:auto;display:flex;gap:12px;align-items:center;touch-action:none}
 .city-touch button{touch-action:none;width:66px;height:66px;padding:0;border-radius:22px;background:#172b32df;font-size:26px;font-weight:700;line-height:1;border:1px solid #ffffff50;box-shadow:0 4px 15px #0005}
 .city-touch button[data-active=true]{background:#e2c47a;color:#243037;transform:scale(.97)}
 .city-touch .city-pedal{width:72px;height:76px;background:#285e51e8;font-size:12px;display:grid;place-content:center;gap:4px}
 .city-touch .city-pedal strong{font-size:24px}.city-touch .city-brake{background:#633c3be8;font-size:12px;width:62px;height:62px}
 .city-mobile .city-touch{display:flex}.city-mobile .city-help{display:none}
 .city-mobile .city-top{left:10px;top:max(10px,env(safe-area-inset-top));padding:9px 12px;min-width:0}
 .city-mobile .city-nav{right:10px;top:max(10px,env(safe-area-inset-top));width:150px;max-width:44vw}
 .city-mobile .city-bottom{bottom:calc(max(18px,env(safe-area-inset-bottom)) + 89px);left:50%;transform:translateX(-50%);width:max-content;max-width:calc(100vw - 20px);padding:4px;gap:4px;justify-content:center;background:#18262bcb}
 .city-mobile .city-bottom button{font-size:11px;padding:8px 9px}
 .city-mobile #cityStory{display:none}
 .city-mobile .city-nav[data-collapsed=true] .city-nav-body{display:none}
 .city-mobile #cityCoverage{font-size:9px}
 @media(max-width:420px){.city-touch{padding:0 10px}.city-touch-group{gap:7px}.city-touch button{width:57px;height:62px}.city-touch .city-pedal{width:65px;height:72px}.city-touch .city-brake{width:55px;height:60px}}
 @media(max-height:500px){.city-mobile .city-bottom{bottom:max(15px,env(safe-area-inset-bottom));max-width:36vw}.city-mobile .city-touch button{width:60px;height:60px}.city-mobile .city-nav{width:125px}}
 @media(pointer:coarse){.city-help{display:none}}
 @media(max-width:600px){.city-top{min-width:100px;padding:9px 12px}.city-top h1{font-size:10px}#citySpeed{font-size:19px}.city-nav{width:144px}.city-bottom{font-size:11px;gap:4px;left:10px;bottom:10px;max-width:calc(100vw - 20px)}.city-panel button{padding:9px 8px}.city-help{display:none}}
`;document.head.append(styles);document.body.classList.add('city-mode');
 const panel=document.createElement('section');panel.className='city-panel'+(mobile?' city-mobile':'');panel.innerHTML=`
 <div class="city-top"><h1>TU Dublin · City Explorer</h1><p id="citySpeed">Cycling · 0 km/h</p><p id="cityCoverage">Loading city geography…</p></div>
 <div class="city-nav" id="cityNav"><div class="city-nav-header"><span>Navigation</span><button id="cityMapToggle" aria-expanded="true" aria-controls="cityMap" type="button">Hide map</button></div><div class="city-nav-body"><canvas id="cityMap" width="300" height="300" aria-label="Local geographic overview"></canvas><label for="cityDestination">Destination</label><select id="cityDestination"></select><p id="cityDirection">Select a destination.</p><details><summary>Luas &amp; map information</summary><label for="cityTramStop">Luas destination</label><select id="cityTramStop"></select><button id="cityBoard" type="button">Board tram</button><p id="cityNotice" aria-live="polite"></p><p>Illustrative street detail and ground levels.</p></details><a href="https://www.openstreetmap.org/copyright">© OpenStreetMap contributors</a></div></div>
 <div class="city-bottom"><button id="cityModeButton" type="button">Dismount (B)</button><button id="cityAutoButton" type="button">Auto-cycle (R)</button><button id="cityView" type="button">Change view (V)</button><button id="cityHome" type="button">Rathdown House</button><button id="cityStory" type="button">Original story</button></div>
 <div class="city-help">W / S accelerate &amp; brake · A / D steer · drag to look · Esc stop</div>
 <div class="city-touch"><div class="city-touch-group"><button data-key="KeyA" aria-label="Steer left">←</button><button data-key="KeyD" aria-label="Steer right">→</button></div><div class="city-touch-group"><button class="city-brake" data-key="KeyS" aria-label="Brake">BRAKE</button><button class="city-pedal" data-key="KeyW" aria-label="Pedal"><strong>↑</strong> PEDAL</button></div></div>`;
 document.body.append(panel);
 if(mobile){$('cityNav').dataset.collapsed='true';$('cityMap').style.display='none';$('cityMapToggle').textContent='Map';$('cityMapToggle').setAttribute('aria-expanded','false');$('cityView').textContent='Camera';$('cityHome').textContent='Home';}
 panel.addEventListener('contextmenu',e=>e.preventDefault());
 panel.addEventListener('selectstart',e=>{if(!e.target.closest?.('select'))e.preventDefault();});
 panel.addEventListener('dragstart',e=>e.preventDefault());
 $('cityMapToggle').onclick=()=>{const hidden=$('cityMap').style.display==='none';$('cityMap').style.display=hidden?'block':'none';$('cityMapToggle').textContent=hidden?'Hide map':mobile?'Map':'Show map';$('cityNav').dataset.collapsed=String(mobile&&!hidden);$('cityMapToggle').setAttribute('aria-expanded',String(hidden));if(hidden){lastMap.x=Infinity;update();}};
 for(const [i,d] of city.destinations.entries()){const o=document.createElement('option');o.value=i;o.textContent=d.name+(d.available===false?' (expanded data needed)':'');o.disabled=d.available===false;$('cityDestination').append(o);}
 $('cityDestination').onchange=e=>{travel.target=Number(e.target.value);update();};
 for(const [i,d] of city.stops.entries()){const o=document.createElement('option');o.value=i;o.textContent=d.name;$('cityTramStop').append(o);}
 $('cityBoard').onclick=()=>{board(Number($('cityTramStop').value));update();};
 function toggleMode(){if(travel.ride)return;travel.mode=travel.mode==='cycle'?'walk':'cycle';travel.auto=false;travel.speed=0;travel.steer=0;update();}
 $('cityModeButton').onclick=toggleMode;$('cityAutoButton').onclick=()=>{travel.auto=travel.mode==='cycle'&&!travel.auto;update();};
 $('cityView').onclick=changeView;
 $('cityHome').onclick=()=>{travel.auto=false;travel.speed=0;travel.ride=null;travel.mode='cycle';travel.notice='';home();travel.target=0;$('cityDestination').value='0';update();};
 $('cityStory').onclick=()=>{location.href=location.pathname;};
 const pointers=new Map();
 function clearPointer(e){const b=pointers.get(e.pointerId);if(!b)return;pointers.delete(e.pointerId);if(![...pointers.values()].includes(b)){keys[b.dataset.key]=false;b.dataset.active='false';}}
 function releaseAll(){for(const b of pointers.values()){keys[b.dataset.key]=false;b.dataset.active='false';}pointers.clear();}
 for(const b of panel.querySelectorAll('[data-key]')){
  b.draggable=false;
  b.addEventListener('pointerdown',e=>{e.preventDefault();e.stopPropagation();pointers.set(e.pointerId,b);try{b.setPointerCapture(e.pointerId);}catch{}keys[b.dataset.key]=true;b.dataset.active='true';});
  b.addEventListener('pointerup',clearPointer);b.addEventListener('pointercancel',clearPointer);b.addEventListener('lostpointercapture',clearPointer);
  b.addEventListener('contextmenu',e=>e.preventDefault());b.addEventListener('touchstart',e=>e.preventDefault(),{passive:false});
 }
 window.addEventListener('blur',releaseAll);window.addEventListener('pagehide',releaseAll);
 document.addEventListener('visibilitychange',()=>{if(document.hidden)releaseAll();});
 let lastMap={x:Infinity,n:Infinity,yaw:Infinity,target:-1,chunks:-1};
 let route=null,routeKey='',routePending=false,routeOrigin=null,routeRevision=0,lastPlan=0;
 function routeFor(x,n,target){
  const mode=travel.mode==='walk'?'walk':'cycle',key=travel.target+'-'+mode,now=performance.now();
  const remaining=routeRemaining(route,[x,n]);
  if(routePending&&key===routeKey)return remaining;
  if(key!==routeKey||(!route&&now-lastPlan>18000)||(remaining?.offRoute>28&&now-lastPlan>4500)){
   routeKey=key;routePending=true;routeOrigin=[x,n];lastPlan=now;route=null;const revision=++routeRevision;
   city.planRoute([x,n],target.position,mode).then(r=>{if(revision===routeRevision){route=r;routePending=false;lastMap.x=Infinity;update();}}).catch(()=>{if(revision===routeRevision){routePending=false;lastMap.x=Infinity;update();}});
  }
  return routeRemaining(route,[x,n]);
 }
 function update(){
  const {x,n,yaw}=pose(),stats=city.stats(),target=city.destinations[travel.target];
  const remaining=target&&city.planRoute?routeFor(x,n,target):null;
  $('cityCoverage').textContent=stats.source==='Expanded OSM snapshot'?(stats.pending?'Loading surroundings…':stats.failed?'Some streets unavailable':'City map ready'):'Campus map only';
  $('citySpeed').textContent=(travel.mode==='tram'?'Luas':travel.mode==='cycle'?'Cycling':'Walking')+' · '+Math.round((travel.mode!=='walk'?travel.speed:(keys.KeyW||keys.KeyS||keys.KeyA||keys.KeyD?1.75:0))*3.6)+' km/h';
  $('cityModeButton').disabled=!!travel.ride;$('cityBoard').disabled=!!travel.ride||city.stops.length<2;$('cityTramStop').disabled=!!travel.ride||city.stops.length<2;$('cityNotice').textContent=travel.notice||(!city.stops.length?'Expanded rail data required.':'Board near a mapped stop.');
  $('cityModeButton').textContent=travel.mode==='cycle'?(mobile?'Walk':'Dismount (B)'):(mobile?'Cycle':'Mount bike (B)');
  $('cityAutoButton').disabled=travel.mode!=='cycle';$('cityAutoButton').setAttribute('aria-pressed',String(travel.auto));$('cityAutoButton').textContent=travel.auto?(mobile?'Stop cruise':'Stop auto-cycle (R)'):(mobile?'Cruise':'Auto-cycle (R)');
  if(target){const dx=target.position[0]-x,dn=target.position[1]-n;const d=Math.hypot(dx,dn);const angle=(Math.atan2(dx,dn)*180/Math.PI+360)%360;$('cityDirection').textContent=d<25?'Near '+target.name:remaining&&remaining.offRoute<=28?Math.round(remaining.metres)+' m along mapped '+(travel.mode==='walk'?'walking':'cycling')+' route':routePending?'Finding mapped route…':Math.round(d)+' m · bearing '+Math.round(angle)+'° '+(city.planRoute?'(route unavailable)':'(straight-line, not route)');}
  if($('cityMap').style.display==='none')return;
  if(Math.hypot(x-lastMap.x,n-lastMap.n)<3&&Math.abs(yaw-lastMap.yaw)<.06&&lastMap.target===travel.target&&lastMap.chunks===stats.chunks)return;
  lastMap={x,n,yaw,target:travel.target,chunks:stats.chunks};
  const c=$('cityMap'),ctx=c.getContext('2d'),scale=.36,px=e=>150+(e-x)*scale,py=v=>150-(v-n)*scale;ctx.fillStyle='#345657';ctx.fillRect(0,0,300,300);
  for(const f of [...zone,...city.features()]){if(!['road','building','water','tram'].includes(f.kind)||f.coords.length<2)continue;const p=f.coords;if(!p.some(q=>Math.abs(q[0]-x)<450&&Math.abs(q[1]-n)<450))continue;ctx.strokeStyle=f.kind==='road'?'#93a5a4':f.kind==='water'?'#6da4b6':f.kind==='tram'?'#cfaf75':'#46595d';ctx.lineWidth=f.kind==='road'?2:1;ctx.beginPath();p.forEach((q,i)=>i?ctx.lineTo(px(q[0]),py(q[1])):ctx.moveTo(px(q[0]),py(q[1])));if(f.kind==='building'&&p.length>3){ctx.fillStyle='#506c65';ctx.fill();}ctx.stroke();}
  if(remaining&&remaining.points.length>1&&remaining.offRoute<=28){ctx.strokeStyle='#f5cb70';ctx.lineWidth=4;ctx.lineJoin='round';ctx.beginPath();remaining.points.forEach((q,i)=>i?ctx.lineTo(px(q[0]),py(q[1])):ctx.moveTo(px(q[0]),py(q[1])));ctx.stroke();const q=remaining.points.at(-1);ctx.fillStyle='#f6d582';ctx.beginPath();ctx.arc(px(q[0]),py(q[1]),5,0,Math.PI*2);ctx.fill();}
  else if(target){const dx=target.position[0]-x,dn=target.position[1]-n,a=Math.max(1,Math.max(Math.abs(dx),Math.abs(dn))*scale/138);ctx.strokeStyle='#f6d582';ctx.setLineDash([5,4]);ctx.beginPath();ctx.moveTo(150,150);ctx.lineTo(150+dx*scale/a,150-dn*scale/a);ctx.stroke();ctx.setLineDash([]);}
  ctx.save();ctx.translate(150,150);ctx.rotate(-yaw);ctx.fillStyle='#f6d582';ctx.beginPath();ctx.moveTo(0,-11);ctx.lineTo(-7,8);ctx.lineTo(7,8);ctx.closePath();ctx.fill();ctx.restore();ctx.fillStyle='white';ctx.font='12px system-ui';ctx.fillText('N ↑',264,19);
 }
 update();return {update,toggleMode,routeStats:()=>({route:route?{metres:route.metres,points:route.points.length,fromSnap:route.fromSnap,toSnap:route.toSnap}:null,pending:routePending})};
}

