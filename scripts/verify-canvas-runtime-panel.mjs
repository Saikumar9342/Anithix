import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {LAYER_PAGES} from '../src/lib/preview-contract/page-layers.mjs';
import {NATIVE_CONTROL_DEFAULTS} from '../src/lib/design-contract/native-controls.mjs';
import {manifest} from '../src/lib/lowcode/contract.mjs';
const origin=new URL(process.env.STUDIO_PREVIEW_ORIGIN||'http://127.0.0.1:4286');
assert(['127.0.0.1','localhost'].includes(origin.hostname),'Only isolated local Studio tests');
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined});
try{
 for(const width of [1920,1280,768,390]){
  const context=await browser.newContext({viewport:{width,height:960},reducedMotion:'reduce'});
  try{
   await context.route('**/*',route=>new URL(route.request().url()).origin===origin.origin?route.continue():route.abort());
   const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
   for(const product of ['atom','orbis','univault','graviton']){
    await page.goto(new URL('/admin/ui?tab=canvas&product='+product,origin).href,{waitUntil:'load'});
    const panel=page.locator('[data-runtime-product="'+product+'"]');
    const toggle=page.getByRole('button',{name:'Screens & APIs',exact:true});await toggle.waitFor({timeout:90000});await toggle.focus();await toggle.press('Space');await panel.waitFor();assert.equal(await toggle.getAttribute('aria-pressed'),'true');
    assert.equal(await panel.locator('.canvas-runtime-content').isVisible(),true);
    if(product==='atom'){
     assert.equal(await panel.getByText(String(Object.keys(NATIVE_CONTROL_DEFAULTS.orders).length),{exact:true}).count(),1);
     await panel.getByText('No approved query manifest').waitFor();
     assert.equal(await panel.getByRole('button',{name:'Open Compose'}).count(),0);
    }else if(product==='orbis'){
     assert.equal(await panel.getByText(String(Object.keys(LAYER_PAGES).length),{exact:true}).count(),1);
     assert.equal(await panel.locator('.canvas-runtime-query-list>div').count(),Object.keys(manifest.queries).length);
     for(const id of Object.keys(manifest.queries))assert(await panel.getByText(id.replace(/-/g,' '),{exact:true}).isVisible());
     await panel.getByText('Concept only',{exact:true}).waitFor();
     assert(await panel.getByRole('button',{name:'Open Compose'}).isEnabled());
    }else{
     await panel.getByText('No verified screen mapping registry').waitFor();await panel.getByText('No approved query manifest').waitFor();
     assert.equal(await panel.locator('.canvas-runtime-stat').count(),0);
     assert.equal(await panel.getByRole('button',{name:'Open Compose'}).count(),product==='graviton'?1:0);
    }
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Horizontal overflow: '+product+' '+width);
    if(process.env.RUNTIME_PANEL_SCREENSHOTS==='1'&&[1920,390].includes(width)&&['atom','orbis'].includes(product))await panel.screenshot({path:'runtime-panel-'+product+'-'+width+'.png'});
    await page.getByRole('button',{name:'Close screens and APIs'}).click();assert.equal(await toggle.getAttribute('aria-pressed'),'false');
    assert.equal(await panel.locator('.canvas-runtime-content').isVisible(),false);
    console.log('PASS',product,width,'runtime capability registry, keyboard disclosure and no overflow');
   }
   if(width===1280){
    await page.goto(origin+'/admin/ui?tab=canvas&product=atom',{waitUntil:'load'});
    const inspector=page.getByRole('complementary',{name:'Atom screen controls'});await page.getByRole('button',{name:'Design',exact:true}).click();await inspector.waitFor();
    await page.getByRole('button',{name:'Close screen controls',exact:true}).click();
    assert.equal(await inspector.isVisible(),false);
    const native=page.locator('[data-runtime-product=atom]');await page.getByRole('button',{name:'Screens & APIs',exact:true}).click();
    await native.getByRole('button',{name:'Open screen controls'}).click();await inspector.waitFor();
    await page.goto(origin+'/admin/ui?tab=canvas&product=orbis',{waitUntil:'load'});
    const orbis=page.locator('[data-runtime-product=orbis]');await page.getByRole('button',{name:'Screens & APIs',exact:true}).click();await orbis.waitFor();await orbis.getByRole('button',{name:'Open Compose'}).click();
    await page.getByRole('region',{name:'Visual screen builder'}).waitFor({timeout:60000});
    assert.equal(await orbis.locator('.canvas-runtime-content').isVisible(),false);
    console.log('PASS Runtime panel routes to actual native inspector and Compose mode without writing product data');
   }
   assert.deepEqual(errors,[]);
  }finally{await context.close()}
 }
}finally{await browser.close()}
