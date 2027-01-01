import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const origin=new URL(process.env.STUDIO_PREVIEW_ORIGIN||'http://127.0.0.1:4308');assert.equal(origin.hostname,'127.0.0.1');
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined});
const shell=async p=>p.evaluate(()=>Object.fromEntries(['.uc-toolbar','.reference-top','.reference-canvas-toolbar','.ui-canvas-stage'].map(selector=>{const r=document.querySelector(selector).getBoundingClientRect();return[selector,[r.x,r.y,r.width,...(selector==='.ui-canvas-stage'?[]:[r.height])].map(Math.round)]})));
try{for(const width of [1920,1536,1280,1024,768,390])for(const theme of ['dark','light']){
 const c=await browser.newContext({viewport:{width,height:900},reducedMotion:'reduce'});try{
 await c.addInitScript(t=>localStorage.setItem('anithix-studio:atelier-appearance',t),theme);
 await c.route('**/*',r=>{const u=new URL(r.request().url());if(u.origin===origin.origin)return r.continue();if(u.origin==='https://orbis.anithix.com'&&r.request().isNavigationRequest())return r.fulfill({status:200,contentType:'text/html',body:'<!doctype html><html><body style="margin:0;background:#1d2026;color:white"><h1>Isolated viewport fixture</h1><p>UI sizing verification, not account data.</p></body></html>'});return r.abort()});
 const p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto(origin+'/admin/ui?tab=canvas&product=orbis',{waitUntil:'domcontentloaded'});await p.locator('.real-device iframe').waitFor({timeout:60000});
 const g0=p.getByRole('group',{name:'Desktop preview sizing'});if(!await g0.isVisible())await p.getByRole('button',{name:'Desktop',exact:true}).click();await g0.waitFor();
 const f=p.locator('.real-device iframe'),old=await f.elementHandle(),src=await f.getAttribute('src');
 for(const nav of width>=1200?['collapsed','expanded']:['default']){
  if(nav==='expanded'){const b=p.getByRole('button',{name:'Show Navigation panel'});if(await b.isVisible())await b.click()}
  const g=p.getByRole('group',{name:'Desktop preview sizing'});await g.getByRole('button',{name:'Live size'}).click();
  const baseline=await shell(p),info=()=>f.evaluate(el=>({width:el.clientWidth,height:el.clientHeight,visualWidth:el.getBoundingClientRect().width}));
  for(const [name,mode] of [['Full height','tall'],['Fit 1280','fit'],['Live size','live']]){
   await g.getByRole('button',{name,exact:true}).click();await p.locator('.real-preview[data-preview-sizing="'+mode+'"]').waitFor();await p.waitForTimeout(150);
   const actual=await shell(p);
   for(const [k,values] of Object.entries(baseline))assert(values.every((x,i)=>Math.abs(x-actual[k][i])<=2),JSON.stringify({width,theme,nav,mode,selector:k,baseline:values,actual:actual[k]}));
   const frame=await info();if(mode==='fit'){assert.equal(frame.width,1280);assert.equal(frame.height,800);assert(frame.visualWidth<=1280.5)}if(mode==='tall')assert.equal(frame.height,900);
   assert(await old.evaluate(el=>el.isConnected),'iframe was remounted');assert.equal(await f.getAttribute('src'),src);
   assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'horizontal page overflow');
   if(process.env.CANVAS_SCREENSHOTS==='1'&&width===1536&&theme==='dark'&&nav==='expanded')await p.screenshot({path:'sizing-'+mode+'.png'});
  }
  console.log('PASS',width,theme,nav,'fixed chrome; live, 900px tall, 1280px fit; same iframe');
 }
 assert.deepEqual(errors,[]);
 }finally{await c.close()}
}}finally{await browser.close()}
