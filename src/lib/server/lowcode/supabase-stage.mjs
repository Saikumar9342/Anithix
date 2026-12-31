import {createClient} from "@supabase/supabase-js";
export const UUID=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
export const STAGE_HOST=(role,v)=>new RegExp("^https://anithix-"+role+"-qa(?:-[a-z0-9]{1,12})?\\.netlify\\.app$").test(v||"");
export function stageConfig(env,role,origin){
 if(env.ANITHIX_SUPABASE_STAGE!=="1"||!["studio","orbis"].includes(role))return null;
 const ref=env.ANITHIX_SUPABASE_STAGE_REF,url=env.ANITHIX_SUPABASE_STAGE_URL,key=env.ANITHIX_SUPABASE_STAGE_PUBLISHABLE_KEY,tenant=env.ANITHIX_SUPABASE_STAGE_TENANT,studio=env.ANITHIX_STAGE_STUDIO_ORIGIN,orbis=env.ANITHIX_STAGE_ORBIS_ORIGIN,uid=role==="studio"?env.ANITHIX_STAGE_OWNER_UID:env.ANITHIX_STAGE_PRODUCT_UID;
 if(!/^[a-z0-9]{20}$/.test(ref||"")||url!=="https://"+ref+".supabase.co"||!/^sb_publishable_[A-Za-z0-9_-]{20,}$/.test(key||"")||!STAGE_HOST("studio",studio)||!STAGE_HOST("orbis",orbis)||origin!==(role==="studio"?studio:orbis)||!UUID.test(uid||"")||! /^[a-z0-9-]{1,64}$/.test(tenant||""))return null;
 return {ref,url,key,tenant,uid,studio,orbis};
}
export function bearer(request){const a=request.headers.get("authorization")||"";if(a.length>16384||!/^Bearer [\w-]+\.[\w-]+\.[\w-]+$/.test(a))throw Error("Session token required");return a.slice(7)}
export function verifiedClaims(token,config,user,now=Math.floor(Date.now()/1000)){
 // Only call AFTER the official Auth server validates the bearer. Never trust decoded claims alone.
 const claims=JSON.parse(Buffer.from(token.split(".")[1],"base64url").toString("utf8"));
 if(user?.id!==config.uid||claims.sub!==config.uid||claims.iss!==config.url+"/auth/v1"||claims.aud!=="authenticated"||claims.role!=="authenticated"||claims.aal!=="aal2"||!UUID.test(claims.session_id||"")||!Number.isSafeInteger(claims.exp)||claims.exp<=now||!Array.isArray(claims.amr)||!claims.amr.some(x=>x?.method==="totp"&&Number.isSafeInteger(x.timestamp)&&x.timestamp<=now&&now-x.timestamp<=600))throw Error("Fresh TOTP staging session required");
 return claims;
}
export async function verifyStageSession(config,request,clientFactory=createClient){
 const token=bearer(request);
 const client=clientFactory(config.url,config.key,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false},global:{headers:{Authorization:"Bearer "+token}}});
 const {data,error}=await client.auth.getUser(token);if(error||!data?.user)throw Error("Staging session denied");
 const claims=verifiedClaims(token,config,data.user);
 const aal=await client.auth.mfa.getAuthenticatorAssuranceLevel(token);if(aal.error||aal.data?.currentLevel!=="aal2")throw Error("TOTP assurance unavailable");
 return {client,claims,token}
}
export const noStore={"Cache-Control":"private, no-store","Netlify-CDN-Cache-Control":"no-store","X-Content-Type-Options":"nosniff"};
export const deny=status=>Response.json({error:"Staging unavailable"},{status,headers:noStore});
export const json=body=>Response.json(body,{headers:noStore});
export async function readJson(response,limit=131072){const reader=response.body?.getReader();if(!reader||!/^application\/json(?:\s*;|$)/i.test(response.headers.get("content-type")||""))throw Error("JSON required");let n=0,parts=[];try{for(;;){const {done,value}=await reader.read();if(done)break;n+=value.byteLength;if(n>limit)throw Error("JSON too large");parts.push(value)}}finally{await reader.cancel().catch(()=>{})}const b=new Uint8Array(n);let offset=0;for(const part of parts){b.set(part,offset);offset+=part.length}return JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(b))}
