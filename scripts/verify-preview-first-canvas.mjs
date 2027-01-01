import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const origin=new URL(process.env.STUDIO_PREVIEW_ORIGIN||'http://127.0.0.1:4308');assert.equal(origin.hostname,'127.0.0.1');
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined});
const modes=p=>p.getByRole('group',{name:'Canvas editor mode'});
const tabs=p=>p.getByRole('group',{name:'Refine inspector sections'});
const refine=async p=>{await modes(p).getByRole('button',{name:'Refine',exact:true}).click();await tabs(p).waitFor()};
const select=(p,name)=>tabs(p).getByRole('button',{name,exact:true}).click();
const size=async el=>{const b=await el.boundingBox();assert(b);return {width:Math.round(b.width),height:Math.round(b.height)}};
try{for(const width of [1920,1280,768,390]){
 const context=await browser.newContext({viewport:{width,height:900},reducedMotion:'reduce'});try{
 await context.route('**/*',r=>new URL(r.request().url()).origin===origin.origin?r.continue():r.abort());
 const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(10000);
 for(const product of ['atom','orbis','univault','graviton']){
  await page.goto(new URL('/admin/ui?tab=canvas&product='+product,origin).href,{waitUntil:'load'});
  await modes(page).waitFor({timeout:90000});
  const native=['atom','univault'].includes(product),stage=page.locator(native?'.native-runtime-stage':'.reference-workbench[data-single-selector=true] .ui-canvas');await stage.waitFor();
  assert.deepEqual((await modes(page).getByRole('button').allTextContents()).map(x=>x.trim()),['Refine','Compose'], 'only Refine and Compose in top-level modes');
  const before=await size(stage);
  await refine(page);assert.deepEqual(await size(stage),before,'Refine inspector resized preview');if(process.env.CANVAS_SCREENSHOTS==='1'&&[1920,390].includes(width)&&['atom','orbis'].includes(product)){await page.waitForTimeout(300);await page.screenshot({path:'canvas-refine-'+product+'-'+width+'.png'})}
  await select(page,'Screens & APIs');const api=page.getByRole('complementary',{name:'Canvas screens and APIs'});await api.waitFor();assert.deepEqual(await size(stage),before,'API inspector resized preview');await page.getByRole('button',{name:'Close screens and APIs'}).click();assert.equal(await api.isVisible(),false);
  if(product==='atom'||product==='orbis'){
    await refine(page);const panel=page.locator(native?'#native-screen-controls':'#studio-design-inspector');await panel.waitFor();
    if(native){await select(page,'Arrange');await panel.getByRole('button',{name:'Layout',exact:true}).waitFor();assert.equal(await panel.getByRole('button',{name:'Layout',exact:true}).getAttribute('aria-pressed'),'true');assert.deepEqual(await size(stage),before);await page.getByRole('button',{name:'Close screen controls',exact:true}).click()}
    else{
     await select(page,'Arrange');const arrange=page.locator('.rl-preview');await arrange.waitFor();const arrSize=await size(arrange);await page.getByRole('button',{name:'Close Arrange inspector'}).click();assert.deepEqual(await size(arrange),arrSize,'Arrange inspector resized preview');await page.getByRole('button',{name:'Open Refine inspector'}).click();await tabs(page).waitFor();
     await select(page,'Theme & tokens');const foundation=page.getByRole('complementary',{name:'Canvas theme and tokens'});await foundation.waitFor();assert.deepEqual(await size(arrange),arrSize,'Theme replaced Arrange preview');await page.getByRole('button',{name:'Close theme and tokens'}).click();await refine(page);await page.getByRole('button',{name:'Close Design inspector'}).click();await stage.waitFor();
    }
    await refine(page);await select(page,'Theme & tokens');const foundation=page.getByRole('complementary',{name:'Canvas theme and tokens'});await foundation.waitFor();assert.deepEqual(await size(stage),before,'Theme inspector resized preview');await page.getByRole('button',{name:'Close theme and tokens'}).click();
  }
  if(!native){
    await modes(page).getByRole('button',{name:'Compose',exact:true}).click();const builder=page.getByRole('region',{name:'Visual screen builder'});await builder.waitFor();assert.equal(await tabs(page).isVisible(),false,'Refine tools exposed in Compose');const board=builder.locator('.vb-canvas');await board.waitFor();if(process.env.CANVAS_SCREENSHOTS==='1'&&[1920,390].includes(width)&&product==='orbis'){await page.waitForTimeout(300);await page.screenshot({path:'canvas-compose-'+product+'-'+width+'.png'})}
    if(width>=1280){
      const library=builder.locator('#studio-compose-library'),inspector=builder.locator('#studio-compose-inspector');
      if(await library.isVisible())await builder.getByRole('button',{name:'Hide Library panel'}).click();
      if(await inspector.isVisible())await builder.getByRole('button',{name:'Hide Inspector panel'}).click();
      const full=await size(board);
      if(process.env.CANVAS_SCREENSHOTS==='1'&&product==='orbis'&&width===1920){await builder.getByRole('button',{name:'Show Library panel'}).click();await builder.getByRole('button',{name:'Show Inspector panel'}).click();await page.screenshot({path:'canvas-compose-docks-orbis-1920.png'});await builder.getByRole('button',{name:'Hide Library panel'}).click();await builder.getByRole('button',{name:'Hide Inspector panel'}).click()}
      for(const [label,pane,sign] of [['Library',library,1],['Inspector',inspector,-1]]){
        await builder.getByRole('button',{name:'Show '+label+' panel'}).click();assert(await pane.isVisible());
        const narrow=await size(board);assert(narrow.width<full.width,'Open dock should reserve its width');
        const grip=builder.getByRole('separator',{name:'Resize '+label});const b=await grip.boundingBox();assert(b);
        await page.mouse.move(b.x+b.width/2,b.y+b.height/2);await page.mouse.down();await page.mouse.move(b.x+b.width/2+sign*64,b.y+b.height/2,{steps:6});await page.mouse.up();
        const resized=await size(board);assert(resized.width<narrow.width,'Drag must resize panel and canvas');
        await grip.focus();await grip.press(sign===1?'ArrowLeft':'ArrowRight');assert((await size(board)).width>resized.width,'Keyboard must resize panel');
        await builder.getByRole('button',{name:'Hide '+label+' panel'}).click();assert.deepEqual(await size(board),full,'Collapsed dock must restore canvas');
      }
    }
    await refine(page);await page.getByRole('button',{name:'Close Design inspector'}).click();await stage.waitFor();
  }
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Horizontal overflow '+product+' '+width);
  if([1920,390].includes(width)&&['atom','orbis'].includes(product)&&process.env.CANVAS_SCREENSHOTS==='1'){await page.waitForTimeout(300);await page.screenshot({path:'canvas-preview-'+product+'-'+width+'.png'})}
  console.log('PASS',product,width,'two modes; preview',before.width,before.height,'; overlays preserve dimensions');
 }
 assert.deepEqual(errors,[]);
 }finally{await context.close()}
}}finally{await browser.close()}
