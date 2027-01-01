import test from "node:test";
import assert from "node:assert/strict";
import {blankComposition,makeBlock,addBlock} from "../../components/studio-platform/builder-model.mjs";
import {atomManifest,ATOM_RUNTIME_BLOCKS,compileAtomComposition,validateAtomComposition,exportAtomComposition} from "./atom-composition.mjs";
import {compileComposition} from "./compile.mjs";
import {checkedPayload} from "../server/lowcode/review-store.mjs";
function source(){let d=blankComposition("atom");for(const type of ATOM_RUNTIME_BLOCKS)d=addBlock(d,"screen-1",makeBlock(type,type+"-1"));d.pages.push({id:"details",name:"Details",gap:12,blocks:[makeBlock("heading","detail-heading")]});return d}
const mappings={"metric-1":{query:"portfolio-project-count",fields:["total"]},"table-1":{query:"portfolio-project-list",fields:["title","category"]},"input-1":{required:true,min:2,max:20},"button-1":{query:"portfolio-project-count"},"alert-1":{conditionField:"input-1",conditionValue:"ready"}};
test("Studio native compiler creates exact Atom product v1 schema without Orbis data",()=>{
 const d=compileAtomComposition(source(),mappings);assert.deepEqual(validateAtomComposition(d),d);assert.equal(d.product,"atom");assert.equal(d.capabilityVersion,1);assert.equal(d.pages[0].blocks.length,8);assert.equal(Object.keys(atomManifest.queries).length,4);assert.deepEqual(d.pages[0].blocks.find(b=>b.type==="table").binding.fields,["title","category"]);assert.equal(d.pages[0].workflows[0].steps[1].arg,"portfolio-project-count");
 assert.equal(JSON.parse(exportAtomComposition(source(),mappings)).product,"atom");
});
test("Atom new screens can navigate only to declared composed screen IDs",()=>{
 const s=source(),button=s.pages[0].blocks.find(b=>b.type==="button");button.action="navigate";button.target="details";
 const d=compileAtomComposition(s,{...mappings,"button-1":{}});assert.equal(d.pages[0].workflows[0].steps[1].arg,"details");
 button.target="/admin";assert.throws(()=>compileAtomComposition(s,mappings));assert.throws(()=>compileAtomComposition(source(),{...mappings,"metric-1":{query:"posts-list",fields:["total"]}}));assert.throws(()=>compileAtomComposition(source(),{...mappings,"table-1":{query:"portfolio-project-list",fields:["ownerEmail"]}}));
});
test("Native compiler rejects unsupported field, unbound target and bidi text",()=>{
 const s=source();s.pages[0].name=" ";assert.throws(()=>compileAtomComposition(s,mappings));assert.throws(()=>compileAtomComposition(source(),{...mappings,"input-1":{min:0,max:0}}));const d=compileAtomComposition(source(),mappings);d.pages[0].name="Bad\u202eText";assert.throws(()=>validateAtomComposition(d));const e=compileAtomComposition(source(),mappings);e.pages[0].fields.push({id:"unbound",label:"Unbound",required:false,min:0,max:2});assert.throws(()=>validateAtomComposition(e));
});
test("Atom native proof cannot become an Orbis private runtime publication",async()=>{
 const exported=exportAtomComposition(source(),mappings);assert.throws(()=>compileComposition(source(),mappings));await assert.rejects(checkedPayload(exported));
});

test("Native refresh must target a visible binding and button label cannot be blank",()=>{
 assert.throws(()=>compileAtomComposition(source(),{...mappings,"button-1":{query:"portfolio-visit-count"}}));
 const s=source();s.pages[0].blocks.find(b=>b.type==="button").title=" ";assert.throws(()=>compileAtomComposition(s,mappings));
});
