/** Local-only browser regression. Start isolated build, set CHROMIUM_PATH for installed browser. */
(async()=>{
 const {default:assert}=await import('node:assert/strict');
 const {chromium}=await import('playwright');
 const base=process.env.ANITHIX_QA_URL||'http://127.0.0.1:4190';
 const b=await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),headless:true,args:['--no-sandbox']});
 const page=await b.newPage({viewport:{width:1536,height:1000},reducedMotion:'reduce'});
 let errs=[];page.on('pageerror',e=>errs.push(String(e)));
 await page.route('**/*',route=>route.request().url().startsWith(base+'/')?route.continue():route.abort());
 await page.goto(base+'/products',{waitUntil:'networkidle'});
 const original=await page.locator('.atlas-card').count();assert(original>=7);
 await page.getByRole('textbox',{name:'Search products'}).fill('Orbis');assert.equal(await page.locator('.atlas-card').count(),1);
 await page.getByRole('textbox',{name:'Search products'}).fill('');
 await page.getByRole('combobox',{name:'Product categories'}).selectOption('Career tools');assert.equal(await page.locator('.atlas-card').count(),1);
 await page.getByRole('combobox',{name:'Product categories'}).selectOption('All products');
 await page.getByRole('button',{name:'List view'}).click();assert.equal(await page.locator('.atlas-list').count(),1);
 await page.getByRole('button',{name:'Grid view'}).click();assert.equal(await page.locator('.atlas-card').count(),original);
 await page.screenshot({path:'design-catalog-desktop.png',fullPage:true});
 for(const id of ['atom','orbis','graviton','lumen','forge','univault','pulse']){
   await page.goto(base+'/products/'+id,{waitUntil:'networkidle'});
   assert.equal(await page.locator('.workflow-steps button').count(),3);await page.waitForTimeout(350);
   await page.getByRole('button',{name:'Next workflow step'}).click();
   assert.equal(await page.locator('.workflow-steps button').nth(1).getAttribute('aria-pressed'),'true');
   await page.locator('.workflow-steps button').nth(2).click();
   assert.equal(await page.getByRole('button',{name:'Next workflow step'}).isDisabled(),true);
   await page.getByRole('button',{name:'Previous workflow step'}).click();
   assert.equal(await page.locator('.workflow-steps button').nth(1).getAttribute('aria-pressed'),'true');
   assert.equal(await page.locator('.detail-related-link').count(),3);
 }
 await page.goto(base+'/products/orbis');await page.screenshot({path:'design-product-desktop.png',fullPage:true});
 await page.goto(base+'/admin/ui',{waitUntil:'networkidle'});
 await page.locator('.ui-inspector').getByLabel('Navigation',{exact:true}).selectOption('mega');assert.equal(await page.locator('.ui-sample').getAttribute('data-navigation'),'mega');
 await page.getByRole('button',{name:'Save draft',exact:true}).click();
 await page.getByRole('button',{name:'Review & publish'}).click();
 await page.getByRole('button',{name:'Confirm',exact:true}).click();
 assert.match(await page.getByRole('status').first().textContent(),/Simulation revision 1/);
 await page.getByRole('button',{name:'Published',exact:true}).click();
 assert.equal(await page.locator('.ui-inspector').getByLabel('Navigation',{exact:true}).isDisabled(),true);
 await page.getByRole('button',{name:'Draft',exact:true}).click();
 await page.getByRole('button',{name:'Restore as draft'}).click();
 await page.screenshot({path:'design-studio-desktop.png',fullPage:true});
 for(const width of [320,390,820]){
   await page.setViewportSize({width,height:900});
   for(const path of ['/products','/products/orbis','/admin/ui']){
     await page.goto(base+path,{waitUntil:'networkidle'});
     if(path==='/admin/ui')await page.getByRole('button',{name:width<=390?'Mobile':'Tablet',exact:true}).click();
     const dim=await page.evaluate(()=>({scroll:document.documentElement.scrollWidth,width:innerWidth}));
     assert(dim.scroll<=dim.width+1,`Overflow at ${width} ${path}: ${JSON.stringify(dim)}`);
     if(width===390)await page.screenshot({path:'design-'+path.replace(/\//g,'-')+'-mobile.png',fullPage:true});
   }
 }
 assert.deepEqual(errs,[]);console.log('PASS catalog modes/search/category; seven product workflows; UI draft/publish/restore; 320/390/820 no document overflow; screenshots; no script errors');
 await b.close()
})().catch(e=>{console.error(e);process.exit(1)})
