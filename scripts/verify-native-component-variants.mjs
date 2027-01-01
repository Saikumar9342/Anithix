
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const origin=new URL(process.env.STUDIO_PREVIEW_ORIGIN||'http://127.0.0.1:4295');
assert(['127.0.0.1','localhost'].includes(origin.hostname));
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined});
try{for(const [width,height] of [[1536,960],[1536,680],[1280,720],[390,844]]){
 const context=await browser.newContext({viewport:{width,height},reducedMotion:'reduce'});
 try{await context.route('**/*',r=>new URL(r.request().url()).origin===origin.origin?r.continue():r.abort());
 const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(origin+'/admin/ui?tab=components&product=atom',{waitUntil:'domcontentloaded',timeout:120000});await page.locator('.native-collection').waitFor({timeout:60000});
 const measured=await page.locator('.native-collection').evaluate(el=>({logical:el.offsetWidth,visible:el.getBoundingClientRect().width,title:el.querySelector('.collection-title')?.getBoundingClientRect().height??0,line:parseFloat(getComputedStyle(el.querySelector('.collection-title')).lineHeight)*parseFloat(getComputedStyle(el).zoom)}));assert.equal(measured.logical,390);assert(measured.title<=measured.line+2,JSON.stringify(measured));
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
 await familyButtons.filter({hasText:'Dock materials'}).click();
 const specimen=page.locator('.native-collection');
 assert(await specimen.getByText('Your portfolio is empty',{exact:true}).isVisible());
 assert.equal(await specimen.locator('.collection-cover').count(),0);
 await familyButtons.filter({hasText:'Project gallery'}).click();
 assert(await specimen.locator('[data-artwork-source="neutral-placeholder"]').count()>0);
 assert.equal(await specimen.locator('img[src*="/studio-artwork/"]').count(),0);
 assert(!/Orbis|Graviton|Lumen|UniVault|Forge|Pulse/.test(await specimen.innerText()));
 assert.equal(variants,27);assert.deepEqual(errors,[]);
 console.log('PASS',width,height,'all '+variants+' native variants validated and rendered');
 }finally{await context.close()}
}}finally{await browser.close()}
