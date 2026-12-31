import http from "node:http";import {timingSafeEqual} from "node:crypto";
import {parse,validate} from "../src/lib/lowcode/contract.mjs";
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
   let data="";for await(const chunk of req){data+=chunk;if(data.length>70000)throw Error("Request too large")}
   const body=JSON.parse(data);if(!body||Object.getPrototypeOf(body)!==Object.prototype)throw Error("Invalid review request");
   if(req.url==="/state")return reply(200,{revision,draftVersion});
   if(body.revision!==revision||body.draftVersion!==draftVersion)return reply(409,{error:"Stale review. Reload state."});
   if(req.url==="/save"){draft=parse(body.definition);draftVersion++;}
   if(req.url==="/publish"){if(body.confirm!==true||!draft)throw Error("Review confirmation and saved draft required");versions.set(++revision,validate(draft));draft=null;draftVersion++;}
   if(req.url==="/rollback"){if(body.confirm!==true||!versions.has(body.target))throw Error("Unknown or unconfirmed rollback");versions.set(++revision,validate(versions.get(body.target)));draft=null;draftVersion++;}
   return reply(200,{revision,draftVersion})
  }catch(error){return reply(400,{error:error instanceof Error?error.message:"Invalid request"})}
 });
}
if(process.argv[1]?.endsWith("local-lowcode-review.mjs")){const server=createLocalReviewServer({key:process.env.ANITHIX_LOCAL_REVIEW_KEY});server.listen(46327,"127.0.0.1",()=>console.log("Local, ephemeral review service ready"));}
