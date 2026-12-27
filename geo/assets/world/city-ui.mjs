export function createCityUI({city,travel,keys,zone,pose,changeView,board,home}){
 document.title='TU Dublin · City Explorer (development preview)';
 const $=id=>document.getElementById(id);
 const styles=document.createElement('style');styles.textContent=`
 body.city-mode #hud{display:none}.city-panel{position:fixed;inset:0;pointer-events:none;color:#eef3ed;font:14px system-ui;z-index:6}
 .city-top,.city-nav,.city-bottom{pointer-events:auto;background:#10292fee;border:1px solid #6f9c90;border-radius:12px;padding:12px;box-shadow:0 6px 24px #0005}
 .city-top{position:absolute;top:14px;left:14px;max-width:min(360px,calc(100vw - 28px))}
 .city-top h1{font-size:21px;margin:0 0 5px}.city-top p{margin:4px 0;font-size:12px;color:#c5d9d4}
 .city-nav{position:absolute;top:14px;right:14px;width:250px;max-width:38vw}.city-nav canvas{width:100%;height:auto;background:#283f40;border-radius:5px}
 .city-nav select{width:100%;padding:7px;background:#1c4148;color:white;border:1px solid #759b99;border-radius:6px;margin:5px 0}
 .city-bottom{position:absolute;bottom:15px;left:14px;display:flex;flex-wrap:wrap;gap:7px;align-items:center;max-width:calc(100vw - 28px)}
 .city-panel button{background:#234950;border:1px solid #81a49b;border-radius:7px;color:white;padding:10px;font:inherit;cursor:pointer}
 .city-panel button:focus-visible{outline:2px solid #ffe3a2}.city-panel button[aria-pressed=true]{background:#8c7041}
 .city-touch{position:absolute;right:14px;bottom:120px;display:none;pointer-events:auto;grid-template-columns:repeat(3,43px);gap:4px}.city-touch button{touch-action:none;padding:10px}
 @media(pointer:coarse){.city-touch{display:grid}} @media(max-width:600px){.city-top{max-width:52vw}.city-top h1{font-size:15px}.city-nav{width:140px}.city-bottom{font-size:11px}}
 `;document.head.append(styles);document.body.classList.add('city-mode');
 const panel=document.createElement('section');panel.className='city-panel';panel.innerHTML=`
 <div class="city-top"><h1>TU Dublin · City Explorer</h1><p id="cityCoverage">Loading city geography…</p><p id="citySpeed">Cycling · 0 km/h</p><p>World preview · OSM · provisional ground levels</p><a href="https://www.openstreetmap.org/copyright" style="color:#eacb8d">Map attribution</a></div>
 <div class="city-nav"><canvas id="cityMap" width="300" height="300" aria-label="Local geographic overview"></canvas><label for="cityDestination">Destination</label><select id="cityDestination"></select><p id="cityDirection">Select a destination.</p><label for="cityTramStop">Luas preview</label><select id="cityTramStop"></select><button id="cityBoard" type="button">Board tram</button><p id="cityNotice" aria-live="polite"></p></div>
 <div class="city-bottom"><button id="cityModeButton" type="button">Dismount (B)</button><button id="cityAutoButton" type="button">Auto-cycle (R)</button><button id="cityView" type="button">Change view (V)</button><button id="cityHome" type="button">Rathdown House</button><button id="cityStory" type="button">Original story</button><span>W/S move or brake · A/D steer · drag to look</span></div>
 <div class="city-touch"><span></span><button data-key="KeyW" aria-label="Forward">▲</button><span></span><button data-key="KeyA" aria-label="Left">◀</button><button data-key="KeyS" aria-label="Brake or back">▼</button><button data-key="KeyD" aria-label="Right">▶</button></div>`;
 document.body.append(panel);
 for(const [i,d] of city.destinations.entries()){const o=document.createElement('option');o.value=i;o.textContent=d.name+(d.available===false?' (expanded data needed)':'');o.disabled=d.available===false;$('cityDestination').append(o);}
 $('cityDestination').onchange=e=>{travel.target=Number(e.target.value);update();};
 for(const [i,d] of city.stops.entries()){const o=document.createElement('option');o.value=i;o.textContent=d.name;$('cityTramStop').append(o);}
 $('cityBoard').onclick=()=>{board(Number($('cityTramStop').value));update();};
 function toggleMode(){if(travel.ride)return;travel.mode=travel.mode==='cycle'?'walk':'cycle';travel.auto=false;travel.speed=0;update();}
 $('cityModeButton').onclick=toggleMode;$('cityAutoButton').onclick=()=>{travel.auto=travel.mode==='cycle'&&!travel.auto;update();};
 $('cityView').onclick=changeView;
 $('cityHome').onclick=()=>{travel.auto=false;travel.speed=0;travel.ride=null;travel.mode='cycle';travel.notice='';home();travel.target=0;$('cityDestination').value='0';update();};
 $('cityStory').onclick=()=>{location.href=location.pathname;};
 for(const b of panel.querySelectorAll('[data-key]')){const clear=()=>keys[b.dataset.key]=false;b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);keys[b.dataset.key]=true;};b.onpointerup=clear;b.onpointercancel=clear;b.onlostpointercapture=clear;}
 let lastMap={x:Infinity,n:Infinity,yaw:Infinity,target:-1,chunks:-1};
 function update(){
  const {x,n,yaw}=pose(),stats=city.stats(),target=city.destinations[travel.target];
  $('cityCoverage').textContent=stats.source+' · '+stats.chunks+' loaded chunks'+(stats.pending?' · '+stats.pending+' loading':'')+(stats.failed?' · '+stats.failed+' unavailable':'');
  $('citySpeed').textContent=(travel.mode==='tram'?'Luas':travel.mode==='cycle'?'Cycling':'Walking')+' · '+Math.round((travel.mode!=='walk'?travel.speed:(keys.KeyW||keys.KeyS||keys.KeyA||keys.KeyD?1.75:0))*3.6)+' km/h';
  $('cityModeButton').disabled=!!travel.ride;$('cityBoard').disabled=!!travel.ride||city.stops.length<2;$('cityTramStop').disabled=!!travel.ride||city.stops.length<2;$('cityNotice').textContent=travel.notice||(!city.stops.length?'Expanded rail data required.':'Board near a mapped stop.');
  $('cityModeButton').textContent=travel.mode==='cycle'?'Dismount (B)':'Mount bike (B)';
  $('cityAutoButton').disabled=travel.mode!=='cycle';$('cityAutoButton').setAttribute('aria-pressed',String(travel.auto));$('cityAutoButton').textContent=travel.auto?'Stop auto-cycle (R)':'Auto-cycle (R)';
  if(target){const dx=target.position[0]-x,dn=target.position[1]-n;const d=Math.hypot(dx,dn);const angle=(Math.atan2(dx,dn)*180/Math.PI+360)%360;$('cityDirection').textContent=d<25?'Near '+target.name:Math.round(d)+' m · bearing '+Math.round(angle)+'° (straight-line, not route)';}
  if(Math.hypot(x-lastMap.x,n-lastMap.n)<3&&Math.abs(yaw-lastMap.yaw)<.06&&lastMap.target===travel.target&&lastMap.chunks===stats.chunks)return;
  lastMap={x,n,yaw,target:travel.target,chunks:stats.chunks};
  const c=$('cityMap'),ctx=c.getContext('2d'),scale=.36,px=e=>150+(e-x)*scale,py=v=>150-(v-n)*scale;ctx.fillStyle='#283f40';ctx.fillRect(0,0,300,300);
  for(const f of [...zone,...city.features()]){if(!['road','building','water','tram'].includes(f.kind)||f.coords.length<2)continue;const p=f.coords;if(!p.some(q=>Math.abs(q[0]-x)<450&&Math.abs(q[1]-n)<450))continue;ctx.strokeStyle=f.kind==='road'?'#9caaa8':f.kind==='water'?'#6da4b6':f.kind==='tram'?'#cfaf75':'#586c6a';ctx.lineWidth=f.kind==='road'?2:1;ctx.beginPath();p.forEach((q,i)=>i?ctx.lineTo(px(q[0]),py(q[1])):ctx.moveTo(px(q[0]),py(q[1])));ctx.stroke();}
  if(target){const dx=target.position[0]-x,dn=target.position[1]-n,a=Math.max(1,Math.max(Math.abs(dx),Math.abs(dn))*scale/138);ctx.strokeStyle='#f6d582';ctx.setLineDash([5,4]);ctx.beginPath();ctx.moveTo(150,150);ctx.lineTo(150+dx*scale/a,150-dn*scale/a);ctx.stroke();ctx.setLineDash([]);}
  ctx.save();ctx.translate(150,150);ctx.rotate(-yaw);ctx.fillStyle='#f6d582';ctx.beginPath();ctx.moveTo(0,-11);ctx.lineTo(-7,8);ctx.lineTo(7,8);ctx.closePath();ctx.fill();ctx.restore();ctx.fillStyle='white';ctx.font='12px system-ui';ctx.fillText('N ↑',264,19);
 }
 update();return {update,toggleMode};
}
