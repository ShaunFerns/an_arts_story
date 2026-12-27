import {chromium} from 'playwright';
const browser=await chromium.launch({headless:true,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
for(const [width,height] of [[1280,800],[390,844]]){
 const page=await browser.newPage({viewport:{width,height},isMobile:width<600,hasTouch:width<600});
 const errors=[];page.on('pageerror',err=>errors.push(String(err)));
 await page.goto('http://127.0.0.1:8765/tools/cyclist/preview.html');
 await page.waitForFunction(()=>window.rigLoaded&&window.renderStats?.triangles>0);
 const start=await page.evaluate(()=>window.rigState.phase);await page.waitForTimeout(500);
 const end=await page.evaluate(()=>window.rigState.phase);
 await page.locator('#steer').fill('0.8');await page.waitForTimeout(600);
 const state=await page.evaluate(()=>window.rigState);const stat=await page.evaluate(()=>window.renderStats);
 if(start===end||state.steerAngle<.1||errors.length)throw Error(JSON.stringify({start,end,state,errors}));
 await page.screenshot({path:'test-output/cyclist-'+width+'.png'});console.log({width,height,stat,errors});
 await page.close();
}
await browser.close();
