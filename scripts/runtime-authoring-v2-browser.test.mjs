import assert from "node:assert/strict";
import {createServer} from "node:http";
import {once} from "node:events";
import {randomBytes} from "node:crypto";
import {fileURLToPath} from "node:url";
import {join} from "node:path";
import {build} from "esbuild";
import {chromium} from "playwright";
import {createLocalReviewServer} from "./local-lowcode-review.mjs";
import {capabilityHash} from "../src/lib/lowcode/contract.mjs";
const root=fileURLToPath(new URL("..",import.meta.url));
const source='import React from "react";import {createRoot} from "react-dom/client";import {LowcodeReview} from "./src/components/studio-platform/LowcodeReview";import {blankComposition,makeBlock,addBlock} from "./src/components/studio-platform/builder-model.mjs";let doc=blankComposition("orbis");for(const type of ["metric","table","input","button"])doc=addBlock(doc,"screen-1",makeBlock(type,type+"-1"));createRoot(document.getElementById("root")).render(<LowcodeReview doc={doc}/>);';
const built=await build({stdin:{contents:source,loader:"jsx",resolveDir:root},bundle:true,write:false,outfile:join(root,"runtime-fixture.js"),jsx:"automatic",platform:"browser",define:{"process.env":"{}","process.env.NODE_ENV":'"development"',"process.env.NEXT_PUBLIC_ANITHIX_LOWCODE_CAPABILITY_V2":'"1"'},logLevel:"error",loader:{".woff":"dataurl",".woff2":"dataurl",".png":"dataurl",".svg":"dataurl"}});
const js=built.outputFiles.find(f=>f.path.endsWith(".js")).text,css=built.outputFiles.find(f=>f.path.endsWith(".css"))?.text||"";
const host=createServer((req,res)=>{if(req.url==="/runtime-fixture.js"){res.setHeader("Content-Type","text/javascript");return res.end(js)}if(req.url==="/runtime-fixture.css"){res.setHeader("Content-Type","text/css");return res.end(css)}res.setHeader("Content-Type","text/html");res.end('<!doctype html><html><meta name="viewport" content="width=device-width"><link rel="stylesheet" href="/runtime-fixture.css"><body style="margin:0;--border:#333;--foreground:#eee;--muted-foreground:#aaa;--primary:#e4b85a;--card:#202020;background:#161719;color:#eee;font:14px Arial"><div id="root"></div><script src="/runtime-fixture.js"></script></body></html>')});
let review,browser;
try{
 host.listen(0,"127.0.0.1");await once(host,"listening");const origin="http://127.0.0.1:"+host.address().port,key=randomBytes(24).toString("hex");
 review=createLocalReviewServer({key,studioOrigin:origin,orbisOrigin:"http://localhost:5173"});review.listen(46327,"127.0.0.1");await once(review,"listening");
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,headless:true});
 let revision=0;
 for(const width of [1280,390]){
 const page=await browser.newPage({viewport:{width,height:800}}),errors=[];page.on("pageerror",e=>errors.push(e.message));await page.route("**/*",r=>{const u=new URL(r.request().url());return u.origin===origin||u.origin==="http://127.0.0.1:46327"?r.continue():r.abort()});
 await page.goto(origin);await page.getByRole("button",{name:/Open runtime mappings/}).click();
 const choose=async(name,option)=>{await page.getByRole("combobox",{name}).click();await page.getByRole("option",{name:option,exact:true}).click()};
 await choose("Runtime capability version","Version 2 · read-only APIs and navigation");
 await choose("Total items data source","draft-count");await page.getByLabel("total",{exact:true}).check();
 await choose("Records data source","account-summary");await page.getByLabel("platform",{exact:true}).check();await page.getByLabel("status",{exact:true}).check();
 await page.getByLabel("Required",{exact:true}).uncheck();await page.getByLabel("Minimum characters").fill("2");await page.getByLabel("Maximum characters").fill("10");
 await choose("Continue existing screen destination","posts");
 await page.getByLabel("Local review session key").fill(key);await page.getByRole("button",{name:"Load review state"}).click();await page.getByRole("status").filter({hasText:"Local review state loaded"}).waitFor();
 assert.equal(await page.getByRole("button",{name:"Review and publish locally"}).isDisabled(),true);
 await page.getByRole("button",{name:"Save runtime draft"}).click();await page.getByRole("status").filter({hasText:"Draft saved."}).waitFor();
 await page.getByRole("button",{name:"Review and publish locally"}).click();await page.getByRole("status").filter({hasText:"Published local test revision "+(++revision)}).waitFor();
 const saved=await (await fetch("http://127.0.0.1:46327/published",{headers:{Origin:"http://localhost:5173"}})).json();
 assert.equal(saved.definition.capabilityVersion,2);assert.equal(saved.definition.pages[0].blocks[0].binding.query,"draft-count");assert.equal(saved.definition.pages[0].workflows[0].steps[1].arg,"posts");assert.equal(saved.definition.pages[0].fields[0].required,false);
 assert.equal(await capabilityHash(2),"222d8d2a58085fa09736dd243fadce2ea9d1a1d05288758c8bb374282808c91a");
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),"Root overflow "+width);
 assert.deepEqual(errors,[]);
 await page.getByLabel("Local review session key").fill("");await page.close();
 console.log("PASS",width,"v2 authoring → validated private local publication, exact API and workflow mappings, no overflow");
 }
}finally{await browser?.close();review?.close();host.close();}
