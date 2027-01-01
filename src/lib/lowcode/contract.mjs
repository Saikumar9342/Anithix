// Shared schema: product-owned manifest, not configurable endpoints.
export const manifest=Object.freeze({product:"orbis",version:1,queries:Object.freeze({
"posts-list":Object.freeze({fields:Object.freeze(["status","platform","postType"]),metrics:Object.freeze(["total"])}),
"account-count":Object.freeze({fields:Object.freeze([]),metrics:Object.freeze(["total"])})
}),actions:Object.freeze([])});
// v1 remains immutable. A separately negotiated v2 adds only product-owned read queries and screen IDs.
const query=(fields=[],metrics=["total"])=>Object.freeze({fields:Object.freeze(fields),metrics:Object.freeze(metrics)});
export const manifestV2=Object.freeze({product:"orbis",version:2,queries:Object.freeze({
 ...manifest.queries,
 "draft-count":query(),"published-count":query(),"failed-count":query(),
 "account-summary":query(["platform","status"]),"platform-catalog":query(["name","status"])
}),actions:Object.freeze([]),screens:Object.freeze(["dashboard","posts","calendar","planner","brand","music","workflows","analytics","agent-team","settings"])});
export function capabilityManifest(version=1){if(version===1)return manifest;if(version===2)return manifestV2;throw Error("Unsupported capability version");}
const own=(o,k)=>Object.hasOwn(o,k);
const fail=(m)=>{throw new Error(m)};
const obj=(o,ks)=>{if(!o||Object.getPrototypeOf(o)!==Object.prototype||Object.keys(o).length!==ks.length||ks.some(k=>!own(o,k)))fail("Invalid object");};
const id=v=>typeof v==="string"&&/^[a-z][a-z0-9-]{0,63}$/.test(v);
const str=(v,n)=>typeof v==="string"&&v.length<=n&&!/[\u0000-\u001f<>]/.test(v);
const arr=(v,n)=>Array.isArray(v)&&v.length<=n;
const types=["heading","text","metric","table","input","button","alert","card"];
const spans=[3,4,6,8,9,12];
const stepTypes=["refresh","navigate","validate","notice"];
function unique(items){return new Set(items.map(x=>x.id)).size===items.length}
function checkCond(c,fields){if(c===null)return;obj(c,["field","op","value"]);if(!fields.has(c.field)||!["equals","not-equals"].includes(c.op)||!str(c.value,100))fail("Invalid condition")}
export function validate(d,m){
  // JSON boundary: programmatic imports also reject getters/custom prototypes via plain recursive data.
  let seen=new Set(),size=0;
  function inspect(x,depth=0){if(++size>7000||depth>12)fail("Definition too large");if(x===null||typeof x==="string"||typeof x==="boolean"||typeof x==="number"&&Number.isFinite(x))return;
    if(typeof x!=="object"||seen.has(x))fail("Invalid JSON value");seen.add(x);
    if(!Array.isArray(x)&&Object.getPrototypeOf(x)!==Object.prototype)fail("Invalid prototype");
    for(const k of Reflect.ownKeys(x)){if(typeof k!=="string"||["__proto__","constructor","prototype"].includes(k))fail("Unsafe key");const p=Object.getOwnPropertyDescriptor(x,k);if(!("value" in p))fail("Accessor forbidden");if(Array.isArray(x)&&k==="length")continue;inspect(p.value,depth+1);}
    seen.delete(x);
  }
  inspect(d);
  if(m===undefined)m=capabilityManifest(d?.capabilityVersion);
  obj(d,["schemaVersion","kind","product","capabilityVersion","pages"]);
  if(d.schemaVersion!==1||d.kind!=="anithix-runtime-composition"||d.product!==m.product||d.capabilityVersion!==m.version||!arr(d.pages,12)||!d.pages.length||!unique(d.pages))fail("Unsupported definition");
  const pages=new Set(d.pages.map(p=>p.id));
  for(const p of d.pages){
    obj(p,["id","name","gap","fields","blocks","workflows"]);
    if(!id(p.id)||!str(p.name,60)||!p.name||![8,12,16,20,24,32].includes(p.gap)||!arr(p.fields,20)||!arr(p.blocks,60)||!arr(p.workflows,10)||!unique(p.fields)||!unique(p.blocks)||!unique(p.workflows))fail("Invalid screen");
    const fields=new Set(p.fields.map(f=>f.id)), workflows=new Set(p.workflows.map(w=>w.id));
    for(const f of p.fields){obj(f,["id","label","required","min","max"]);if(!id(f.id)||!str(f.label,100)||typeof f.required!=="boolean"||!Number.isInteger(f.min)||!Number.isInteger(f.max)||f.min<0||f.max>100||f.min>f.max)fail("Invalid field")}
    for(const b of p.blocks){
      obj(b,["id","type","title","span","detail","binding","condition","target"]);
      if(!id(b.id)||!types.includes(b.type)||!str(b.title,100)||!str(b.detail,200)||!spans.includes(b.span))fail("Invalid block");
      checkCond(b.condition,fields);if(b.type==="input"&&b.condition!==null)fail("Conditional inputs are not supported");
      if(["metric","table"].includes(b.type)){obj(b.binding,["query","fields"]);if(!own(m.queries,b.binding.query)||!arr(b.binding.fields,4)||!b.binding.fields.length||new Set(b.binding.fields).size!==b.binding.fields.length)fail("Unknown query");const q=m.queries[b.binding.query];if(!b.binding.fields.every(k=>(b.type==="metric"?q.metrics:q.fields).includes(k)))fail("Unknown projected field")}
      else if(b.binding!==null)fail("Unexpected binding");
      if(b.type==="input"?!fields.has(b.target):b.type==="button"?!workflows.has(b.target):b.target!=="")fail("Invalid target");
    }
    for(const w of p.workflows){
      obj(w,["id","entry","steps"]);if(!id(w.id)||!arr(w.steps,12)||!w.steps.length||!unique(w.steps))fail("Invalid workflow");
      const map=new Map(w.steps.map(s=>[s.id,s]));if(!map.has(w.entry))fail("Missing workflow entry");
      for(const s of w.steps){obj(s,["id","type","arg","next","condition","otherwise"]);if(!id(s.id)||!(stepTypes.includes(s.type)||(m.version===2&&s.type==="open-screen"))||!str(s.arg,120)||!(s.next===null||map.has(s.next))||!(s.otherwise===null||map.has(s.otherwise)))fail("Invalid step");checkCond(s.condition,fields);if(["navigate","open-screen"].includes(s.type)&&(s.next!==null||s.otherwise!==null))fail("Navigation must be terminal");if(s.condition===null&&s.otherwise!==null)fail("Unexpected branch");if(s.type==="refresh"?!own(m.queries,s.arg):s.type==="navigate"?!pages.has(s.arg):s.type==="open-screen"?!(m.screens||[]).includes(s.arg):s.type==="validate"?s.arg!=="":false)fail("Forbidden action");}
      const active=new Set(),done=new Set();function visit(k){if(k===null)return;if(active.has(k))fail("Circular workflow");if(done.has(k))return;active.add(k);const s=map.get(k);visit(s.next);visit(s.otherwise);active.delete(k);done.add(k)}visit(w.entry);if(done.size!==map.size)fail("Unreachable step");
    }
  }
  if(new TextEncoder().encode(JSON.stringify(d)).length>65536)fail("Definition too large");return structuredClone(d)
}
export function parse(source,m){if(typeof source!=="string"||new TextEncoder().encode(source).length>65536)fail("Definition too large");return validate(JSON.parse(source),m)}
export function serialize(d,m){return JSON.stringify(validate(d,m),null,2)}
export const conditionMet=(condition,values)=>!condition||(condition.op==="equals"?values[condition.field]===condition.value:values[condition.field]!==condition.value);
export function validateForm(fields,values){const errors={};for(const f of fields){const val=Object.hasOwn(values,f.id)?values[f.id]:"";if(typeof val!=="string"||val.length>f.max||((f.required||val.length>0)&&val.trim().length<Math.max(f.min,f.required?1:0)))errors[f.id]="Enter "+f.label+" ("+f.min+"–"+f.max+" characters)."}return errors}
export const MAX_DEFINITION_BYTES=65536;
const encoder=new TextEncoder();
function canonical(v){if(Array.isArray(v))return v.map(canonical);if(v&&typeof v==="object")return Object.fromEntries(Object.keys(v).sort().map(k=>[k,canonical(v[k])]));return v;}
export function canonicalDefinition(d,m){const text=JSON.stringify(canonical(validate(d,m)));if(encoder.encode(text).length>MAX_DEFINITION_BYTES)fail("Definition too large");return text}
export async function definitionHash(d){const bytes=encoder.encode(canonicalDefinition(d));const hash=await crypto.subtle.digest("SHA-256",bytes);return Array.from(new Uint8Array(hash),v=>v.toString(16).padStart(2,"0")).join("")}
export async function capabilityHash(version=1){const hash=await crypto.subtle.digest("SHA-256",encoder.encode(JSON.stringify(canonical(capabilityManifest(version)))));return Array.from(new Uint8Array(hash),v=>v.toString(16).padStart(2,"0")).join("")}
