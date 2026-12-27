import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const browser=await chromium.launch({headless:true,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox']});
try {
 const page=await browser.newPage({viewport:{width:1280,height:800}});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:8765/geo/?city=1&test=1',{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>window.__artsGeo?.ready&&window.__artsGeo.city,{},{timeout:120000});
 await page.waitForFunction(()=>window.__artsGeo.city.chunks>0,{},{timeout:45000});
 assert.equal(await page.locator('#cityModeButton').innerText(),'Dismount (B)');
 await page.locator('#cityModeButton').click();assert.equal(await page.evaluate(()=>window.__artsGeo.city.transport),'walk');
 await page.locator('#cityModeButton').click();assert.equal(await page.evaluate(()=>window.__artsGeo.city.transport),'cycle');
 await page.locator('#cityAutoButton').click();assert.equal(await page.evaluate(()=>window.__artsGeo.city.auto),true);
 await page.keyboard.press('Escape');assert.equal(await page.evaluate(()=>window.__artsGeo.city.auto),false);
 await page.locator('#cityMapToggle').click();assert(await page.locator('#cityMap').isHidden());await page.locator('#cityMapToggle').click();assert(await page.locator('#cityMap').isVisible());
 await page.locator('#cityView').click();assert.equal(await page.evaluate(()=>window.__artsGeo.perspective),'first-person');await page.locator('#cityView').click();assert.equal(await page.evaluate(()=>window.__artsGeo.perspective),'third-person');
 const data=await page.evaluate(()=>window.__artsGeo.city);console.log('City diagnostics',JSON.stringify(data));
 assert(data.destinations.some(d=>d.name==='Linenhall'));assert(data.destinations.some(d=>d.name==='Bolton Street'));
 if(data.source==='Expanded OSM snapshot')assert(data.destinations.some(d=>d.name==='Aungier Street'&&d.available));
 await page.screenshot({path:'/tmp/city-preview-rathdown.png',timeout:90000}).catch(e=>console.warn(e.message));
 for(const name of data.source==='Expanded OSM snapshot'?['Linenhall','Bolton Street','Aungier Street']:['Linenhall','Bolton Street']){
  const i=data.destinations.findIndex(d=>d.name===name);
  const review=await page.evaluate(i=>window.__artsGeo.cityReviewCampus(i,true),i);
  assert(review&&review.distance<180,'No clear mapped approach near '+name);
  console.log('City campus review',JSON.stringify(review),JSON.stringify(await page.evaluate(()=>window.__artsGeo.performance)));
  assert.equal(await page.evaluate(()=>window.__artsGeo.city.failed),0,'Map chunk rendering failed');
  await page.screenshot({path:'/tmp/city-preview-'+name.toLowerCase().replaceAll(' ','-')+'.png',timeout:90000}).catch(e=>console.warn(e.message));
  if(review.clear>=7&&name==='Bolton Street'){
   const before=await page.evaluate(()=>window.__artsGeo.city.pose);
   await page.keyboard.down('KeyW');await page.waitForFunction(()=>window.__artsGeo.city.speed>.45,{},{timeout:20000});await page.keyboard.up('KeyW');
   const after=await page.evaluate(()=>window.__artsGeo.city.pose);assert(Math.hypot(after[0]-before[0],after[1]-before[1])>.015,'Cyclist did not move');
   await page.keyboard.down('KeyS');await page.waitForFunction(()=>window.__artsGeo.city.speed===0,{},{timeout:20000});await page.keyboard.up('KeyS');
   console.log('Cycling acceleration and braking confirmed on clear mapped approach');
  }
 }
 assert.deepEqual(errors,[]);
 await page.close();
 const original=await browser.newPage();await original.goto('http://127.0.0.1:8765/geo/?start=rathdown',{waitUntil:'domcontentloaded'});
 await original.waitForFunction(()=>window.__artsGeo?.ready,{},{timeout:120000});assert.equal(await original.evaluate(()=>window.__artsGeo.city),null);
 console.log('Original world startup retained.');
}finally{await browser.close();}
