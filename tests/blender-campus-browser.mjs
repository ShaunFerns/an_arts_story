import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const browser=await chromium.launch({headless:true,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox']});
try {
 for(const device of ['desktop','mobile']){
  const page=await browser.newPage({viewport:device==='desktop'?{width:1280,height:800}:{width:430,height:850},isMobile:device==='mobile',hasTouch:device==='mobile'});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto('http://127.0.0.1:8765/geo/?city=1&start=east-quad&test=1&blender=1&device='+device,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.__artsGeo?.ready,{},{timeout:120000});
  const stats=await page.evaluate(()=>window.__artsGeo.blenderCampus);
  assert.equal(stats?.assets.length,3,JSON.stringify(stats));assert.equal(stats.failed.length,0);
  await page.waitForFunction(()=>window.__artsGeo.blenderCampus.assets.some(x=>x.name==='East Quad'&&x.visible),{},{timeout:20000});
  await page.screenshot({path:'/tmp/blender-campus-'+device+'.png',timeout:90000});
  console.log(device,JSON.stringify(await page.evaluate(()=>({campus:window.__artsGeo.blenderCampus,performance:window.__artsGeo.performance}))));
  assert.deepEqual(errors,[]);await page.close();
 }
 // Simulate a missing building. The regular OSM/hero renderer must still start.
 const page=await browser.newPage();
 await page.route('**/central-quad-lod1.glb.gz',route=>route.abort());
 await page.goto('http://127.0.0.1:8765/geo/?city=1&start=east-quad&test=1&blender=1',{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>window.__artsGeo?.ready,{},{timeout:120000});
 const stats=await page.evaluate(()=>window.__artsGeo.blenderCampus);
 assert.equal(stats.assets.length,2);assert(stats.failed.includes('Central Quad'));
} finally{await browser.close();}
