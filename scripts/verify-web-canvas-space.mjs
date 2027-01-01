
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const origin=new URL(process.env.STUDIO_PREVIEW_ORIGIN||'http://127.0.0.1:4294');
assert(['127.0.0.1','localhost'].includes(origin.hostname));
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined});
try{
 for(const width of (process.env.STUDIO_QA_WIDTHS?.split(',').map(Number)||[1920,1536,1280,1024,768,390]))for(const theme of ['dark','light']){
  const context=await browser.newContext({viewport:{width,height:900},reducedMotion:'reduce'});
  try{
   await context.addInitScript(t=>localStorage.setItem('anithix-studio:atelier-appearance',t),theme);
   await context.route('**/*',r=>{const u=new URL(r.request().url());if(u.origin===origin.origin)return r.continue();if(u.origin==='https://orbis.anithix.com'&&r.request().isNavigationRequest())return r.fulfill({status:200,contentType:'text/html',body:'<!doctype html><html><body style="margin:0;background:#1d2026;color:white"><h1>Isolated viewport fixture</h1><p>Actual embedded viewport width and height measured without contacting Orbis.</p></body></html>'});return r.abort()});
   const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.goto(new URL('/admin/ui?tab=canvas&product=orbis',origin).href,{waitUntil:'domcontentloaded',timeout:120000});
   const workbench=page.locator('.reference-workbench[data-single-selector=true]');await workbench.waitFor({timeout:60000});
   const canvas=workbench.locator('.ui-canvas'),inspector=workbench.locator('#studio-design-inspector');
   assert.equal(await page.locator('#studio-design-products').count(),0);
   assert.equal(await page.getByRole('combobox',{name:'Workspace product'}).count(),1);
   assert.equal(await page.getByRole('combobox',{name:'Select product',exact:true}).count(),0);
   assert.equal(await page.getByRole('button',{name:'Hide Products panel'}).count(),0);
   assert.equal(await page.getByRole('button',{name:'Show Products panel'}).count(),0);
   assert.equal(await page.getByRole('button',{name:'Identity and branding'}).count(),0);
   const frame=canvas.locator('.real-device iframe');await frame.waitFor({timeout:60000});
   const before=await canvas.boundingBox(),frameBefore=await frame.boundingBox();
   const frameSrc=await frame.getAttribute('src');
   assert(before.width>0&&frameBefore.width>0);
   const metrics=await workbench.evaluate(el=>({viewport:innerWidth,document:document.documentElement.scrollWidth,work:el.clientWidth,scroll:el.scrollWidth}));
   assert(metrics.document<=metrics.viewport+1&&metrics.scroll<=metrics.work+1,JSON.stringify(metrics));
   if(width>=901){
     assert(await inspector.isVisible());
     assert((await page.getByRole('button',{name:'Expand canvas',exact:true}).count())===1);
     await page.getByRole('button',{name:'Expand canvas',exact:true}).click();
     assert(!(await inspector.isVisible()));
     const focused=await canvas.boundingBox();assert(focused.width>before.width+100,JSON.stringify({before,focused}));
     assert.equal(await frame.getAttribute('src'),frameSrc,'Focus remounted real frame');
     await page.getByRole('button',{name:'Show inspector',exact:true}).click();assert(await inspector.isVisible());
     assert.equal(await frame.getAttribute('src'),frameSrc);
     assert(Math.abs((await canvas.boundingBox()).width-before.width)<4);
     console.log('PASS',width,theme,'preview',Math.round(before.width)+'px','focus',Math.round(focused.width)+'px','frame',Math.round(frameBefore.width)+'x'+Math.round(frameBefore.height));
     if(width>=1200){
       await page.getByRole('button',{name:'Show Navigation panel'}).click();
       const expanded=await canvas.boundingBox();assert(expanded.width>width*.43,JSON.stringify(expanded));
       assert(await inspector.isVisible());
       assert.equal(await frame.getAttribute('src'),frameSrc);
       const actualFrame=await frame.boundingBox();assert(actualFrame.width>=expanded.width-6,JSON.stringify({expanded,actualFrame}));
       assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
       console.log('  full navigation',Math.round(expanded.width)+'px frame '+Math.round(actualFrame.height)+'px high');
       await page.getByRole('button',{name:'Hide Navigation panel'}).click();
     }

   }else{
     await page.getByRole('button',{name:'Inspector',exact:true}).click();assert(await inspector.isVisible());
     await page.getByRole('button',{name:'Preview',exact:true}).click();assert(await canvas.isVisible());
     console.log('PASS',width,theme,'one selector, mobile preview and inspector',Math.round(before.width)+'px');
   }
   await page.getByRole('combobox',{name:'Workspace product'}).click();await page.getByRole('option',{name:'Graviton',exact:true}).click();
   await page.locator('.reference-workbench[data-single-selector=true]').waitFor();assert.equal(await page.locator('#studio-design-products').count(),0);
   await page.getByRole('combobox',{name:'Workspace product'}).click();await page.getByRole('option',{name:'Lumen',exact:true}).click();
   assert.equal(await page.locator('#studio-design-products').count(),0);
   await page.getByRole('combobox',{name:'Workspace product'}).click();await page.getByRole('option',{name:'Atom',exact:true}).click();
   await page.locator('.native-workspace-canvas').waitFor();assert.equal(await page.locator('#studio-design-products').count(),0);
   assert.deepEqual(errors,[]);
  }finally{await context.close()}
 }
}finally{await browser.close()}
