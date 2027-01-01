// Typed Orbis-only theme messages. Validation uses each installed design-token adapter.
export const THEME_CAPABILITY="ANITHIX_THEME_PREVIEW_CAPABILITY";
export const THEME_CONFIG="ANITHIX_THEME_PREVIEW_CONFIG";
export const THEME_APPLIED="ANITHIX_THEME_PREVIEW_APPLIED";
const STUDIO="https://studio.anithix.com",ORBIS="https://orbis.anithix.com";
const NONCE=/^[0-9a-f]{32}$/;
const fields=["type","schemaVersion","nonce","productId"];
const exact=(v,keys)=>v!==null&&typeof v==="object"&&!Array.isArray(v)&&[Object.prototype,null].includes(Object.getPrototypeOf(v))&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
const base=(type,nonce)=>({type,schemaVersion:1,nonce,productId:"orbis"});
const validId=id=>Number.isSafeInteger(id)&&id>0;
const validRevision=rev=>Number.isSafeInteger(rev)&&rev>=0;
function validBase(v,type,nonce,extra=[]){return exact(v,[...fields,...extra])&&v.type===type&&v.schemaVersion===1&&v.productId==="orbis"&&NONCE.test(nonce??"")&&v.nonce===nonce}
export function themeCapability(nonce){if(!NONCE.test(nonce??""))throw Error("Invalid nonce");return base(THEME_CAPABILITY,nonce)}
export function readThemeCapability(event,frame,nonce){return Boolean(frame&&event.source===frame&&event.origin===ORBIS&&validBase(event.data,THEME_CAPABILITY,nonce))}
export function themeConfig(nonce,requestId,baseRevision,design,validate){
 if(!NONCE.test(nonce??"")||!validId(requestId)||!validRevision(baseRevision))throw Error("Invalid theme request");
 return {...base(THEME_CONFIG,nonce),requestId,baseRevision,design:design===null?null:validate(design)};
}
export function readThemeConfig(event,{parent,nonce,lastRequest=0,validate}){
 if(!parent||event.source!==parent||event.origin!==STUDIO)return null;
 const v=event.data;
 if(!validBase(v,THEME_CONFIG,nonce,["requestId","baseRevision","design"])||!validId(v.requestId)||v.requestId<=lastRequest||!validRevision(v.baseRevision))return null;
 try{return Object.freeze({requestId:v.requestId,baseRevision:v.baseRevision,design:v.design===null?null:validate(v.design)})}catch{return null}
}
export function themeApplied(nonce,request){if(!NONCE.test(nonce??"")||!validId(request.requestId)||!validRevision(request.baseRevision))throw Error("Invalid theme acknowledgement");return {...base(THEME_APPLIED,nonce),requestId:request.requestId,baseRevision:request.baseRevision};}
export function readThemeApplied(event,frame,nonce,pending){
 const v=event.data;return Boolean(frame&&event.source===frame&&event.origin===ORBIS&&pending&&validBase(v,THEME_APPLIED,nonce,["requestId","baseRevision"])&&v.requestId===pending.requestId&&v.baseRevision===pending.baseRevision);
}