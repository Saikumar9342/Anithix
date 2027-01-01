import {compileWithManifest} from "./compile.mjs";
import {validate,canonicalDefinition} from "./contract.mjs";
const q=(fields,metrics)=>Object.freeze({fields:Object.freeze(fields),metrics:Object.freeze(metrics)});
export const atomManifest=Object.freeze({product:"atom",version:1,queries:Object.freeze({
 "portfolio-project-count":q([],["total"]),"portfolio-message-count":q([],["total"]),"portfolio-visit-count":q([],["total"]),
 "portfolio-project-list":q(["title","category"],[])
}),actions:Object.freeze([])});
export const ATOM_RUNTIME_BLOCKS=Object.freeze(["heading","text","card","metric","table","input","button","alert"]);
const badText=/[\u0000-\u001f\u007f-\u009f<>]|[\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/u;
export function validateAtomComposition(raw){
 const doc=validate(raw,atomManifest);
 function inspect(v){if(typeof v==="string"){if(badText.test(v))throw Error("Unsafe native runtime text");}else if(Array.isArray(v))v.forEach(inspect);else if(v&&typeof v==="object")Object.values(v).forEach(inspect)}
 inspect(doc);
 for(const page of doc.pages){
  if(!page.name.trim())throw Error("Native screen needs a name");
  const targets=page.blocks.filter(b=>b.type==="input").map(b=>b.target);
  if(new Set(targets).size!==targets.length||targets.length!==page.fields.length)throw Error("Each native field needs exactly one input");
  for(const f of page.fields)if(!f.label.trim()||f.max<1)throw Error("Invalid native field");
  const boundQueries=new Set(page.blocks.filter(b=>b.binding!==null).map(b=>b.binding.query));
  for(const b of page.blocks)if(b.type==="button"&&!b.title.trim())throw Error("Native button needs a label");
  for(const flow of page.workflows)for(const step of flow.steps)if(step.type==="refresh"&&!boundQueries.has(step.arg))throw Error("Native refresh must target a bound query on this screen");
 }
 return doc;
}
export function compileAtomComposition(source,mappings={}){return validateAtomComposition(compileWithManifest(source,mappings,atomManifest));}
export function exportAtomComposition(source,mappings){return canonicalDefinition(compileAtomComposition(source,mappings),atomManifest);}
