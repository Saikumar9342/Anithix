import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const origin=new URL(process.env.STUDIO_PREVIEW_ORIGIN||'http://127.0.0.1:4308');assert.equal(origin.hostname,'127.0.0.1');
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined});
try{for(const width of [1920,1280,768,390]){
 const context=await browser.newContext({viewport:{width,height:900},reducedMotion:'reduce'});try{
 await context.route('**/*',r=>new URL(r.request().url()).origin===origin.origin?r.continue():r.abort());
 const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 for(const product of ['atom','orbis','univault','graviton']){
  await page.goto(new URL('/admin/ui?tab=canvas&product='+product,origin).href,{waitUntil:'load'});
  const api=page.getByRole('button',{name:'Screens & APIs',exact:true});await api.waitFor({timeout:90000});
  const native=['atom','univault'].includes(product),stage=page.locator(native?'.native-runtime-stage':'.reference-workbench[data-single-selector=true] .ui-canvas');await stage.waitFor();
  const getWidth=async()=>Math.round((await stage.boundingBox()).width);const before=await getWidth();
  await api.click();const apiDraw=page.getByRole('complementary',{name:'Canvas screens and APIs'});await apiDraw.waitFor();assert.equal(await getWidth(),before,'API inspector reduced preview width');
  await page.getByRole('button',{name:'Close screens and APIs',exact:true}).click();assert.equal(await apiDraw.isVisible(),false);
  if(product==='atom'||product==='orbis'){
    const design=page.getByRole('button',{name:'Design',exact:true});await design.click();const panel=page.locator(native?'#native-screen-controls':'#studio-design-inspector');await panel.waitFor();assert.equal(await getWidth(),before,'Design inspector reduced preview width');
    if(native){await page.getByRole('button',{name:'Arrange',exact:true}).click();await panel.getByRole('button',{name:'Layout',exact:true}).waitFor();assert.equal(await panel.getByRole('button',{name:'Layout',exact:true}).getAttribute('aria-pressed'),'true');}
    await page.getByRole('button',{name:native?'Close screen controls':'Close Design inspector',exact:true}).click();assert.equal(await panel.isVisible(),false);
    const theme=page.getByRole('button',{name:'Theme & tokens',exact:true});await theme.click();const foundation=page.getByRole('region',{name:'Canvas theme and tokens'});await foundation.waitFor();assert.equal(await getWidth(),before,'Theme inspector reduced preview width');
    await page.getByRole('button',{name:'Close theme and tokens',exact:true}).click();assert.equal(await foundation.isVisible(),false);
    if(product==='orbis'){
      await page.getByRole('button',{name:'Arrange',exact:true}).click();const arrange=page.locator('.rl-preview');await arrange.waitFor();
      const arrangeWidth=Math.round((await arrange.boundingBox()).width);const layers=page.locator('#studio-arrange-layers');
      if(await layers.isVisible())await page.getByRole('button',{name:'Hide Layers panel',exact:true}).click();else await page.getByRole('button',{name:'Show Layers panel',exact:true}).click();
      assert.equal(Math.round((await arrange.boundingBox()).width),arrangeWidth,'Arrange layers reduced preview width');
      await page.getByRole('button',{name:'Theme & tokens',exact:true}).click();await foundation.waitFor();assert.equal(Math.round((await arrange.boundingBox()).width),arrangeWidth,'Theme replaced Arrange preview');
      await page.getByRole('button',{name:'Close theme and tokens',exact:true}).click();
      await page.getByRole('button',{name:'Design',exact:true}).click();await page.getByRole('button',{name:'Close Design inspector',exact:true}).click();await stage.waitFor();
    }
  }
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Horizontal overflow '+product+' '+width);
  if([1920,390].includes(width)&&['atom','orbis'].includes(product)&&process.env.CANVAS_SCREENSHOTS==='1')await page.screenshot({path:'canvas-preview-'+product+'-'+width+'.png'});
  console.log('PASS',product,width,'full preview width',before,'overlay tools keep preview mounted');
 }
 assert.deepEqual(errors,[]);
 }finally{await context.close()}
}}finally{await browser.close()}
