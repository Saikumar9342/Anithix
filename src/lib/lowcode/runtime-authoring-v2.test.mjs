import test from "node:test";
import assert from "node:assert/strict";
import {blankComposition,addBlock,makeBlock} from "../../components/studio-platform/builder-model.mjs";
import {compileComposition} from "./compile.mjs";
import {validate,capabilityHash,capabilityManifest,canonicalDefinition,validateForm} from "./contract.mjs";
import {checkedPayload,verifyPayload,createFirestoreReviewStore} from "../server/lowcode/review-store.mjs";

function source(){let d=blankComposition("orbis");for(const type of ["heading","metric","table","input","button"])d=addBlock(d,"screen-1",makeBlock(type,type+"-1"));return d}
const v1Map={"metric-1":{query:"posts-list",fields:["total"]},"table-1":{query:"posts-list",fields:["status"]},"button-1":{query:"posts-list"}};
const v2Map={"metric-1":{query:"draft-count",fields:["total"]},"table-1":{query:"account-summary",fields:["platform","status"]},"input-1":{required:false,min:3,max:12},"button-1":{screen:"posts"}};
const docs=()=>[compileComposition(source(),v1Map),compileComposition(source(),v2Map,2)];
test("v1 remains hash-compatible and v2 is separately identified",async()=>{
 assert.equal(await capabilityHash(),"5859584493006ce6e9ef75b850946a70d9a2f8638543518544506ac3a88e45ed");
 assert.equal(await capabilityHash(2),"222d8d2a58085fa09736dd243fadce2ea9d1a1d05288758c8bb374282808c91a");
 assert.equal(Object.keys(capabilityManifest(2).queries).length,7);assert.equal(capabilityManifest(2).screens.length,10);
 assert.throws(()=>capabilityManifest(3));
 const [v1,v2]=docs();assert.equal(v1.capabilityVersion,1);assert.equal(v2.capabilityVersion,2);assert.equal(v2.pages[0].workflows[0].steps[1].type,"open-screen");assert.deepEqual(validate(v2),v2);
});
test("form validation settings and existing screen targets compile without code execution",()=>{
 const [,v2]=docs();const field=v2.pages[0].fields[0];assert.equal(field.required,false);assert.deepEqual(validateForm([field],{}),{});assert.ok(validateForm([field],{"input-1":"ab"})["input-1"]);assert.deepEqual(validateForm([field],{"input-1":"abc"}),{});assert.ok(validateForm([field],{"input-1":"1234567890123"})["input-1"]);
 for(const screen of capabilityManifest(2).screens){const v=compileComposition(source(),{...v2Map,"button-1":{screen}},2);assert.equal(v.pages[0].workflows[0].steps[1].arg,screen)}
});
test("v2 rejects arbitrary endpoints, projected secrets, unknown routes and mixed versions",()=>{
 for(const query of ["https://evil.invalid/api","/api/users","__proto__","constructor"])assert.throws(()=>compileComposition(source(),{...v2Map,"metric-1":{query,fields:["total"]}},2));
 assert.throws(()=>compileComposition(source(),{...v2Map,"table-1":{query:"account-summary",fields:["access_token"]}},2));
 assert.throws(()=>compileComposition(source(),{...v2Map,"button-1":{screen:"https://evil.invalid"}},2));
 assert.throws(()=>compileComposition(source(),{...v2Map,"button-1":{screen:"posts",query:"posts-list"}},2));
 assert.throws(()=>compileComposition(source(),v2Map,1));
 const [,v2]=docs();for(const product of ["atom","forge","univault"]){assert.throws(()=>validate({...v2,product}))}
 const bad=structuredClone(v2);bad.pages[0].workflows[0].steps[1].next="validate";assert.throws(()=>validate(bad));
 const bad2=structuredClone(v2);bad2.capabilityVersion=1;assert.throws(()=>validate(bad2));
});
test("verified payload integrity couples exact capability hash and definition",async()=>{
 const [v1,v2]=docs();const p=await checkedPayload(JSON.stringify(v2));assert.equal(p.definition,canonicalDefinition(v2));assert.equal(p.capabilityHash,await capabilityHash(2));assert.deepEqual(await verifyPayload(p),p);
 await assert.rejects(verifyPayload({...p,capabilityHash:await capabilityHash(1)}));await assert.rejects(verifyPayload({...p,capabilityVersion:1}));await assert.rejects(verifyPayload({...p,definition:canonicalDefinition(v1)}));
});
function memory(){
 const map=new Map(); const snap=(m,k)=>({exists:()=>m.has(k),data:()=>structuredClone(m.get(k))});
 const fs={doc:(_db,...keys)=>keys.join("/"),getDocFromServer:async k=>snap(map,k),serverTimestamp:()=>0,
 async runTransaction(_db,fn){const draft=new Map(map);const result=await fn({get:async k=>snap(draft,k),set:(k,v)=>draft.set(k,structuredClone(v)),delete:k=>draft.delete(k)});map.clear();for(const [k,v] of draft)map.set(k,v);return result}};return {db:{},fs};
}
test("trusted review store denies unactivated v2 and preserves v1 rollback/tenant isolation",async()=>{
 const [v1,v2]=docs();const db=memory();const blocked=createFirestoreReviewStore(db);const active=createFirestoreReviewStore({...db,allowCapabilityV2:true});const owner="owner-a";
 const save=(store,revision,draftVersion,d)=>store.transact(owner,{operation:"save",revision,draftVersion,definition:JSON.stringify(d)});
 const publish=(store,revision,s,c=s.capabilityHash)=>store.transact(owner,{operation:"publish",revision,draftVersion:s.draftVersion,hash:s.hash,capabilityHash:c,confirm:true});
 await assert.rejects(save(blocked,0,0,v2),/not activated/);const s1=await save(blocked,0,0,v1);await publish(blocked,0,s1);assert.equal((await blocked.readPublished(owner)).capabilityVersion,1);
 const s2=await save(active,1,2,v2);await assert.rejects(publish(active,1,s2,await capabilityHash(1)),/hash mismatch/);await assert.rejects(publish(blocked,1,s2),/not activated/);await publish(active,1,s2);assert.equal((await active.readPublished(owner)).capabilityVersion,2);await assert.rejects(blocked.readPublished(owner),/not activated/);assert.equal(await active.readPublished("owner-b"),null);
 await blocked.transact(owner,{operation:"rollback",revision:2,draftVersion:4,target:1,confirm:true});assert.equal((await blocked.readPublished(owner)).capabilityVersion,1);assert.equal((await blocked.readPublished(owner)).revision,3);
});
