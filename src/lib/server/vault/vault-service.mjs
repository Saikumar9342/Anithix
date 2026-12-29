/**
 * SERVER ONLY, deliberately not mounted as an HTTP endpoint.
 * Caller injects a real server token/owner verifier and transactional ciphertext store.
 * No plaintext-returning method exists on this owner-facing service.
 */
import {VaultError,MAX_SECRET_BYTES,VAULT_PROJECTS,validateVaultContext,validateVaultEnvelope} from "./vault-crypto.mjs";
if(typeof window!=="undefined")throw new Error("Server-only module");

export class VaultConflict extends Error{
 constructor(){super("Vault record changed; reload metadata");this.name="VaultConflict";this.code="VAULT_CONFLICT";}
}
const reject=()=>{throw new VaultError()};
const exact=(o,keys)=>o!==null&&typeof o==="object"&&!Array.isArray(o)&&[Object.prototype,null].includes(Object.getPrototypeOf(o))&&Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k));
const revision=(n)=>{if(!Number.isSafeInteger(n)||n<0||n>Number.MAX_SAFE_INTEGER)reject();return n};
const nextRevision=n=>{revision(n);if(n===Number.MAX_SAFE_INTEGER)reject();return n+1};
const tokenValid=t=>typeof t==="string"&&t.length>=1&&t.length<=8192&&!/\s/.test(t);
const metadata=(scope,record)=>Object.freeze({projectId:scope.projectId,environment:scope.environment,secretName:scope.secretName,exists:record!==null,revision:record?.revision??0,keyVersion:record?.envelope.keyVersion??null});
function validatedRecord(record){
 if(record===null)return null;
 if(!exact(record,["revision","envelope"])||revision(record.revision)<1)reject();
 return Object.freeze({revision:record.revision,envelope:validateVaultEnvelope(record.envelope)})
}

/**
 * verifyOwner(token): SERVER verified Firebase ID token (issuer/audience/expiry,
 * revocation, provider google.com, verified email, fresh reauth, active owner record)
 * -> {uid,owner:true,provider:"google.com",emailVerified:true,fresh:true,projects:[...]}.
 * The adapter must not trust client claims. This module independently rejects absent
 * or false assertions and derives owner UID exclusively from that result.
 *
 * store.get(scope) -> null or {revision,envelope}; transactional CAS:
 * store.compareAndSwap(scope,expectedRevision,{revision,envelope}) -> true/false.
 * Scope is validated, includes owner UID; adapter must use server-only Firestore.
 */
export function createVaultService({vault,verifyOwner,store}={}){
 if(typeof vault?.seal!=="function"||typeof vault?.rotate!=="function"||typeof verifyOwner!=="function"||typeof store?.get!=="function"||typeof store?.compareAndSwap!=="function")reject();
 async function scopeFor(token,target){
  if(!tokenValid(token)||!exact(target,["projectId","environment","secretName"]))reject();
  const actor=await verifyOwner(token);
  if(!actor||actor.owner!==true||actor.provider!=="google.com"||actor.emailVerified!==true||actor.fresh!==true||
    !Array.isArray(actor.projects)||!actor.projects.every(p=>VAULT_PROJECTS.includes(p))||!actor.projects.includes(target.projectId))reject();
  return validateVaultContext({ownerUid:actor.uid,projectId:target.projectId,environment:target.environment,secretName:target.secretName});
 }
 async function guarded(fn){try{return await fn()}catch(error){if(error instanceof VaultConflict)throw new VaultConflict();reject()}}
 async function getMetadata({token,target}={}){
  return guarded(async()=>{const scope=await scopeFor(token,target);return metadata(scope,validatedRecord(await store.get(scope)))});
 }
 async function putSecret({token,target,expectedRevision,value}={}){
  return guarded(async()=>{
   const scope=await scopeFor(token,target),prior=revision(expectedRevision);
   if(!(value instanceof Uint8Array)||value.byteLength<1||value.byteLength>MAX_SECRET_BYTES)reject();
   const current=validatedRecord(await store.get(scope));
   if((current?.revision??0)!==prior)throw new VaultConflict();
   const record=Object.freeze({revision:nextRevision(prior),envelope:validateVaultEnvelope(vault.seal(scope,value))});
   const written=await store.compareAndSwap(scope,prior,record);
   if(written===false)throw new VaultConflict();if(written!==true)reject();
   return metadata(scope,record);
  })
 }
 async function rotateSecret({token,target,expectedRevision}={}){
  return guarded(async()=>{
   const scope=await scopeFor(token,target),prior=revision(expectedRevision),current=validatedRecord(await store.get(scope));
   if(!current||current.revision!==prior)throw new VaultConflict();
   const envelope=validateVaultEnvelope(vault.rotate(scope,current.envelope));
   if(envelope.keyVersion===current.envelope.keyVersion)return metadata(scope,current);
   const record=Object.freeze({revision:nextRevision(prior),envelope});
   const written=await store.compareAndSwap(scope,prior,record);
   if(written===false)throw new VaultConflict();if(written!==true)reject();
   return metadata(scope,record);
  })
 }
 return Object.freeze({getMetadata,putSecret,rotateSecret});
}
