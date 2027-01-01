import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {BUNDLES} from '../src/components/studio-platform/component-catalog.mjs';
import {WEB_STYLE_RECIPES,NATIVE_STYLE_RECIPES} from '../src/components/studio-platform/style-recipes.mjs';
const origin=new URL(process.env.STUDIO_PREVIEW_ORIGIN||'http://127.0.0.1:4308');
assert.equal(origin.hostname,'127.0.0.1');
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined});
const choose=async(page,name,label)=>{await page.getByRole('combobox',{name,exact:true}).click();await page.getByRole('option',{name:label,exact:true}).click()};
async function typeLab(page,platform){
 const lab=page.getByRole('region',{name:platform==='web'?'Web typography playground':'Mobile typography playground'});await lab.waitFor();
 const demo=lab.locator('.studio-type-specimen');
 const before=await demo.evaluate(el=>getComputedStyle(el).fontFamily);
 await choose(page,'Typography preview family','Editorial serif');
 assert.notEqual(await demo.evaluate(el=>getComputedStyle(el).fontFamily),before);
 await lab.getByRole('slider',{name:'Type size'}).press('ArrowRight');assert(Number.parseInt(await demo.evaluate(el=>getComputedStyle(el).fontSize))>(platform==='web'?36:30));
 await lab.getByRole('button',{name:'Reset typography'}).click();assert.equal(await demo.evaluate(el=>getComputedStyle(el).fontFamily),before);
}
try{for(const width of [1536,768,390]){
 const ctx=await browser.newContext({viewport:{width,height:900},reducedMotion:'reduce'});try{
 await ctx.route('**/*',r=>new URL(r.request().url()).origin===origin.origin?r.continue():r.abort());
 const page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(15000);
 await page.goto(origin+'/admin/ui?tab=canvas&mode=foundation&product=orbis');
 const web=page.getByRole('region',{name:'Web style recipes'});await web.waitFor({timeout:60000});
 for(const r of WEB_STYLE_RECIPES){await choose(page,'Choose web style recipe',r.label);await web.getByRole('button',{name:/Apply to draft|Applied to draft/}).click();assert.equal(await page.locator('#design-background').inputValue(),r.colors[0]);assert.equal(await page.getByRole('slider',{name:'Corner radius'}).getAttribute('aria-valuenow'),String(r.radiusPx));}
 await typeLab(page,'web');
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 if(process.env.CANVAS_SCREENSHOTS==='1'&&width===1536){await web.scrollIntoViewIfNeeded();await page.screenshot({path:'studio-web-style-recipes.png'})}
 await page.goto(origin+'/admin/ui?tab=canvas&mode=design&product=atom');
 await page.getByRole('button',{name:'Refine',exact:true}).click();
 const native=page.getByRole('region',{name:'Native style recipes'});await native.waitFor();
 for(const r of NATIVE_STYLE_RECIPES){await choose(page,'Choose native style recipe',r.label);await native.getByRole('button',{name:/Apply to draft|Applied to draft/}).click();assert.equal((await page.getByRole('combobox',{name:'Card shape',exact:true}).innerText()).toLowerCase(),r.patch.cardShape);}
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 await page.getByRole('group',{name:'Refine inspector sections'}).getByRole('button',{name:'Theme & tokens'}).click();
 await typeLab(page,'native');
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 if(process.env.CANVAS_SCREENSHOTS==='1'&&width===1536){await page.locator('.studio-type-playground').filter({visible:true}).scrollIntoViewIfNeeded();await page.screenshot({path:'studio-native-type-playground.png'})}
 await page.goto(origin+'/admin/ui?tab=components&product=orbis');await page.locator('.clab-workbench-v3').waitFor({timeout:60000});
 for(const bundle of BUNDLES){await choose(page,'Choose design bundle',bundle.label);await page.getByRole('button',{name:'Apply local bundle'}).click();assert((await page.locator('.clab-bundle-title').innerText()).includes(bundle.label));assert.equal(await page.locator('.clab-stage').getAttribute('data-variant'),bundle.recipes.navigation);}
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 assert.deepEqual(errors,[]);console.log('PASS',width,'12 web recipes, 10 native recipes, 9 web bundles, two responsive type playgrounds');
 }finally{await ctx.close()}
}}finally{await browser.close()}
