import {parse,canonicalDefinition,definitionHash,capabilityHash} from "../../lowcode/contract.mjs";
const KEY=/^[A-Za-z0-9_-]{1,128}$/;

const fail=msg=>{throw Error(msg)};
const exact=(o,keys)=>o&&Object.getPrototypeOf(o)===Object.prototype&&Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k));
export async function checkedPayload(definition){const doc=parse(definition);return {definition:canonicalDefinition(doc),hash:await definitionHash(doc),capabilityHash:await capabilityHash(doc.capabilityVersion),capabilityVersion:doc.capabilityVersion,product:"orbis"}}
export async function verifyPayload(payload){if(!exact(payload,["definition","hash","capabilityHash","capabilityVersion","product"]))fail("Invalid payload");const next=await checkedPayload(payload.definition);if(next.definition!==payload.definition||next.hash!==payload.hash||payload.capabilityHash!==next.capabilityHash||payload.capabilityVersion!==next.capabilityVersion||payload.product!=="orbis")fail("Payload integrity mismatch");return next}
function checkedState(s){if(!s.exists())return {revision:0,draftVersion:0};const d=s.data();if(!exact(d,["revision","draftVersion"])||!Number.isSafeInteger(d.revision)||!Number.isSafeInteger(d.draftVersion)||d.revision<0||d.draftVersion<0)fail("Invalid state");return d}
export function createFirestoreReviewStore({db,fs,allowCapabilityV2=false}){
 if(!db||!fs)fail("Trusted storage unavailable");
 const requireSupported=payload=>{if(payload.capabilityVersion===2&&!allowCapabilityV2)fail("Capability v2 not activated");return payload};
 const root=owner=>{if(!KEY.test(owner))fail("Invalid owner binding");return ["lowcodeOwners",owner]};
 const refs=owner=>{const r=root(owner);return {state:fs.doc(db,...r,"state","current"),draft:fs.doc(db,...r,"drafts","current"),version:n=>fs.doc(db,...r,"versions",String(n))}};
 return {
  async state(owner){return checkedState(await fs.getDocFromServer(refs(owner).state))},
  async transact(owner,request){
   const op=request.operation,keys=op==="save"?["operation","revision","draftVersion","definition"]:op==="publish"?["operation","revision","draftVersion","hash","capabilityHash","confirm"]:op==="rollback"?["operation","revision","draftVersion","target","confirm"]:[];
   if(!keys.length||!exact(request,keys)||!Number.isSafeInteger(request.revision)||request.revision<0||!Number.isSafeInteger(request.draftVersion)||request.draftVersion<0)fail("Invalid review request");
   const staged=op==="save"?requireSupported(await checkedPayload(request.definition)):null;
   const r=refs(owner);
   return fs.runTransaction(db,async tx=>{
    const state=checkedState(await tx.get(r.state));
    if(state.revision!==request.revision||state.draftVersion!==request.draftVersion)fail("Stale review state");
    if(state.revision>=Number.MAX_SAFE_INTEGER-1||state.draftVersion>=Number.MAX_SAFE_INTEGER-1)fail("Revision exhausted");
    const next={revision:state.revision,draftVersion:state.draftVersion+1};
    let payload,prior;
    if(op==="save"){tx.set(r.draft,{baseRevision:state.revision,draftVersion:next.draftVersion,payload:staged});tx.set(r.state,next);return {...next,hash:staged.hash,capabilityHash:staged.capabilityHash}}
    if(request.confirm!==true)fail("Explicit confirmation required");
    if(op==="publish"){
      const d=await tx.get(r.draft);if(!d.exists())fail("No reviewed draft");const row=d.data();if(!exact(row,["baseRevision","draftVersion","payload"])||row.baseRevision!==state.revision||row.draftVersion!==state.draftVersion)fail("Stale reviewed draft");
      payload=requireSupported(await verifyPayload(row.payload));if(payload.hash!==request.hash||payload.capabilityHash!==request.capabilityHash)fail("Reviewed hash mismatch");
    } else {
      if(!Number.isSafeInteger(request.target)||request.target<1||request.target>state.revision)fail("Invalid rollback target");
      prior=await tx.get(r.version(request.target));if(!prior.exists())fail("Rollback revision unavailable");const row=prior.data();if(row.revision!==request.target)fail("Invalid rollback revision");payload=requireSupported(await verifyPayload(row.payload));
    }
    next.revision++;const newRef=r.version(next.revision);if((await tx.get(newRef)).exists())fail("Immutable version collision");
    tx.set(newRef,{revision:next.revision,payload,operation:op,restoredFrom:op==="rollback"?request.target:null,actor:owner,publishedAt:fs.serverTimestamp()});
    tx.set(r.state,next);tx.delete(r.draft);return next;
   })
  },
  async readPublished(owner){const r=refs(owner);return fs.runTransaction(db,async tx=>{const state=checkedState(await tx.get(r.state));if(!state.revision)return null;const v=await tx.get(r.version(state.revision));if(!v.exists()||v.data().revision!==state.revision)fail("Published revision unavailable");const payload=requireSupported(await verifyPayload(v.data().payload));return {revision:state.revision,...payload}})}
 }
}
