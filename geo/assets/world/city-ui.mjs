export function createCityUI({city,travel,keys,zone,pose,changeView,board,home}){
 document.title='TU Dublin · City Explorer (development preview)';
 const $=id=>document.getElementById(id);
 const styles=document.createElement('style');styles.textContent=`
 body.city-mode #hud{display:none}.city-panel{position:fixed;inset:0;pointer-events:none;color:#f6f5f0;font:13px system-ui;z-index:6}
 .city-top,.city-nav,.city-bottom{pointer-events:auto;background:#18262bef;border:1px solid #ffffff24;border-radius:14px;box-shadow:0 6px 21px #0003}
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
 .city-panel button{background:#30434a;border:1px solid #ffffff16;border-radius:8px;color:white;padding:9px 10px;font:inherit;cursor:pointer}
 .city-panel button:focus-visible{outline:2px solid #e6cb81}.city-panel button[aria-pressed=true]{background:#e8c77d;color:#292b29}.city-panel button:disabled{opacity:.5}
 #cityModeButton{background:#3e665e}#cityMapToggle{font-size:11px;padding:4px 8px}#cityStory{font-size:11px;color:#bbc8c7}
 .city-help{position:absolute;bottom:70px;left:15px;color:#fff;text-shadow:0 1px 5px #000;font-size:11px;background:#18262b85;border-radius:5px;padding:5px 8px}
 .city-touch{position:absolute;right:14px;bottom:104px;display:none;pointer-events:auto;grid-template-columns:repeat(3,53px);gap:5px}.city-touch button{touch-action:none;padding:14px;background:#18262bd9;font-size:17px}
 @media(pointer:coarse){.city-touch{display:grid}.city-help{display:none}}
 @media(max-width:600px){.city-top{min-width:100px;padding:9px 12px}.city-top h1{font-size:10px}#citySpeed{font-size:19px}.city-nav{width:144px}.city-bottom{font-size:11px;gap:4px;left:10px;bottom:10px;max-width:calc(100vw - 20px)}.city-panel button{padding:9px 8px}.city-help{display:none}.city-touch{right:10px;bottom:105px}}
`;document.head.append(styles);document.body.classList.add('city-mode');
 const panel=document.createElement('section');panel.className='city-panel';panel.innerHTML=`
 <div class="city-top"><h1>TU Dublin · City Explorer</h1><p id="citySpeed">Cycling · 0 km/h</p><p id="cityCoverage">Loading city geography…</p></div>
 <div class="city-nav"><div class="city-nav-header"><span>Navigation</span><button id="cityMapToggle" aria-expanded="true" aria-controls="cityMap" type="button">Hide map</button></div><canvas id="cityMap" width="300" height="300" aria-label="Local geographic overview"></canvas><label for="cityDestination">Destination</label><select id="cityDestination"></select><p id="cityDirection">Select a destination.</p><details><summary>Luas &amp; map information</summary><label for="cityTramStop">Luas destination</label><select id="cityTramStop"></select><button id="cityBoard" type="button">Board tram</button><p id="cityNotice" aria-live="polite"></p><p>Illustrative street detail and ground levels.</p></details><a href="https://www.openstreetmap.org/copyright">© OpenStreetMap contributors</a></div>
 <div class="city-bottom"><button id="cityModeButton" type="button">Dismount (B)</button><button id="cityAutoButton" type="button">Auto-cycle (R)</button><button id="cityView" type="button">Change view (V)</button><button id="cityHome" type="button">Rathdown House</button><button id="cityStory" type="button">Original story</button></div>
 <div class="city-help">W / S accelerate &amp; brake · A / D steer · drag to look · Esc stop</div>
 <div class="city-touch"><span></span><button data-key="KeyW" aria-label="Forward">▲</button><span></span><button data-key="KeyA" aria-label="Left">◀</button><button data-key="KeyS" aria-label="Brake or back">▼</button><button data-key="KeyD" aria-label="Right">▶</button></div>`;
 document.body.append(panel);
 $('cityMapToggle').onclick=()=>{const hidden=$('cityMap').style.display==='none';$('cityMap').style.display=hidden?'block':'none';$('cityMapToggle').textContent=hidden?'Hide map':'Show map';$('cityMapToggle').setAttribute('aria-expanded',String(hidden));if(hidden){lastMap.x=Infinity;update();}};
 for(const [i,d] of city.destinations.entries()){const o=document.createElement('option');o.value=i;o.textContent=d.name+(d.available===false?' (expanded data needed)':'');o.disabled=d.available===false;$('cityDestination').append(o);}
 $('cityDestination').onchange=e=>{travel.target=Number(e.target.value);update();};
 for(const [i,d] of city.stops.entries()){const o=document.createElement('option');o.value=i;o.textContent=d.name;$('cityTramStop').append(o);}
 $('cityBoard').onclick=()=>{board(Number($('cityTramStop').value));update();};
 function toggleMode(){if(travel.ride)return;travel.mode=travel.mode==='cycle'?'walk':'cycle';travel.auto=false;travel.speed=0;travel.steer=0;update();}
 $('cityModeButton').onclick=toggleMode;$('cityAutoButton').onclick=()=>{travel.auto=travel.mode==='cycle'&&!travel.auto;update();};
 $('cityView').onclick=changeView;
 $('cityHome').onclick=()=>{travel.auto=false;travel.speed=0;travel.ride=null;travel.mode='cycle';travel.notice='';home();travel.target=0;$('cityDestination').value='0';update();};
 $('cityStory').onclick=()=>{location.href=location.pathname;};
 for(const b of panel.querySelectorAll('[data-key]')){const clear=()=>keys[b.dataset.key]=false;b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);keys[b.dataset.key]=true;};b.onpointerup=clear;b.onpointercancel=clear;b.onlostpointercapture=clear;}
 let lastMap={x:Infinity,n:Infinity,yaw:Infinity,target:-1,chunks:-1};
 function update(){
  const {x,n,yaw}=pose(),stats=city.stats(),target=city.destinations[travel.target];
  $('cityCoverage').textContent=stats.source==='Expanded OSM snapshot'?(stats.pending?'Loading surroundings…':stats.failed?'Some streets unavailable':'City map ready'):'Campus map only';
  $('citySpeed').textContent=(travel.mode==='tram'?'Luas':travel.mode==='cycle'?'Cycling':'Walking')+' · '+Math.round((travel.mode!=='walk'?travel.speed:(keys.KeyW||keys.KeyS||keys.KeyA||keys.KeyD?1.75:0))*3.6)+' km/h';
  $('cityModeButton').disabled=!!travel.ride;$('cityBoard').disabled=!!travel.ride||city.stops.length<2;$('cityTramStop').disabled=!!travel.ride||city.stops.length<2;$('cityNotice').textContent=travel.notice||(!city.stops.length?'Expanded rail data required.':'Board near a mapped stop.');
  $('cityModeButton').textContent=travel.mode==='cycle'?'Dismount (B)':'Mount bike (B)';
  $('cityAutoButton').disabled=travel.mode!=='cycle';$('cityAutoButton').setAttribute('aria-pressed',String(travel.auto));$('cityAutoButton').textContent=travel.auto?'Stop auto-cycle (R)':'Auto-cycle (R)';
  if(target){const dx=target.position[0]-x,dn=target.position[1]-n;const d=Math.hypot(dx,dn);const angle=(Math.atan2(dx,dn)*180/Math.PI+360)%360;$('cityDirection').textContent=d<25?'Near '+target.name:Math.round(d)+' m · bearing '+Math.round(angle)+'° (straight-line, not route)';}
  if($('cityMap').style.display==='none')return;
  if(Math.hypot(x-lastMap.x,n-lastMap.n)<3&&Math.abs(yaw-lastMap.yaw)<.06&&lastMap.target===travel.target&&lastMap.chunks===stats.chunks)return;
  lastMap={x,n,yaw,target:travel.target,chunks:stats.chunks};
  const c=$('cityMap'),ctx=c.getContext('2d'),scale=.36,px=e=>150+(e-x)*scale,py=v=>150-(v-n)*scale;ctx.fillStyle='#26373d';ctx.fillRect(0,0,300,300);
  for(const f of [...zone,...city.features()]){if(!['road','building','water','tram'].includes(f.kind)||f.coords.length<2)continue;const p=f.coords;if(!p.some(q=>Math.abs(q[0]-x)<450&&Math.abs(q[1]-n)<450))continue;ctx.strokeStyle=f.kind==='road'?'#93a5a4':f.kind==='water'?'#6da4b6':f.kind==='tram'?'#cfaf75':'#46595d';ctx.lineWidth=f.kind==='road'?2:1;ctx.beginPath();p.forEach((q,i)=>i?ctx.lineTo(px(q[0]),py(q[1])):ctx.moveTo(px(q[0]),py(q[1])));if(f.kind==='building'&&p.length>3){ctx.fillStyle='#42565b';ctx.fill();}ctx.stroke();}
  if(target){const dx=target.position[0]-x,dn=target.position[1]-n,a=Math.max(1,Math.max(Math.abs(dx),Math.abs(dn))*scale/138);ctx.strokeStyle='#f6d582';ctx.setLineDash([5,4]);ctx.beginPath();ctx.moveTo(150,150);ctx.lineTo(150+dx*scale/a,150-dn*scale/a);ctx.stroke();ctx.setLineDash([]);}
  ctx.save();ctx.translate(150,150);ctx.rotate(-yaw);ctx.fillStyle='#f6d582';ctx.beginPath();ctx.moveTo(0,-11);ctx.lineTo(-7,8);ctx.lineTo(7,8);ctx.closePath();ctx.fill();ctx.restore();ctx.fillStyle='white';ctx.font='12px system-ui';ctx.fillText('N ↑',264,19);
 }
 update();return {update,toggleMode};
}
