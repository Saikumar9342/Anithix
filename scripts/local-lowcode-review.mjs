import http from "node:http";import {timingSafeEqual,createHash} from "node:crypto";
import {parse,validate,canonicalDefinition,capabilityHash} from "../src/lib/lowcode/contract.mjs";
const hashOf=d=>createHash("sha256").update(canonicalDefinition(d)).digest("hex");
export function createLocalReviewServer({key,studioOrigin="http://localhost:3000",orbisOrigin="http://localhost:5173"}){
 if(typeof key!=="string"||key.length<32)throw Error("Local review session key required");
 let revision=0,draftVersion=0,draft=null;const versions=new Map();
 const sameKey=v=>{const a=Buffer.from(v||""),b=Buffer.from("Bearer "+key);return a.length===b.length&&timingSafeEqual(a,b)};
 return http.createServer(async(req,res)=>{
  const origin=req.headers.origin,reply=(status,body)=>{res.writeHead(status,{"Content-Type":"application/json","Cache-Control":"no-store","Access-Control-Allow-Origin":origin===studioOrigin||origin===orbisOrigin?origin:"null","Vary":"Origin","X-Content-Type-Options":"nosniff"});res.end(JSON.stringify(body))};
  const host=req.headers.host;if(!/^127\.0\.0\.1:\d+$/.test(host||""))return reply(403,{error:"Loopback only"});
  if(req.method==="OPTIONS"&&origin===studioOrigin){res.writeHead(204,{"Access-Control-Allow-Origin":origin,"Access-Control-Allow-Methods":"POST","Access-Control-Allow-Headers":"authorization,content-type","Vary":"Origin"});return res.end()}
  if(req.method==="GET"&&req.url==="/published"&&origin===orbisOrigin)return revision?reply(200,{revision,definition:versions.get(revision)}):reply(404,{error:"No published definition"});
  if(origin!==studioOrigin||req.method!=="POST"||!sameKey(req.headers.authorization))return reply(403,{error:"Local review denied"});
  if(!["/state","/save","/publish","/rollback"].includes(req.url))return reply(404,{error:"Unknown request"});
  try{
   if(req.headers["content-type"]!=="application/json")throw Error("JSON required");let bytes=0,chunks=[];for await(const chunk of req){bytes+=chunk.length;if(bytes>131072)throw Error("Request too large");chunks.push(chunk)}const data=new TextDecoder("utf-8",{fatal:true}).decode(Buffer.concat(chunks));
   const body=JSON.parse(data);const op=req.url.slice(1),fields=op==="state"?["operation"]:op==="save"?["operation","revision","draftVersion","definition"]:op==="publish"?["operation","revision","draftVersion","confirm","hash","capabilityHash"]:["operation","revision","draftVersion","confirm","target"];if(!body||Object.getPrototypeOf(body)!==Object.prototype||Object.keys(body).length!==fields.length||!fields.every(k=>Object.hasOwn(body,k))||body.operation!==op)throw Error("Invalid review request");
   if(req.url==="/state")return reply(200,{revision,draftVersion,...(req.url==="/save"&&draft?{hash:hashOf(draft),capabilityHash:await capabilityHash(draft.capabilityVersion)}:{})});
   if(body.revision!==revision||body.draftVersion!==draftVersion)return reply(409,{error:"Stale review. Reload state."});
   if(req.url==="/save"){draft=parse(body.definition);draftVersion++;}
   if(req.url==="/publish"){if(body.confirm!==true||!draft||body.hash!==hashOf(draft)||body.capabilityHash!==await capabilityHash(draft.capabilityVersion))throw Error("Exact reviewed draft hash required");if(body.revision!==revision||body.draftVersion!==draftVersion)return reply(409,{error:"Stale review. Reload state."});versions.set(++revision,validate(draft));draft=null;draftVersion++;}
   if(req.url==="/rollback"){if(body.confirm!==true||!versions.has(body.target))throw Error("Unknown or unconfirmed rollback");versions.set(++revision,validate(versions.get(body.target)));draft=null;draftVersion++;}
   return reply(200,{revision,draftVersion,...(req.url==="/save"&&draft?{hash:hashOf(draft),capabilityHash:await capabilityHash(draft.capabilityVersion)}:{})})
  }catch(error){return reply(400,{error:error instanceof Error?error.message:"Invalid request"})}
 });
}
if(process.argv[1]?.endsWith("local-lowcode-review.mjs")){const server=createLocalReviewServer({key:process.env.ANITHIX_LOCAL_REVIEW_KEY});server.listen(46327,"127.0.0.1",()=>console.log("Local, ephemeral review service ready"));}
