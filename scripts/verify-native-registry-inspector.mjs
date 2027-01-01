import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const origin=new URL(process.env.STUDIO_PREVIEW_ORIGIN||'http://127.0.0.1:4283');
assert(['127.0.0.1','localhost'].includes(origin.hostname));
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined});
try{
 for(const width of [1920,1280,768,390]){
  const context=await browser.newContext({viewport:{width,height:960},reducedMotion:'reduce'});
  try{
   await context.route('**/*',route=>new URL(route.request().url()).origin===origin.origin?route.continue():route.abort());
   const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.goto(new URL('/admin/ui?tab=canvas&product=atom',origin).href,{waitUntil:'domcontentloaded'});
   const open=page.getByRole('button',{name:'Screen controls',exact:true});
   if(await open.isVisible())await open.click();
   const panel=page.getByRole('region',{name:'Native geometry control plane'});
   await panel.waitFor({timeout:60000});
   const tabs=panel.getByRole('navigation',{name:'Native editing sections'});
   const switchTab=async label=>{const b=tabs.getByRole('button',{name:label,exact:true});await b.focus();await b.press('Space');assert.equal(await b.getAttribute('aria-pressed'),'true')};
   await switchTab('Controls');
   const search=panel.getByRole('textbox',{name:'Search screen controls'});
   await search.fill('projects toolbar');
   await panel.getByRole('button',{name:/Projects toolbar/}).click();
   await panel.getByRole('button',{name:'Move Search later in projectToolbar'}).click();
   assert.equal(await panel.locator('.native-registry-inspector .native-tutorial-item b').first().textContent(),'Add');
   await switchTab('Motion');
   const duration=panel.getByRole('slider',{name:'Native transition duration'});
   await duration.focus();const before=await duration.getAttribute('aria-valuenow');await duration.press('ArrowRight');assert.notEqual(await duration.getAttribute('aria-valuenow'),before);
   await switchTab('Cards');
   await panel.getByRole('button',{name:'Move Projects later in workspace'}).click();
   assert.equal(await panel.locator('.native-registry-section:not([hidden]) .native-tutorial-item b').first().textContent(),'Content');
   await switchTab('Controls');assert.equal(await search.inputValue(),'projects toolbar');
   assert.equal(await panel.locator('.native-registry-section:not([hidden]) .native-tutorial-item b').first().textContent(),'Add');
   await search.fill('no such control');await panel.getByText('No mapped control groups match this search.').waitFor();
   await switchTab('Motion');assert.notEqual(await duration.getAttribute('aria-valuenow'),before);
   await switchTab('Revisions');await panel.getByText('Verified publication history will appear here when enabled.').waitFor();
   assert(await panel.getByRole('button',{name:'Save geometry draft'}).isDisabled());
   assert(await panel.getByRole('button',{name:'Review & publish geometry'}).isDisabled());
   assert.equal(await panel.getByText('Not the real app',{exact:true}).count(),0);
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Horizontal overflow: '+width);
   assert.deepEqual(errors,[]);
   console.log('PASS',width,'filtered mapped controls; keyboard tabs; preserved control order, motion, and card placement; verified publishing gated; no overflow');
  }finally{await context.close()}
 }
}finally{await browser.close()}
