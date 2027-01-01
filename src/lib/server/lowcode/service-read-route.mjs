import {createHash,createHmac,timingSafeEqual} from 'node:crypto';
import {SAFE_ID,isRecord} from './google-json.mjs';
const sec=()=>Math.floor(Date.now()/1000);
const response=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
const fail=status=>response({error:'Private runtime unavailable'},status);
function parseBinding(value){if(!isRecord(value)||Object.keys(value).length!==4||value.product!=='orbis'||!['owner','tenant','subject'].every(k=>typeof value[k]==='string'&&SAFE_ID.test(value[k])))throw Error('Invalid runtime service binding');return {product:'orbis',owner:value.owner,tenant:value.tenant,subject:value.subject}}
function parseKey(secret){if(typeof secret!=='string'||! /^[A-Za-z0-9_-]{43}$/.test(secret))throw Error('Invalid runtime service key');const key=Buffer.from(secret,'base64url');if(key.length!==32||key.toString('base64url')!==secret)throw Error('Invalid runtime service key');return key}
async function bytes(request){if(!/^application\/json(?:\s*;|$)/i.test(request.headers.get('content-type')||''))throw Error('JSON required');const reader=request.body?.getReader();if(!reader)throw Error('Missing request');let length=0;const parts=[];try{for(;;){const {done,value}=await reader.read();if(done)break;length+=value.byteLength;if(length>2048)throw Error('Too large');parts.push(value)}}finally{await reader.cancel().catch(()=>{})}return Buffer.concat(parts)}
export function createRuntimeServiceReadRoute({enabled=()=>false,binding,secret,store,now=sec}={}){
 let expected,key;try{expected=JSON.stringify(parseBinding(binding));key=parseKey(secret)}catch{/* Disabled until a valid binding and key are provisioned */}
 return async req=>{
  if(!enabled()||!key||!store)return fail(503);
  if(req.method!=='POST')return fail(405);
  try{
   const t=req.headers.get('x-anithix-service-timestamp'),nonce=req.headers.get('x-anithix-service-nonce'),sig=req.headers.get('x-anithix-service-signature'),clock=now();
   if(!/^[1-9]\d{0,10}$/.test(t||'')||!Number.isSafeInteger(Number(t))||Math.abs(clock-Number(t))>30||!/^[a-f0-9]{32}$/.test(nonce||'')||!/^[a-f0-9]{64}$/.test(sig||''))return fail(401);
   const body=await bytes(req),hash=createHash('sha256').update(body).digest('hex'),mac=createHmac('sha256',key).update(t+'.'+nonce+'.'+hash).digest();
   if(!timingSafeEqual(mac,Buffer.from(sig,'hex')))return fail(401);
   const text=new TextDecoder('utf-8',{fatal:true}).decode(body);if(text!==expected)return fail(403);
   const owner=JSON.parse(expected).owner;
   const current=now();if(Math.abs(current-Number(t))>30)return fail(401);
   // Must durably consume the exact nonce before reading; no fallback in memory.
   if(await store.consumeNonce(owner,nonce,current,Number(t)+30)!==true)return fail(401);
   return response(await store.readPublished(owner));
  }catch{return fail(400)}
 };
}
