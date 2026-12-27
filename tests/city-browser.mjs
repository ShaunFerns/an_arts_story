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
 assert.equal(data.artDirection,'authored-campus');assert(data.visuals.roofs>0,'Expected pitched roofs in loaded city');
 assert(data.destinations.some(d=>d.name==='Linenhall'));assert(data.destinations.some(d=>d.name==='Bolton Street'));
 if(data.source==='Expanded OSM snapshot')assert(data.destinations.some(d=>d.name==='Aungier Street'&&d.available));
 const campus=await page.evaluate(()=>window.__artsGeo.authoredCampus);
 assert(campus?.sourceMeshes>100&&campus?.batches>20&&campus.ownedFeatures>100,'Authored campus missing');
 console.log('Authored campus geometry',JSON.stringify(campus));
 await page.screenshot({path:'/tmp/city-preview-rathdown.png',timeout:90000});
 for(const id of ['rathdown','east','central','way/516821744','way/516821745']){
  const view=await page.evaluate(id=>window.__artsGeo.campusReviewView(id),id);
  assert(view,'No reference viewpoint: '+id);
  await page.waitForTimeout(500);
  console.log('Authored campus viewpoint',JSON.stringify(view),JSON.stringify(await page.evaluate(()=>window.__artsGeo.performance)));
  await page.screenshot({path:'/tmp/city-preview-authored-'+id.replace('/','-')+'.png',timeout:90000});
 }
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
 await original.close();
 const mobile=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true});
 const mobileErrors=[];mobile.on('pageerror',e=>mobileErrors.push(e.message));
 await mobile.goto('http://127.0.0.1:8765/geo/?city=1&test=1',{waitUntil:'domcontentloaded'});
 await mobile.waitForFunction(()=>window.__artsGeo?.ready&&window.__artsGeo.city?.mobile&&window.__artsGeo.city.chunks>0&&window.__artsGeo.city.pending===0,{},{timeout:120000});
 assert.equal(await mobile.evaluate(()=>window.__artsGeo.perspective),'first-person');
 assert.equal(await mobile.evaluate(()=>window.__artsGeo.city.profile),'mobile');
 assert.equal(await mobile.evaluate(()=>window.__artsGeo.city.artDirection),'authored-campus');
 assert(await mobile.locator('#cityMap').isHidden());
 assert(await mobile.locator('[data-key="KeyW"]').isVisible());
 const noMenu=await mobile.locator('[data-key="KeyW"]').evaluate(b=>!b.dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true})));
 assert(noMenu,'Long press menu must be suppressed');
 assert.equal(await mobile.locator('[data-key="KeyW"]').evaluate(b=>getComputedStyle(b).userSelect),'none');
 await mobile.screenshot({path:'/tmp/city-preview-authored-mobile-start.png',timeout:90000});
 const session=await mobile.context().newCDPSession(mobile);
 const touch=async(type,points)=>session.send('Input.dispatchTouchEvent',{type,touchPoints:points});
 const centre=async(key,id)=>{const b=await mobile.locator('[data-key="'+key+'"]').boundingBox();return {x:b.x+b.width/2,y:b.y+b.height/2,id};};
 const pedal=await centre('KeyW',1),left=await centre('KeyA',2);
 await touch('touchStart',[pedal]);await touch('touchStart',[pedal,left]);await mobile.waitForFunction(()=>window.__artsGeo.city.input.forward===1&&window.__artsGeo.city.input.right===-1,{},{timeout:10000});
 await mobile.waitForTimeout(1000);
 assert.equal(await mobile.evaluate(()=>getSelection().toString()),'');
 await touch('touchEnd',[]);await mobile.waitForFunction(()=>window.__artsGeo.city.input.forward===0&&window.__artsGeo.city.input.right===0,{},{timeout:10000});
 await mobile.locator('#cityMapToggle').click();assert(await mobile.locator('#cityMap').isVisible());await mobile.locator('#cityMapToggle').click();assert(await mobile.locator('#cityMap').isHidden());
 const perf=await mobile.evaluate(()=>window.__artsGeo.performance);
 assert(perf.pixelRatio<=.83);console.log('Mobile profile diagnostics',JSON.stringify(perf),JSON.stringify(await mobile.evaluate(()=>window.__artsGeo.city)));
 await mobile.screenshot({path:'/tmp/city-preview-mobile-portrait.png',timeout:90000});
 const destinations=await mobile.evaluate(()=>window.__artsGeo.city.destinations);
 const i=destinations.findIndex(d=>d.name==='Bolton Street');
 const review=await mobile.evaluate(i=>window.__artsGeo.cityReviewCampus(i,true),i);
 assert(review&&review.clear>=7,'No clear mobile cycling approach');
 await touch('touchStart',[pedal]);await mobile.waitForFunction(()=>window.__artsGeo.city.speed>.45,{},{timeout:20000});await touch('touchEnd',[]);
 const brake=await centre('KeyS',3);await touch('touchStart',[brake]);await mobile.waitForFunction(()=>window.__artsGeo.city.speed===0,{},{timeout:20000});await touch('touchEnd',[]);
 console.log('Mobile long-press suppression, simultaneous steering/pedal, movement and brake passed.');
 await mobile.setViewportSize({width:844,height:390});await mobile.waitForTimeout(300);
 await mobile.screenshot({path:'/tmp/city-preview-mobile-landscape.png',timeout:90000});
 assert.deepEqual(mobileErrors,[]);
 await mobile.close();
}finally{await browser.close();}
