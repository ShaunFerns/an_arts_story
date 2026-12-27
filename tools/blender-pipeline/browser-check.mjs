import fs from 'node:fs/promises';
import {chromium} from 'playwright';
const browser=await chromium.launch({headless:true,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const results=[];
try{
 for(const [name,width,height] of [['Desktop',1280,800],['Mobile',390,844]]){
   const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1,hasTouch:name==='Mobile',isMobile:name==='Mobile'});
   const errors=[];page.on('pageerror',e=>errors.push(String(e)));
   await page.goto('http://127.0.0.1:8765/viewer.html',{waitUntil:'networkidle'});
   await page.waitForFunction(()=>window.testResult!==undefined);
   const report=await page.evaluate(()=>window.testResult);
   await page.screenshot({path:'output/Campus-ThreeJS-'+name+'.png'});
   const result={...report,viewport:name,width,height,pageErrors:errors};
   results.push(result); console.log(result);
   if(!report.loaded||!report.triangles||errors.length)throw Error('Three.js browser test failed');
   await page.close();
 }
}finally{await browser.close();await fs.writeFile('output/browser-test.json',JSON.stringify(results,null,2));}
