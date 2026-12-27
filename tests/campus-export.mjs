import {chromium} from 'playwright';
import fs from 'node:fs/promises';
const browser=await chromium.launch({headless:true,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox']});
try {
 const page=await browser.newPage({viewport:{width:900,height:600},acceptDownloads:true});
 page.on('console',m=>{if(['warning','error'].includes(m.type()))console.log(m.type()+': '+m.text());});const errors=[];page.on('pageerror',e=>{errors.push(e.message);console.error(e.stack);});
 await page.goto('http://127.0.0.1:8765/geo/?city=1&start=east-quad&test=1&export=1&assets=1',{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>window.__artsGeo?.ready&&window.__artsGeo.city?.chunks>0&&window.__artsGeo.city.pending===0,{},{timeout:120000});
 const dl=page.waitForEvent('download',{timeout:360000});dl.catch(()=>{});
 const stats=await page.evaluate(()=>window.__artsGeo.exportCampus());
 const download=await dl;await fs.mkdir('campus-export',{recursive:true});await download.saveAs('campus-export/Grangegorman-Architectural-Geometry.glb');
 await fs.writeFile('campus-export/export-report.json',JSON.stringify(stats,null,2));console.log('CAMPUS EXPORT',JSON.stringify(stats));
 if(errors.length)throw Error(errors.join('\n'));
} catch(e){console.error('EXPORT FAILED',e.stack||e);throw e;} finally{await browser.close();}
