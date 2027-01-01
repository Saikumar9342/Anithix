
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const origin=new URL(process.env.STUDIO_PREVIEW_ORIGIN||'http://127.0.0.1:4295');
assert(['127.0.0.1','localhost'].includes(origin.hostname));
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined});
try{for(const width of [1536,390]){
 const context=await browser.newContext({viewport:{width,height:960},reducedMotion:'reduce'});
 try{await context.route('**/*',r=>new URL(r.request().url()).origin===origin.origin?r.continue():r.abort());
 const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(origin+'/admin/ui?tab=components&product=atom',{waitUntil:'domcontentloaded',timeout:120000});await page.locator('.native-collection').waitFor({timeout:60000});
 const familyButtons=page.locator('.pnl-library nav button');let variants=0;
 for(let i=0;i<await familyButtons.count();i++){
  const family=familyButtons.nth(i);await family.click();
  assert.equal(await family.getAttribute('aria-pressed'),'true');
  const choices=page.locator('.pnl-variants button');
  for(let j=1;j<await choices.count();j++){
   const choice=choices.nth(j);await choice.click();assert.equal(await choice.getAttribute('aria-pressed'),'true');assert(await page.locator('.native-collection').isVisible());variants++;
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  }
 }
 assert.equal(variants,27);assert.deepEqual(errors,[]);
 console.log('PASS',width,'all '+variants+' native variants validated and rendered');
 }finally{await context.close()}
}}finally{await browser.close()}
