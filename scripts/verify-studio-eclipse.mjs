import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {contrastRatio} from '../src/lib/brand-contract/brand-consumer.mjs';
const origin=new URL(process.env.STUDIO_PREVIEW_ORIGIN||'http://127.0.0.1:4308');
assert.equal(origin.hostname,'127.0.0.1');
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined});
try{for(const width of [1536,1280,768,390])for(const theme of ['dark','light']){
 const ctx=await browser.newContext({viewport:{width,height:width===1536?742:900},reducedMotion:'reduce'});try{
 await ctx.addInitScript(t=>localStorage.setItem('anithix-studio:atelier-appearance',t),theme);
 await ctx.route('**/*',r=>{const u=new URL(r.request().url());if(u.origin===origin.origin)return r.continue();if(u.origin==='https://orbis.anithix.com'&&r.request().isNavigationRequest())return r.fulfill({status:200,contentType:'text/html',body:'<!doctype html><html><body style="margin:0;background:#161518;color:white"><div style="padding:48px"><h1>Isolated product viewport</h1><p>Studio chrome is independent from product content.</p></div></body></html>'});return r.abort()});
 const p=await ctx.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));

 await p.goto(origin+'/admin/ui?tab=canvas&product=orbis');await p.getByRole('group',{name:'Canvas editor mode'}).waitFor({timeout:60000});
 const shell=p.locator('.studio-halo[data-studio-appearance]');await p.waitForFunction(()=>{const h=getComputedStyle(document.querySelector('.studio-halo')).getPropertyValue('--studio-product-glow').trim();return /^#[0-9a-f]{6}$/i.test(h)&&parseInt(h.slice(1,3),16)>parseInt(h.slice(5,7),16)+30});const tokens=await shell.evaluate(el=>{const s=getComputedStyle(el);return Object.fromEntries(['--halo-bg','--halo-card','--halo-control','--halo-fg','--halo-muted','--halo-strong','--halo-primary','--halo-ink','--atelier-active','--atelier-active-fg','--studio-iris','--studio-product-glow'].map(k=>[k,s.getPropertyValue(k).trim()]))});
 const rgb=tokens['--halo-card'].slice(1).match(/.{2}/g).map(n=>parseInt(n,16));assert(theme==='dark'?Math.max(...rgb)<=48&&Math.max(...rgb)-Math.min(...rgb)<=12:Math.min(...rgb)>=220&&Math.max(...rgb)-Math.min(...rgb)<=35,'Product-adaptive Studio chrome stays neutral black/porcelain rather than violet');
 for(const [fg,bg] of [['--halo-fg','--halo-card'],['--halo-muted','--halo-card'],['--halo-muted','--halo-control'],['--halo-strong','--halo-bg'],['--halo-primary','--halo-card'],['--halo-ink','--halo-primary'],['--atelier-active-fg','--atelier-active'],['--studio-iris','--halo-card']])assert(contrastRatio(tokens[fg],tokens[bg])>=4.5,JSON.stringify({theme,fg,bg,ratio:contrastRatio(tokens[fg],tokens[bg])}));
 assert.equal(await p.locator('.unified-canvas .reference-footer').count(),0,'workspace status must not reserve a footer');
 const revision=p.getByLabel('Revision details');await revision.waitFor();const stage=p.locator('.ui-canvas-stage'),before=await stage.boundingBox();await revision.click();const detail=p.locator('.reference-status-popover');await detail.waitFor();assert(await detail.innerText());const after=await stage.boundingBox();assert.deepEqual(after,before,'revision details must not reduce preview');await revision.click();assert.equal(await detail.isVisible(),false);
 if(width>=1200){const bottom=before.y+before.height;const vh=await p.evaluate(()=>innerHeight);assert(bottom>=vh-18,JSON.stringify({width,theme,bottom,vh}));}
 const art=p.locator('.workspace-signature-art');if(width>=1200){const open=p.getByRole('button',{name:'Show Navigation panel'});if(await open.isVisible())await open.click();assert(await art.isVisible());const artBox=await art.boundingBox();assert(artBox.height>24&&artBox.height<=112);const nav=await p.locator('.workspace-tabs').boundingBox(),themeBox=await p.locator('.workspace-theme-switch').boundingBox();assert(artBox.y>=nav.y+nav.height-2&&artBox.y+artBox.height<=themeBox.y+2);assert(await art.evaluate(el=>getComputedStyle(el).backgroundImage.includes('eclipse-sculpture-small.webp')));
 if(process.env.CANVAS_SCREENSHOTS==='1'&&width===1536)await p.screenshot({path:'eclipse-'+theme+'-canvas.png'});
 await p.getByRole('button',{name:'Hide Navigation panel'}).click();assert.equal(await art.isVisible(),false);
 }else assert.equal(await art.isVisible(),false);
 await p.getByRole('button',{name:'Refine',exact:true}).click();await p.getByRole('group',{name:'Refine inspector sections'}).waitFor();assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 if(process.env.CANVAS_SCREENSHOTS==='1'&&width===1536)await p.screenshot({path:'eclipse-'+theme+'-inspector.png'});
 await p.getByRole('combobox',{name:'Workspace product'}).click();await p.getByRole('option',{name:'Atom',exact:true}).click();await p.locator('.native-runtime-stage').waitFor();const accent=await shell.evaluate(el=>getComputedStyle(el).getPropertyValue('--studio-product-glow').trim());assert.notEqual(accent,tokens['--studio-product-glow'],'product-specific accent should change');
 assert.equal(accent.toUpperCase(),'#3448C5','monochrome approved icon uses approved brand color');
 await p.getByRole('combobox',{name:'Workspace product'}).click();await p.getByRole('option',{name:'UniVault',exact:true}).click();await p.waitForFunction(()=>{const h=getComputedStyle(document.querySelector('.studio-halo')).getPropertyValue('--studio-product-glow').trim();return /^#[0-9a-f]{6}$/i.test(h)&&parseInt(h.slice(5,7),16)>parseInt(h.slice(1,3),16)+80});
 assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));assert.deepEqual(errors,[]);console.log('PASS',width,theme,'contrast, artwork position, product tint, no horizontal overflow');
 }finally{await ctx.close()}
}}finally{await browser.close()}
