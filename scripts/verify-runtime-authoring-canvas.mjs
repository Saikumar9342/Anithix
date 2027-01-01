import assert from "node:assert/strict";
import {chromium} from "playwright";
const origin=new URL(process.env.STUDIO_PREVIEW_ORIGIN||"http://127.0.0.1:4302");assert.equal(origin.hostname,"127.0.0.1");
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined});
try{
 for(const width of [1920,1280,768,390]){
 const page=await browser.newPage({viewport:{width,height:960},reducedMotion:"reduce"}),errors=[];page.on("pageerror",e=>errors.push(e.message));await page.route("**/*",r=>new URL(r.request().url()).origin===origin.origin?r.continue():r.abort());
 for(const product of ["atom","orbis","univault","graviton"]){
 await page.goto(new URL("/admin/ui?tab=canvas&product="+product,origin).href,{waitUntil:"domcontentloaded",timeout:120000});
 const panel=page.locator('[data-runtime-product="'+product+'"]');await page.getByRole("group",{name:"Canvas editor mode"}).getByRole("button",{name:"Refine",exact:true}).click();const toggle=page.getByRole("group",{name:"Refine inspector sections"}).getByRole("button",{name:"Screens & APIs",exact:true});await toggle.waitFor({timeout:120000});await toggle.focus();await toggle.press("Space");await panel.locator(".canvas-runtime-content").waitFor({state:"visible"});
 if(product==="atom"){
 assert.equal(await panel.locator(".canvas-runtime-query-list>div").count(),4);await panel.getByText("Native proof v1 read-only queries").waitFor();
 await panel.getByRole("button",{name:"Open Compose"}).click();await page.getByRole("region",{name:"Visual screen builder"}).waitFor({timeout:90000});
 assert.equal(await page.getByRole("button",{name:"Desktop preview",exact:true}).count(),0);await page.getByRole("button",{name:"Mobile preview",exact:true}).waitFor();
 await page.getByRole("button",{name:/Open runtime mappings/}).click();await page.getByRole("button",{name:"Validate & export Atom JSON"}).waitFor();assert.equal(await page.getByRole("button",{name:"Review and publish locally"}).count(),0);
 }else if(product==="orbis"){
 assert.equal(await panel.locator(".canvas-runtime-query-list>div").count(),7);await panel.getByText("Staged v2 read-only queries").waitFor();await panel.getByRole("button",{name:"Open Compose"}).click();await page.getByRole("region",{name:"Visual screen builder"}).waitFor({timeout:90000});
 await page.getByRole("button",{name:/Open runtime mappings/}).click();await page.getByRole("combobox",{name:"Runtime capability version"}).waitFor();
 }else{await panel.getByText("No approved query manifest").waitFor();assert.equal(await panel.locator(".canvas-runtime-query-list>div").count(),0);}
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),"Canvas overflow "+width+" "+product);
 console.log("PASS",product,width,"product-specific runtime authoring, no false live data and no overflow");
 }
 assert.deepEqual(errors,[]);await page.close();
 }
}finally{await browser.close()}
