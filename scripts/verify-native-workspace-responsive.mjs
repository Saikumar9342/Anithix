import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {chromium} from 'playwright';

const origin=new URL(process.env.STUDIO_PREVIEW_ORIGIN||'http://127.0.0.1:4269');
assert.equal(origin.hostname,'127.0.0.1');
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,headless:true});
const css=await readFile(new URL('./atom-canvas-local/canvas.css',import.meta.url),'utf8');
const html=(await readFile(new URL('./atom-canvas-local/canvas.html',import.meta.url),'utf8')).replace(/<link[^>]+>/,'<style>'+css+'</style>').replace(/<script[^>]+><\/script>/,'');
try{
 for(const width of [1920,1536,1280,390]){
  const page=await browser.newPage({viewport:{width,height:900},reducedMotion:'reduce'});
  await page.route('**/*',r=>new URL(r.request().url()).origin===origin.origin?r.continue():r.abort());
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  for(const id of ['atom','univault','pulse','forge','orbis','graviton','lumen']){
   await page.goto(origin+'/admin/ui?tab=canvas&product='+id+'&mode=design');
   const native=['atom','univault','pulse','forge'].includes(id);
   await page.locator(native?'.native-workspace-canvas':'.ui-workbench').waitFor({timeout:60000});
   assert.equal(await page.locator('.native-workspace-canvas').count(),native?1:0,id);
   assert.equal(await page.locator('.uc-modes').count(),native?0:1,id);
   assert.equal(await page.locator('#studio-design-inspector').count(),native?0:1,id);
   assert.equal(await page.locator('#studio-design-products').count(),native?0:1,id);
   assert.equal(await page.getByRole('tab',{name:'Design system',exact:true}).count(),0);
   if(id!=='forge'){const foundation=page.getByRole('button',{name:/Theme & tokens/});assert(await foundation.isVisible(),id+' missing foundation');if(id==='atom'||id==='orbis'){await foundation.click();await page.getByRole('region',{name:'Canvas theme and tokens'}).waitFor();await page.getByRole('button',{name:'Back to Canvas preview'}).click();await page.locator(native?'.native-workspace-canvas':'.ui-workbench').waitFor();}}
   if(id==='atom'){await page.getByRole('complementary',{name:'Atom screen controls'}).waitFor();await page.getByRole('button',{name:'Hide screen controls'}).click();assert(!(await page.getByRole('complementary',{name:'Atom screen controls'}).isVisible()));await page.getByRole('button',{name:'Screen controls',exact:true}).click();assert(await page.getByRole('complementary',{name:'Atom screen controls'}).isVisible());}
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),width+' '+id+' overflow');
   assert.deepEqual(errors,[]);
  }
  await page.goto(origin+'/admin/ui?tab=design&product=atom');await page.getByRole('region',{name:'Canvas theme and tokens'}).waitFor();assert(new URL(page.url()).searchParams.get('product')==='atom');await page.waitForURL(/mode=foundation/);await page.getByRole('button',{name:'Back to Canvas preview'}).click();await page.locator('.native-workspace-canvas').waitFor();await page.close();
  const fixture=await browser.newPage({viewport:{width:width===390?370:width-110,height:width===390?1120:745}});
  await fixture.setContent(html);
  await fixture.evaluate(()=>{
   document.getElementById('pair').hidden=true;
   document.getElementById('live').hidden=false;
   document.getElementById('geometryPanel').open=true;
   document.getElementById('disconnect').hidden=false;
   document.getElementById('waiting').hidden=true;
   const img=document.getElementById('frame');img.hidden=false;
   img.src='data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1920"><rect width="1080" height="1920" fill="#e8decc"/><text x="100" y="250" font-size="100">Synthetic</text></svg>');
   const sliders=document.getElementById('sliders');
   for(const name of ['Card radius','Card padding','Gallery gap','Dock height','Toolbar icon','Card height']){
    const label=document.createElement('label');const span=document.createElement('span');span.textContent=name+' 24 px';const range=document.createElement('input');range.type='range';label.append(span,range);sliders.append(label);
   }
  });
  await fixture.locator('#frame').evaluate(img=>img.decode());
  const metrics=await fixture.evaluate(()=>({vh:innerHeight,sw:document.documentElement.scrollWidth,sh:document.documentElement.scrollHeight,vw:innerWidth,frame:document.getElementById('frame').getBoundingClientRect().toJSON(),geometry:document.getElementById('geometry').getBoundingClientRect().toJSON()}));
  assert(metrics.sw<=metrics.vw+1,JSON.stringify(metrics));
  assert(metrics.sh<=metrics.vh+1,'Nested viewport scroll: '+JSON.stringify(metrics));
  assert(Math.abs(metrics.frame.width/metrics.frame.height-1080/1920)<0.015,JSON.stringify(metrics));
  if(width!==390){assert(metrics.frame.height>=560,JSON.stringify(metrics));assert(metrics.geometry.x>=metrics.frame.x+metrics.frame.width,JSON.stringify(metrics))}
  console.log('PASS '+width+' native/web editor classification and synthetic frame '+Math.round(metrics.frame.width)+'x'+Math.round(metrics.frame.height)+'; no nested scrolling');
  await fixture.close();
 }
}finally{await browser.close()}
