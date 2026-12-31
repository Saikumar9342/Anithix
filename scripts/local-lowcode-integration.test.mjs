import test from "node:test";import assert from "node:assert/strict";import {randomBytes} from "node:crypto";import {once} from "node:events";import {readFile} from "node:fs/promises";import {pathToFileURL} from "node:url";import {blankComposition,makeBlock,addBlock} from "../src/components/studio-platform/builder-model.mjs";import {compileComposition} from "../src/lib/lowcode/compile.mjs";import {createLocalReviewServer} from "./local-lowcode-review.mjs";
const orbis=process.env.ANITHIX_ORBIS_REVIEW;
if(!orbis)throw Error("Set ANITHIX_ORBIS_REVIEW to isolated Orbis review worktree");
const load=path=>import(new URL(path,pathToFileURL(orbis.replaceAll("\\","/")+"/")));
const {Runtime}=await load("frontend/src/lowcode/runtime.mjs");
const {createOrbisAdapter}=await load("frontend/src/lowcode/orbis-adapter.mjs");
const {validate}=await load("frontend/src/lowcode/contract.mjs");
const source=()=>{let d=blankComposition("orbis");for(const type of ["heading","metric","table","input","button","alert"])d=addBlock(d,"screen-1",makeBlock(type,type+"-1"));return d};
const map={"metric-1":{query:"posts-list",fields:["total"]},"table-1":{query:"posts-list",fields:["status","platform"]},"input-1":{min:3},"button-1":{query:"posts-list"},"alert-1":{conditionField:"input-1",conditionValue:"ready"}};
test("actual cross-app compiler, authenticated local publication, fixed query and workflow, rollback",async()=>{
 const key=randomBytes(24).toString("hex"),server=createLocalReviewServer({key});server.listen(0,"127.0.0.1");await once(server,"listening");const root="http://127.0.0.1:"+server.address().port;
 const post=(route,body,keyValue=key,origin="http://localhost:3000")=>fetch(root+"/"+route,{method:"POST",headers:{Origin:origin,Authorization:"Bearer "+keyValue,"Content-Type":"application/json"},body:JSON.stringify({operation:route,...body})});
 const published=origin=>fetch(root+"/published",{headers:{Origin:origin}});
 try{
 const doc=compileComposition(source(),map);assert.deepEqual(validate(doc),doc);
 let res=await post("save",{revision:0,draftVersion:0,definition:JSON.stringify(doc)},"bad");assert.equal(res.status,403);
 res=await post("save",{revision:0,draftVersion:0,definition:JSON.stringify(doc)},key,"https://bad.invalid");assert.equal(res.status,403);
 assert.equal((await published("http://localhost:5173")).status,404);
 res=await post("save",{revision:0,draftVersion:0,definition:JSON.stringify(doc)});assert.equal(res.status,200);const saved=await res.json();assert.equal(saved.draftVersion,1);
 res=await post("publish",{revision:0,draftVersion:0,confirm:true,hash:saved.hash,capabilityHash:saved.capabilityHash});assert.equal(res.status,409);
 res=await post("publish",{revision:0,draftVersion:1,confirm:false,hash:saved.hash,capabilityHash:saved.capabilityHash});assert.equal(res.status,400);
 res=await post("publish",{revision:0,draftVersion:1,confirm:true,hash:saved.hash,capabilityHash:saved.capabilityHash});assert.equal(res.status,200);
 assert.equal((await published("https://bad.invalid")).status,403);
 const envelope=await (await published("http://localhost:5173")).json();assert.equal(envelope.revision,1);
 let calls=0,grant=true;const r=new Runtime(envelope.definition,createOrbisAdapter({authorize:()=>grant,get:async(path,options)=>{calls++;assert.equal(path,"/api/posts/");assert.equal(options.params.page_size,20);return {data:{total:1,items:[{status:"draft",platform:"instagram",secret:"not projected"}]}}}}));
 assert.deepEqual(await r.query("posts-list"),{total:1,items:[{status:"draft",platform:"instagram",postType:"Unknown"}]});assert.ok((await r.run("button-1")).errors["input-1"]);r.setField("input-1","ready");assert.equal(r.visible(r.page.blocks.at(-1)),true);assert.equal((await r.run("button-1")).notice,"Refreshed");assert.equal(calls,2);grant=false;await assert.rejects(r.query("posts-list"));await assert.rejects(r.write());
 const changed=structuredClone(doc);changed.pages[0].name="Changed";
 res=await post("save",{revision:1,draftVersion:2,definition:JSON.stringify(changed)});assert.equal(res.status,200);const saved2=await res.json();res=await post("publish",{revision:1,draftVersion:3,confirm:true,hash:saved2.hash,capabilityHash:saved2.capabilityHash});assert.equal(res.status,200);
 res=await post("rollback",{revision:2,draftVersion:4,target:1,confirm:true});assert.equal(res.status,200);
 const restored=await (await published("http://localhost:5173")).json();assert.equal(restored.revision,3);assert.deepEqual(restored.definition,doc);
 }finally{server.close()}
});
test("bad mappings and unsupported components rejected",()=>{assert.throws(()=>compileComposition(source(),{}));assert.throws(()=>compileComposition(source(),{...map,"metric-1":{query:"https://bad.invalid",fields:["total"]}}));assert.throws(()=>compileComposition(source(),{...map,"table-1":{query:"posts-list",fields:["access_token"]}}));assert.throws(()=>compileComposition(addBlock(source(),"screen-1",makeBlock("image","image-1")),map))});
test("real protected route gated to development and non-preview; shared contracts identical",async()=>{const app=await readFile(orbis+"/frontend/src/App.jsx","utf8"),studio=await readFile(new URL("../src/components/studio-platform/VisualBuilder.tsx",import.meta.url),"utf8");assert.match(app,/import\.meta\.env\.DEV && import\.meta\.env\.VITE_ANITHIX_LOWCODE_LOCAL==="1"\)\|\|import\.meta\.env\.VITE_ANITHIX_LOWCODE_CLOUD==="1"\) && !preview && <Route path="\/studio-created\/:slug" element={<PrivateRoute>/);assert.match(studio,/NODE_ENV==="development"&&process\.env\.NEXT_PUBLIC_ANITHIX_LOWCODE_LOCAL==="1"/);const a=await readFile(new URL("../src/lib/lowcode/contract.mjs",import.meta.url),"utf8");const b=await readFile(orbis+"/frontend/src/lowcode/contract.mjs","utf8");assert.equal(a.replace(/\r\n/g,"\n"),b.replace(/\r\n/g,"\n"))});
test("local two-tab review hash substitution rejected after refreshed revision",async()=>{const key=randomBytes(24).toString("hex"),server=createLocalReviewServer({key});server.listen(0,"127.0.0.1");await once(server,"listening");const root="http://127.0.0.1:"+server.address().port;const post=(operation,data)=>fetch(root+"/"+operation,{method:"POST",headers:{Origin:"http://localhost:3000",Authorization:"Bearer "+key,"Content-Type":"application/json"},body:JSON.stringify({operation,...data})});try{const first=compileComposition(source(),map),second=structuredClone(first);second.pages[0].name="Another tab";const a=await (await post("save",{revision:0,draftVersion:0,definition:JSON.stringify(first)})).json();const b=await (await post("save",{revision:0,draftVersion:1,definition:JSON.stringify(second)})).json();assert.notEqual(a.hash,b.hash);assert.equal((await post("publish",{revision:0,draftVersion:2,confirm:true,hash:a.hash,capabilityHash:a.capabilityHash})).status,400);assert.equal((await post("publish",{revision:0,draftVersion:2,confirm:true,hash:b.hash,capabilityHash:b.capabilityHash})).status,200)}finally{server.close()}});
