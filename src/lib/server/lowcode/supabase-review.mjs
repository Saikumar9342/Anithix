import {createHmac,randomUUID} from "node:crypto";
import {parse,canonicalDefinition,definitionHash,capabilityHash} from "../../lowcode/contract.mjs";
import {stageConfig,verifyStageSession,readJson,deny,json} from "./supabase-stage.mjs";
const exact=(o,keys)=>o&&Object.getPrototypeOf(o)===Object.prototype&&Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k));
export async function makeReviewParams(config,claims,request,key,now=Math.floor(Date.now()/1000),nonce=randomUUID()){
 if(typeof key!=="string"||! /^[a-f0-9]{64}$/.test(key))throw Error("Writer proof unavailable");
 const op=request?.operation,keys=op==="save"?["operation","revision","draftVersion","definition"]:op==="publish"?["operation","revision","draftVersion","hash","capabilityHash","confirm"]:op==="rollback"?["operation","revision","draftVersion","target","confirm"]:[];
 if(!keys.length||!exact(request,keys)||![request.revision,request.draftVersion].every(n=>Number.isSafeInteger(n)&&n>=0&&n<Number.MAX_SAFE_INTEGER-1))throw Error("Invalid review");
 let definition=null,hash="",target=0;const cap=await capabilityHash();
 if(op==="save"){const doc=parse(request.definition);definition=canonicalDefinition(doc);hash=await definitionHash(doc)}
 if(op==="publish"){if(request.confirm!==true||! /^[a-f0-9]{64}$/.test(request.hash)||request.capabilityHash!==cap)throw Error("Exact reviewed hash required");hash=request.hash}
 if(op==="rollback"){if(request.confirm!==true||!Number.isSafeInteger(request.target)||request.target<1||request.target>request.revision)throw Error("Invalid rollback");target=request.target}
 const expires=now+30;
 const message=[claims.sub,config.tenant,op,request.revision,request.draftVersion,hash,cap,target,nonce,expires,claims.session_id].join("|");
 return {p_tenant:config.tenant,p_op:op,p_revision:request.revision,p_draft_version:request.draftVersion,p_definition:definition,p_hash:hash,p_capability:cap,p_target:target,p_nonce:nonce,p_expires:expires,p_proof:createHmac("sha256",Buffer.from(key,"hex")).update(message).digest("hex")}
}
export function createSupabaseReview({env=process.env,verify=verifyStageSession}={}){
 return async request=>{
  const u=new URL(request.url),config=stageConfig(env,"studio",u.origin);if(!config)return deny(503);
  const access=u.pathname==="/api/lowcode/v1/access"&&!u.search&&request.method==="GET";if(!access&&(u.pathname!=="/api/lowcode/v1/review"||u.search||request.method!=="POST"))return deny(404);
  let identity;try{identity=await verify(config,request)}catch{return deny(401)}
  try{if(access){const res=await identity.client.rpc("qa_lowcode_state",{p_tenant:config.tenant});return res.error?deny(403):json({authorized:true})}const body=await readJson(request),state=body?.operation==="state"&&exact(body,["operation"]);
   const args=state?{p_tenant:config.tenant}:await makeReviewParams(config,identity.claims,body,env.ANITHIX_STAGE_WRITER_HMAC_HEX);
   const res=await identity.client.rpc(state?"qa_lowcode_state":"qa_lowcode_review",args);
   if(res.error)return deny(res.error.code==="42501"?403:409);
   return json(res.data);
  }catch{return deny(400)}
 }
}
