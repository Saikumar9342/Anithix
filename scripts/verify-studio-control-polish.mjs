import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const origin=new URL(process.env.STUDIO_PREVIEW_ORIGIN||'http://127.0.0.1:4293');
assert(['127.0.0.1','localhost'].includes(origin.hostname));
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined});
try{
 for(const width of (process.env.STUDIO_QA_WIDTHS?.split(',').map(Number)||[320,390,768,1280,1536,1920]))for(const theme of ['dark','light']){
  const context=await browser.newContext({viewport:{width,height:960},reducedMotion:'reduce'});
  try{
   await context.route('**/*',r=>new URL(r.request().url()).origin===origin.origin?r.continue():r.abort());
   await context.addInitScript(({theme,origin})=>{if(window.location.origin===origin){localStorage.setItem('anithix-studio:atelier-appearance',theme)}},{theme,origin:origin.origin});
   const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
   const visit=async(path,selector)=>{await page.goto(new URL(path,origin).href,{waitUntil:'domcontentloaded',timeout:120000});await page.locator(selector).waitFor({timeout:60000});};
   const verifyOverflow=async(tag)=>assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),tag+' horizontal overflow '+width+' '+theme);
   await visit('/admin/ui?tab=canvas&product=atom','.native-workspace-canvas');
   const reveal=page.getByRole('button',{name:'Screen controls',exact:true});if(await reveal.isVisible())await reveal.click();
   const panel=page.getByRole('region',{name:'Native geometry control plane'});
   await panel.waitFor();
   const measured=await panel.locator('.native-tools [data-slot=button], .design-subhead [data-slot=badge], .native-registry-tabs button').evaluateAll(els=>els.map(el=>{
    const s=getComputedStyle(el),r=el.getBoundingClientRect(),range=document.createRange();range.selectNodeContents(el);const t=range.getBoundingClientRect();return {label:el.textContent.trim(),left:t.left-r.left,right:r.right-t.right,padL:parseFloat(s.paddingLeft),padR:parseFloat(s.paddingRight),height:r.height,width:r.width,badge:el.dataset.slot==='badge',border:s.borderStyle,wrap:s.whiteSpace};
   }));
   for(const m of measured){assert(m.padL>=7&&m.padR>=7,JSON.stringify(m));assert(m.left>=5&&m.right>=5,JSON.stringify(m));assert(m.height>=(m.badge?24:35),JSON.stringify(m));assert(m.width>0,JSON.stringify(m));}
   const tabs=panel.getByRole('navigation',{name:'Native editing sections'});
   for(const section of ['Appearance','Layout','Controls','Cards','Navigation','Motion','Revisions']){
    const tab=tabs.getByRole('button',{name:section,exact:true});await tab.focus();await tab.press('Space');assert.equal(await tab.getAttribute('aria-pressed'),'true');
    const local=panel.locator('.native-registry-section:not([hidden]) [data-slot=button]');for(const b of await local.all()){if(!await b.isVisible())continue;const m=await b.evaluate(el=>{const s=getComputedStyle(el),r=el.getBoundingClientRect();return {label:el.textContent.trim()||el.getAttribute('aria-label'),padding:parseFloat(s.paddingLeft),width:r.width,height:r.height,scroll:el.scrollWidth,client:el.clientWidth}});assert(m.padding>=6&&m.height>=33&&m.scroll<=m.client+1,JSON.stringify(m));}
    await verifyOverflow(section);
   }
   assert(await panel.getByRole('button',{name:'Review & publish geometry'}).isDisabled());
   for(const [tab,selector] of [['identity','.identity-studio-redesign'],['components','#workspace-panel-components'],['projects','.pw-root'],['code','.code-workspace']]){
    await visit('/admin/ui?tab='+tab+'&product=atom',selector);await verifyOverflow(tab);
    const controls=tab==='identity'?'.identity-section-nav button,.identity-board-open':tab==='projects'?'.pw-empty button,.pw-neutral-badge':'';
    if(controls){const metrics=await page.locator(controls).evaluateAll(els=>els.filter(e=>e.getClientRects().length).map(e=>({label:e.textContent.trim(),padding:parseFloat(getComputedStyle(e).paddingLeft),right:parseFloat(getComputedStyle(e).paddingRight),width:e.clientWidth,scroll:e.scrollWidth})));for(const m of metrics){assert(m.padding>=7&&m.right>=7&&m.scroll<=m.width+1,JSON.stringify(m));}}
   }
   await visit('/admin/ui?tab=canvas&product=orbis','.ui-workbench');await verifyOverflow('web Canvas'); const webChips=await page.locator('.ui-property-tabs button').evaluateAll(els=>els.filter(e=>e.getClientRects().length).map(e=>({label:e.textContent.trim(),padding:parseFloat(getComputedStyle(e).paddingLeft),right:parseFloat(getComputedStyle(e).paddingRight),width:e.clientWidth,scroll:e.scrollWidth})));for(const m of webChips){assert(m.padding>=7&&m.right>=7&&m.scroll<=m.width+1,JSON.stringify(m));}
   await page.getByRole('button',{name:/Theme & tokens/}).click();await page.getByRole('region',{name:'Canvas theme and tokens'}).waitFor();await verifyOverflow('foundation');
   assert.deepEqual(errors,[]);
   console.log('PASS',width,theme,measured.length+' padded controls/chips','all seven native tabs, all five workspace destinations, web foundation, no horizontal overflow');
  }finally{await context.close()}
 }
}finally{await browser.close()}