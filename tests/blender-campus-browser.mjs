import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const browser=await chromium.launch({headless:true,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox']});
const base='http://127.0.0.1:8765/geo/?city=1&start=east-quad&test=1&blender=1';
try {
 for(const device of ['desktop','mobile']){
  const page=await browser.newPage({viewport:device==='desktop'?{width:1280,height:800}:{width:430,height:850},isMobile:device==='mobile',hasTouch:device==='mobile'});
  const errors=[];const failures=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='warning'&&/Retaining|unavailable|mismatch/.test(m.text()))console.log(device,m.text());});
  page.on('requestfailed',r=>{if(r.url().includes('blender-campus'))failures.push(r.url()+' '+r.failure()?.errorText);});
  await page.goto(base+'&device='+device,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.__artsGeo?.ready,{},{timeout:180000});
  const stats=await page.evaluate(()=>window.__artsGeo.blenderCampus);
  console.log(device,'startup',JSON.stringify(stats));assert.equal(stats?.assets.length,18,JSON.stringify(stats));assert.deepEqual(stats.failed,[]);
  assert.equal(stats.environment.length,4);assert.equal(stats.release,'4.0');assert(stats.environment.includes('campus-terrain'));
  await page.waitForFunction(()=>window.__artsGeo.blenderCampus.assets.some(x=>x.name==='East Quad'&&x.visible)&&window.__artsGeo.blenderCampus.surfaceTiles.length>=2,{},{timeout:100000});
  await page.waitForFunction(()=>window.__artsGeo.activity?.walkers>=3&&window.__artsGeo.activity?.cyclists>=1&&window.__artsGeo.activity?.movedMetres>0&&window.__artsGeo.activity?.variantColours>=3,{},{timeout:120000});
  const population=await page.evaluate(()=>window.__artsGeo.activity);console.log(device,'activity',JSON.stringify(population));assert(population.parkedCycles>=15);assert.equal(population.failures,0);
  await page.waitForFunction(()=>window.__artsGeo.campusRoute?.route?.points>=2,{},{timeout:20000});
  await page.screenshot({path:'/tmp/blender-campus-'+device+'.png',timeout:120000});
  console.log(device,JSON.stringify(await page.evaluate(()=>({campus:window.__artsGeo.blenderCampus,performance:window.__artsGeo.performance}))));
  if(device==='mobile'){
   // Synthetic sustained pointer press exercises the same pointer handlers as a
   // phone rather than relying on a one-off click.
   const pedal=page.locator('[data-key="KeyW"]');
   await pedal.dispatchEvent('pointerdown',{pointerId:17,pointerType:'touch',isPrimary:true,bubbles:true});
   await page.waitForFunction(()=>window.__artsGeo.city.speed>.15,{},{timeout:30000});
   await pedal.dispatchEvent('pointerup',{pointerId:17,pointerType:'touch',isPrimary:true,bubbles:true});
   await page.locator('#cityModeButton').click();
   await page.waitForFunction(()=>window.__artsGeo.city.transport==='walk'&&window.__artsGeo.city.walkerAsset==='rigged-walker-v1',{},{timeout:30000});
   await page.locator('#cityModeButton').click();
   await page.waitForFunction(()=>window.__artsGeo.city.transport==='cycle',{},{timeout:30000});
  }
  if(device==='desktop'){
   for(const [name,x,n,tx,tn] of [['central-quad',-154,128,-150,153],['academic-hub',-247,95,-240,140],['rathdown',23,10,0,0]]){
    const pose=await page.evaluate(async p=>window.__artsGeo.reviewArchitecturalPose(...p),[x,n,tx,tn]);console.log(name,pose);assert.ok(pose&&!pose.blocked,JSON.stringify(pose));
    await page.waitForFunction(()=>window.__artsGeo.blenderCampus.surfaceTiles.length>=2,{},{timeout:90000});await page.waitForTimeout(1500);
    await page.screenshot({path:'/tmp/blender-campus-'+name+'.png',timeout:120000});
   }
  }
  assert.deepEqual(errors,[]);assert.deepEqual(failures,[]);await page.close();
 }
 // Simulate absent architecture and terrain. Legacy rendering and collision
 // must remain usable with the failed resources never hiding fallback objects.
 const page=await browser.newPage();
 await page.route('**/central-quad-lod1.glb.gz*',route=>route.abort());
 await page.route('**/campus-terrain.glb.gz*',route=>route.abort());
 await page.goto(base,{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>window.__artsGeo?.ready,{},{timeout:180000});
 const stats=await page.evaluate(()=>window.__artsGeo.blenderCampus);
 assert.equal(stats.assets.length,17);assert(stats.failed.includes('Central Quad'));assert(stats.failed.includes('campus-terrain'));assert(!stats.environment.includes('campus-terrain'));
 console.log('fallback',JSON.stringify(stats.failed));
} finally{await browser.close();}
