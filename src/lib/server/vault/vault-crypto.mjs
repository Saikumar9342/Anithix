/**
 * SERVER ONLY. No API route imports this candidate yet.
 * Node crypto is deliberately used, not a browser crypto/storage API.
 */
import {createCipheriv,createDecipheriv,randomBytes} from "node:crypto";
if(typeof window!=="undefined")throw new Error("Server-only module");

export const VAULT_SCHEMA_VERSION=1;
export const MAX_SECRET_BYTES=16*1024;
export const VAULT_PROJECTS=Object.freeze(["atom","orbis","graviton","lumen","forge","univault","pulse"]);
export const VAULT_ENVIRONMENTS=Object.freeze(["development","staging","production"]);
const UID=/^[A-Za-z0-9_-]{1,128}$/;
const NAME=/^[A-Z][A-Z0-9_]{0,63}$/;
const VERSION=/^v[1-9][0-9]{0,5}$/;
const B64=/^[A-Za-z0-9_-]+$/;
const CONTEXT_KEYS=["ownerUid","projectId","environment","secretName"];
const ENVELOPE_KEYS=["schemaVersion","keyVersion","nonce","ciphertext","tag"];

export class VaultError extends Error{
 constructor(){super("Vault operation unavailable");this.name="VaultError";this.code="VAULT_UNAVAILABLE";}
}
const reject=()=>{throw new VaultError()};
function exactObject(value,keys){
 if(value===null||typeof value!=="object"||Array.isArray(value))return false;
 const prototype=Object.getPrototypeOf(value);
 return (prototype===Object.prototype||prototype===null)&&Object.keys(value).length===keys.length&&keys.every(k=>Object.hasOwn(value,k));
}
export function validateVaultContext(context){
 try{
  if(!exactObject(context,CONTEXT_KEYS)||typeof context.ownerUid!=="string"||!UID.test(context.ownerUid)||
    !VAULT_PROJECTS.includes(context.projectId)||!VAULT_ENVIRONMENTS.includes(context.environment)||
    typeof context.secretName!=="string"||!NAME.test(context.secretName))reject();
  return Object.freeze({ownerUid:context.ownerUid,projectId:context.projectId,environment:context.environment,secretName:context.secretName});
 }catch{reject()}
}
function version(value){if(typeof value!=="string"||!VERSION.test(value))reject();return value}
function canonicalBytes(value,min,max){
 if(typeof value!=="string"||value.length>Math.ceil(max*4/3)||!B64.test(value))reject();
 const bytes=Buffer.from(value,"base64url");
 if(bytes.length<min||bytes.length>max||bytes.toString("base64url")!==value)reject();
 return bytes;
}
export function validateVaultEnvelope(envelope){
 try{
  if(!exactObject(envelope,ENVELOPE_KEYS)||envelope.schemaVersion!==VAULT_SCHEMA_VERSION)reject();
  version(envelope.keyVersion);
  canonicalBytes(envelope.nonce,12,12);
  canonicalBytes(envelope.tag,16,16);
  canonicalBytes(envelope.ciphertext,1,MAX_SECRET_BYTES);
  return Object.freeze({schemaVersion:VAULT_SCHEMA_VERSION,keyVersion:envelope.keyVersion,nonce:envelope.nonce,ciphertext:envelope.ciphertext,tag:envelope.tag});
 }catch{reject()}
}
function aad(scope,keyVersion){
 // Canonical tuple with domain separation prevents ambiguity and cross-context replay.
 return Buffer.from(JSON.stringify(["anithix.studio.secret",VAULT_SCHEMA_VERSION,scope.ownerUid,scope.projectId,scope.environment,scope.secretName,keyVersion]),"utf8");
}
function validatePlain(value){
 if(!(value instanceof Uint8Array)||value.byteLength<1||value.byteLength>MAX_SECRET_BYTES)reject();
 return Buffer.from(value);
}

/** Construct a process-local immutable key ring. Keys are never returned or logged. */
export function createVault({activeKeyVersion,keys}={}){
 try{
  version(activeKeyVersion);
  if(keys===null||typeof keys!=="object"||Array.isArray(keys)||![Object.prototype,null].includes(Object.getPrototypeOf(keys)))reject();
  const entries=Object.entries(keys);
  if(entries.length<1||entries.length>32)reject();
  const ring=new Map();
  for(const [id,key] of entries){version(id);if(!(key instanceof Uint8Array)||key.byteLength!==32)reject();ring.set(id,Buffer.from(key));}
  if(!ring.has(activeKeyVersion))reject();
  function seal(context,value){
   let plain;
   try{
    const scope=validateVaultContext(context);
    plain=validatePlain(value);
    // 96-bit CSPRNG nonce, independently generated on every encryption.
    const nonce=randomBytes(12),cipher=createCipheriv("aes-256-gcm",ring.get(activeKeyVersion),nonce,{authTagLength:16});
    cipher.setAAD(aad(scope,activeKeyVersion));
    const encrypted=Buffer.concat([cipher.update(plain),cipher.final()]);
    return validateVaultEnvelope({schemaVersion:VAULT_SCHEMA_VERSION,keyVersion:activeKeyVersion,nonce:nonce.toString("base64url"),ciphertext:encrypted.toString("base64url"),tag:cipher.getAuthTag().toString("base64url")});
   }catch{reject()}finally{plain?.fill(0)}
  }
  function open(context,envelope){
   let partial;
   try{
    const scope=validateVaultContext(context),e=validateVaultEnvelope(envelope),key=ring.get(e.keyVersion);
    if(!key)reject();
    const decipher=createDecipheriv("aes-256-gcm",key,canonicalBytes(e.nonce,12,12),{authTagLength:16});
    decipher.setAAD(aad(scope,e.keyVersion));
    decipher.setAuthTag(canonicalBytes(e.tag,16,16));
    partial=decipher.update(canonicalBytes(e.ciphertext,1,MAX_SECRET_BYTES));
    const final=decipher.final(); // Authentication must succeed before bytes leave this function.
    try{return Buffer.concat([partial,final])}finally{final.fill(0)}
   }catch{reject()}finally{partial?.fill(0)}
  }
  function rotate(context,envelope){
   let plain;
   try{
    const e=validateVaultEnvelope(envelope);
    plain=open(context,e); // Authenticate even when already on the active version.
    return e.keyVersion===activeKeyVersion?e:seal(context,plain);
   }catch{reject()}finally{plain?.fill(0)}
  }
  return Object.freeze({activeKeyVersion,seal,open,rotate});
 }catch{reject()}
}

/**
 * Call only in trusted server bootstrap, with protected host environment.
 * ANITHIX_VAULT_KEYRING is a JSON object of version -> canonical base64url 32-byte keys.
 * ANITHIX_VAULT_ACTIVE_KEY_VERSION is a version such as v1.
 * Never prefix these with NEXT_PUBLIC or ship them in a file/response.
 */
export function createVaultFromServerEnv(env){
 const decoded=Object.create(null);
 try{
  if(!env||typeof env.ANITHIX_VAULT_KEYRING!=="string"||env.ANITHIX_VAULT_KEYRING.length>4096)reject();
  const raw=JSON.parse(env.ANITHIX_VAULT_KEYRING);
  if(!raw||Array.isArray(raw)||typeof raw!=="object")reject();
  for(const [id,key] of Object.entries(raw)){version(id);decoded[id]=canonicalBytes(key,32,32)}
  return createVault({activeKeyVersion:env.ANITHIX_VAULT_ACTIVE_KEY_VERSION,keys:decoded})
 }catch{reject()}finally{for(const key of Object.values(decoded))key.fill(0)}
}
