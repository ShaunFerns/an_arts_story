import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const browser=await chromium.launch({headless:true,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox']});
const capture=async (mobile,hero)=>{
 const page=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1280,height:800},deviceScaleFactor:1,isMobile:mobile,hasTouch:mobile});
 const errors=[];let rejectBrowserError;const browserError=new Promise((_,reject)=>{rejectBrowserError=reject});browserError.catch(()=>{});page.on('pageerror',e=>{errors.push(e.message);console.error('Page error',e.stack||e.message);rejectBrowserError(e);});
 page.on('console',m=>{if(m.type()==='error')console.error('Browser error:',m.text());});
 await page.goto('http://127.0.0.1:8765/geo/?city=1&start=east-quad&test=1'+(hero?'':'&hero=off'),{waitUntil:'domcontentloaded'});
 await Promise.race([browserError,page.waitForFunction(()=>window.__artsGeo?.ready&&window.__artsGeo.city?.chunks>0&&window.__artsGeo.city.pending===0,{},{timeout:90000})]);
 await page.waitForFunction(()=>window.__artsGeo.city.cyclistAsset==='rigged-v2',{},{timeout:45000});
 assert.equal(await page.evaluate(()=>window.__artsGeo.spawnLocation),'East Quad review');
 const stats=await page.evaluate(()=>window.__artsGeo.city.eastQuadDistrict);
 if(hero){
  assert(stats?.sections.some(s=>s.name==='East Quad architecture'));
  assert(stats?.sections.some(s=>s.name==='East Quad forecourt'));
  assert(stats?.sections.some(s=>s.name==='Clocktower'));
  assert(stats?.sections.some(s=>s.name==='Printmaking Workshop'));
  assert(stats.sourceMeshes>stats.batches,'Expected fewer render batches than individual legacy meshes');
  assert(stats.visible.includes('East Quad architecture'));
  console.log('East Quad landmark geometry',JSON.stringify(stats));
 }else assert.equal(stats,null);
 await page.evaluate(()=>window.__artsGeo.setPerspective(true));
 const views=hero&&!process.env.EQ_SMOKE?{north:[118,-64,108,-110,10],approach:[176,-87,110,-113,10],west:[35,-78,91,-118,10],south:[105,-190,108,-125,10]}:{north:[118,-64,108,-110,10]};
 for(const [name,v] of Object.entries(views)){
  if(mobile&&!['north','approach'].includes(name))continue;
  const ok=await page.evaluate(v=>window.__artsGeo.reviewPose(...v),v);
  if(!ok){console.log('Review viewpoint obstructed',name);continue;}
  await page.waitForTimeout(1500);
  await page.waitForFunction(()=>window.__artsGeo.city.pending===0,{},{timeout:60000});
  await page.waitForTimeout(1000);
  await page.screenshot({path:'/tmp/city-preview-eq-'+(hero?'detail':'generic')+'-'+(mobile?'mobile':'desktop')+'-'+name+'.png',timeout:90000});
  console.log('EQ view',JSON.stringify({name,mobile,hero,performance:await page.evaluate(()=>window.__artsGeo.performance)}));
 }
 assert.deepEqual(errors,[]);
 await page.close();
};
try{if(!process.env.EQ_SMOKE)await capture(false,false);await capture(false,true);await capture(true,true);}finally{await browser.close();}
