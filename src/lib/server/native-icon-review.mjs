import {inflateSync} from 'node:zlib';
import {readBoundedJson} from './lowcode/review-route.mjs';
import {validateCollectionIconPng} from '../design-contract/collection-icon.mjs';
const reply=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
function validateRaster(iconPng){
 const checked=validateCollectionIconPng(iconPng),bytes=Buffer.from(checked.slice('data:image/png;base64,'.length),'base64'),channels=bytes[25]===2?3:4,expected=(128*channels+1)*128,parts=[];
 for(let pos=8;pos<bytes.length;){const len=bytes.readUInt32BE(pos),type=bytes.toString('ascii',pos+4,pos+8);if(type==='IDAT')parts.push(bytes.subarray(pos+8,pos+8+len));pos+=12+len;}
 const raster=inflateSync(Buffer.concat(parts),{maxOutputLength:expected});if(raster.length!==expected)throw Error('Malformed image data');
 for(let i=0;i<expected;i+=128*channels+1)if(raster[i]>4)throw Error('Invalid image filter');return checked;
}
/** No persistence, external model, arbitrary user ID or URLs. The trusted
 * reviewer/verifier are intentionally unprovisioned in the deployable route. */
export function createNativeIconReviewRoute({enabled=()=>false,verifyOwner,reviewIcon}={}){
 return async req=>{
  if(!enabled()||!verifyOwner)return reply({error:'Private icon review unavailable'},503);
  if(req.method!=='POST')return reply({error:'POST required'},405);
  const auth=req.headers.get('authorization')||'';
  if(auth.length>16384||!/^Bearer [\w-]+\.[\w-]+\.[\w-]+$/.test(auth))return reply({error:'Owner authentication required'},401);
  let identity;try{identity=await verifyOwner(auth.slice(7))}catch{return reply({error:'Owner authentication required'},401)}
  if(identity?.owner!==true||identity?.fresh!==true||identity?.mfa!==true||typeof identity.uid!=='string')return reply({error:'Verified multifactor owner required'},403);
  try{
   const body=await readBoundedJson(req,25000);if(!body||Object.keys(body).length!==1||!Object.hasOwn(body,'iconPng'))throw Error('Invalid image review request');
   const iconPng=validateRaster(body.iconPng);
   // The actual trusted semantic reviewer is mandatory. No format-only or client attestation acceptance.
   if(!reviewIcon)return reply({reviewStatus:'pending-semantic-review',publishable:false},202);
   let decision;try{decision=await reviewIcon({uid:identity.uid,iconPng})}catch{return reply({reviewStatus:'pending-semantic-review',publishable:false},202)}
   if(decision==='approved-app-icon')return reply({reviewStatus:'semantic-approved',publishable:false});
   if(decision==='rejected-not-app-icon')return reply({reviewStatus:'rejected',publishable:false},422);
   return reply({reviewStatus:'pending-semantic-review',publishable:false},202);
  }catch{return reply({error:'Invalid compact icon payload'},400)}
 }
}
