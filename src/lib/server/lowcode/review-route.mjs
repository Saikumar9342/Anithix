const failure=status=>Response.json({error:"Private review unavailable"},{status,headers:{"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"}});
const success=body=>Response.json(body,{headers:{"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"}});
export async function readBoundedJson(request,limit=131072){if(!/^application\/json(?:\s*;|$)/i.test(request.headers.get("content-type")||""))throw Error("JSON required");const reader=request.body?.getReader();if(!reader)throw Error("Missing request");let count=0;const chunks=[];try{while(true){const {done,value}=await reader.read();if(done)break;count+=value.byteLength;if(count>limit)throw Error("Request too large");chunks.push(value)}}finally{await reader.cancel().catch(()=>{})}const bytes=new Uint8Array(count);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.length}return JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(bytes))}
export function createOwnerReviewRoute({enabled=()=>false,allowWrites=()=>false,verifyOwner,store}={}){
 return async req=>{
  if(!enabled()||!verifyOwner||!store)return failure(503);
  if(req.method!=="POST")return failure(405);
  const auth=req.headers.get("authorization")||"";if(auth.length>16384||!/^Bearer [\w-]+\.[\w-]+\.[\w-]+$/.test(auth))return failure(401);
  try{
   // Deployment binding MUST verify revoked token, owner record, explicitly approved fresh auth policy and tenant mapping.
   let identity;try{identity=await verifyOwner(auth.slice(7))}catch{return failure(401)}
   if(!identity||identity.owner!==true||identity.fresh!==true||identity.mfa!==true||typeof identity.uid!=="string")return failure(403);
   const body=await readBoundedJson(req);
   if(body?.operation==="state"&&Object.keys(body).length===1)return success(await store.state(identity.uid));
   if(!allowWrites())return failure(403);
   return success(await store.transact(identity.uid,body));
  }catch{return failure(400)}
 }
}
