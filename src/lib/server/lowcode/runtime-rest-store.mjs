import {createPrivateKey,sign} from 'node:crypto';
import {RUNTIME_PROJECT,SAFE_ID,isRecord,fixedRequest} from './google-json.mjs';
import {createFirestoreReviewStore} from './review-store.mjs';

const OAUTH='https://oauth2.googleapis.com/token';
const WRITER='studio-runtime-writer@'+RUNTIME_PROJECT+'.iam.gserviceaccount.com';
const ROOT='projects/'+RUNTIME_PROJECT+'/databases/(default)/documents';
const URL='https://firestore.googleapis.com/v1/'+ROOT;
const STAMP=Symbol('server timestamp');
const sec=()=>Math.floor(Date.now()/1000);
const finite=v=>Number.isSafeInteger(v);
function allowedPath(parts){
 return parts.length===4&&parts[0]==='lowcodeOwners'&&SAFE_ID.test(parts[1])&&(
 parts[2]==='state'&&parts[3]==='current'||parts[2]==='drafts'&&parts[3]==='current'||parts[2]==='versions'&&/^[1-9]\d{0,15}$/.test(parts[3])&&finite(Number(parts[3]))||parts[2]==='serviceReplay'&&parts[3]==='orbis');
}
function documentRef(...parts){if(!allowedPath(parts))throw Error('Invalid runtime path');return ROOT+'/'+parts.join('/')}
function checkRef(ref){if(typeof ref!=='string'||!ref.startsWith(ROOT+'/')||!allowedPath(ref.slice(ROOT.length+1).split('/')))throw Error('Invalid runtime path');return ref}
function encode(v,depth=0){
 if(depth>8)throw Error('Invalid runtime value');
 if(v===null)return {nullValue:null};
 if(typeof v==='string'&&v.length<=131072)return {stringValue:v};
 if(typeof v==='boolean')return {booleanValue:v};
 if(finite(v))return {integerValue:String(v)};
 if(Array.isArray(v)&&v.length<=512)return {arrayValue:{values:v.map(x=>encode(x,depth+1))}};
 if(isRecord(v)&&Object.keys(v).length<=32)return {mapValue:{fields:encodeFields(v,depth+1)}};
 throw Error('Invalid runtime value');
}
function encodeFields(v,depth=0){return Object.fromEntries(Object.entries(v).map(([key,value])=>{if(!/^[A-Za-z][A-Za-z0-9_]{0,63}$/.test(key)||['constructor','prototype'].includes(key))throw Error('Invalid field');return [key,encode(value,depth)]}))}
function decode(v,depth=0){
 if(depth>8||!isRecord(v)||Object.keys(v).length!==1)throw Error('Invalid stored value');
 if(typeof v.stringValue==='string'&&v.stringValue.length<=131072)return v.stringValue;
 if(typeof v.integerValue==='string'&&/^-?(0|[1-9]\d{0,15})$/.test(v.integerValue)&&finite(Number(v.integerValue)))return Number(v.integerValue);
 if(typeof v.booleanValue==='boolean')return v.booleanValue;
 if(v.nullValue===null&&Object.hasOwn(v,'nullValue'))return null;
 if(typeof v.timestampValue==='string'&&Number.isFinite(Date.parse(v.timestampValue)))return v.timestampValue;
 if(isRecord(v.mapValue))return decodeFields(v.mapValue.fields??{},depth+1);
 if(isRecord(v.arrayValue)&&Array.isArray(v.arrayValue.values??[])&&(v.arrayValue.values??[]).length<=512)return (v.arrayValue.values??[]).map(x=>decode(x,depth+1));
 throw Error('Invalid stored value');
}
function decodeFields(v,depth=0){if(!isRecord(v)||Object.keys(v).length>32)throw Error('Invalid stored fields');return Object.fromEntries(Object.entries(v).map(([k,x])=>{if(!/^[A-Za-z][A-Za-z0-9_]{0,63}$/.test(k)||['constructor','prototype'].includes(k))throw Error('Invalid field');return [k,decode(x,depth)]}))}
function snapshot(ref,data){if(data===null)return {exists:()=>false,data:()=>undefined};if(data?.name!==ref)throw Error('Runtime document name mismatch');const fields=decodeFields(data.fields??{});return {exists:()=>true,data:()=>structuredClone(fields)}}
function encodeWrite(ref,value,prior){
 if(!isRecord(value))throw Error('Invalid runtime document');
 const plain={...value},transforms=[];
 for(const [k,v] of Object.entries(plain))if(v===STAMP){if(k!=='publishedAt')throw Error('Invalid timestamp');delete plain[k];transforms.push({fieldPath:k,setToServerValue:'REQUEST_TIME'})}
 return {update:{name:ref,fields:encodeFields(plain)},...(transforms.length?{updateTransforms:transforms}:{}),...(prior===false?{currentDocument:{exists:false}}:{})}
}
export function createRuntimeAccessToken({serviceAccount,fetcher=fetch,now=sec}={}){
 if(!isRecord(serviceAccount)||serviceAccount.type!=='service_account'||serviceAccount.project_id!==RUNTIME_PROJECT||serviceAccount.client_email!==WRITER||serviceAccount.token_uri!==OAUTH||typeof serviceAccount.private_key!=='string'||serviceAccount.private_key.length>16384||typeof serviceAccount.private_key_id!=='string'||!/^[A-Za-z0-9_-]{1,128}$/.test(serviceAccount.private_key_id))throw Error('Dedicated runtime service identity unavailable');
 const key=createPrivateKey(serviceAccount.private_key);if(key.asymmetricKeyType!=='rsa'||(key.asymmetricKeyDetails?.modulusLength??0)<2048)throw Error('Invalid runtime service identity');
 let cached=null,until=0,pending=null;
 return async()=>{
  if(cached&&now()<until)return cached;
  if(!pending)pending=(async()=>{const t=now();const b64=v=>Buffer.from(JSON.stringify(v)).toString('base64url');const h=b64({alg:'RS256',typ:'JWT',kid:serviceAccount.private_key_id});const p=b64({iss:WRITER,scope:'https://www.googleapis.com/auth/datastore',aud:OAUTH,iat:t,exp:t+300});const input=h+'.'+p;const jwt=input+'.'+sign('RSA-SHA256',Buffer.from(input,'ascii'),key).toString('base64url');
   const reply=await fixedRequest(fetcher,OAUTH,{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({grant_type:'urn:ietf:params:oauth:grant-type:jwt-bearer',assertion:jwt})},32768);
   if(typeof reply.data?.access_token!=='string'||!/^[A-Za-z0-9._~-]{20,4096}$/.test(reply.data.access_token)||reply.data.token_type!=='Bearer'||!finite(reply.data.expires_in)||reply.data.expires_in<60||reply.data.expires_in>3600)throw Error('Runtime token unavailable');
   cached=reply.data.access_token;until=now()+reply.data.expires_in-30;return cached;
  })().finally(()=>{pending=null});return pending;
 }
}
export function createRuntimeRestAdapter({accessToken,fetcher=fetch}={}){
 if(typeof accessToken!=='function')throw Error('Trusted runtime token required');
 async function request(url,body,token){return fixedRequest(fetcher,url,{...(body===undefined?{}:{method:'POST',body:JSON.stringify(body),headers:{'Content-Type':'application/json',Authorization:'Bearer '+token}}),...(body===undefined?{headers:{Authorization:'Bearer '+token}}:{})})}
 const fs={
  doc:(_db,...parts)=>documentRef(...parts),
  serverTimestamp:()=>STAMP,
  async getDocFromServer(ref){checkRef(ref);const reply=await request('https://firestore.googleapis.com/v1/'+ref,undefined,await accessToken());return snapshot(ref,reply.missing?null:reply.data)},
  async runTransaction(_db,fn){
   const token=await accessToken(),started=await request(URL+':beginTransaction',{options:{readWrite:{}}},token),transaction=started.data?.transaction;
   if(typeof transaction!=='string'||! /^[A-Za-z0-9+/_=-]{4,2048}$/.test(transaction))throw Error('Runtime transaction unavailable');
   const writes=[],seen=new Map();let beganWrites=false,finished=false;
   const rollback=async()=>{try{await request(URL+':rollback',{transaction},token)}catch{/* lock expires; no retry or uncertain write */}};
   const tx={
    async get(ref){checkRef(ref);if(beganWrites)throw Error('Runtime reads must precede writes');const reply=await request(URL+':batchGet',{documents:[ref],transaction},token);const rows=reply.data;if(!Array.isArray(rows)||rows.length!==1)throw Error('Invalid runtime document response');const row=rows[0];if(!isRecord(row)||row.missing!==ref&&row.found?.name!==ref||row.missing!==undefined&&row.found!==undefined)throw Error('Invalid runtime document response');const snap=snapshot(ref,row.missing===ref?null:row.found);seen.set(ref,snap.exists());return snap},
    set(ref,value){checkRef(ref);beganWrites=true;if(writes.length>=8||writes.some(w=>w.update?.name===ref||w.delete===ref))throw Error('Invalid runtime writes');writes.push(encodeWrite(ref,value,seen.get(ref)))},
    delete(ref){checkRef(ref);beganWrites=true;if(writes.length>=8||writes.some(w=>w.update?.name===ref||w.delete===ref))throw Error('Invalid runtime writes');writes.push({delete:ref})}
   };
   try{const result=await fn(tx);if(writes.length){const committed=await request(URL+':commit',{transaction,writes},token);if(!Array.isArray(committed.data?.writeResults)||committed.data.writeResults.length!==writes.length)throw Error('Runtime commit could not be verified')}else await rollback();finished=true;return result}finally{if(!finished)await rollback()}
  }
 };
 return {db:{},fs};
}
export function createRuntimeRestStore({accessToken,fetcher=fetch,allowCapabilityV2=false}={}){
 const adapter=createRuntimeRestAdapter({accessToken,fetcher});
 const store=createFirestoreReviewStore({...adapter,allowCapabilityV2});
 return {...store,async consumeNonce(owner,nonce,now,expiresAt){
  if(!SAFE_ID.test(owner)||! /^[a-f0-9]{32}$/.test(nonce)||!finite(now)||!finite(expiresAt)||expiresAt<now||expiresAt>now+60)throw Error('Invalid replay record');
  const ref=adapter.fs.doc(adapter.db,'lowcodeOwners',owner,'serviceReplay','orbis');
  return adapter.fs.runTransaction(adapter.db,async tx=>{const snap=await tx.get(ref),row=snap.exists()?snap.data():{entries:[]};
   if(!isRecord(row)||Object.keys(row).length!==1||!Array.isArray(row.entries)||row.entries.length>256||!row.entries.every(e=>isRecord(e)&&Object.keys(e).length===2&&/^[a-f0-9]{32}$/.test(e.nonce)&&finite(e.expiresAt)))throw Error('Invalid replay record');
   const entries=row.entries.filter(e=>e.expiresAt>=now);if(entries.some(e=>e.nonce===nonce)||entries.length>=256)throw Error('Replay rejected');entries.push({nonce,expiresAt});tx.set(ref,{entries});return true;
  });
 }};
}
