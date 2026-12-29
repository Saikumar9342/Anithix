import test from "node:test";
import assert from "node:assert/strict";
import {createVault,createVaultFromServerEnv,MAX_SECRET_BYTES,validateVaultContext,validateVaultEnvelope,VaultError} from "./vault-crypto.mjs";
import {createVaultService,VaultConflict} from "./vault-service.mjs";

const demo=Buffer.from("synthetic-test-value-not-a-real-key");
const oldKey=Buffer.alloc(32,11),newKey=Buffer.alloc(32,22);
const scope=Object.freeze({ownerUid:"test-owner",projectId:"orbis",environment:"production",secretName:"TEST_PROVIDER_KEY"});
const target=Object.freeze({projectId:scope.projectId,environment:scope.environment,secretName:scope.secretName});
const v1=()=>createVault({activeKeyVersion:"v1",keys:{v1:oldKey}});
const v2=()=>createVault({activeKeyVersion:"v2",keys:{v1:oldKey,v2:newKey}});
const generic=error=>error instanceof VaultError&&error.message==="Vault operation unavailable"&&error.code==="VAULT_UNAVAILABLE"&&!error.cause;
const flip=s=>{const b=Buffer.from(s,"base64url");b[0]^=1;return b.toString("base64url")};

test("AES-256-GCM round trip: ciphertext, 96-bit nonce, 128-bit tag, exact envelope only",()=>{
 const vault=v1(),envelope=vault.seal(scope,demo);
 assert.deepEqual(Object.keys(envelope),["schemaVersion","keyVersion","nonce","ciphertext","tag"]);
 assert.equal(envelope.schemaVersion,1);assert.equal(envelope.keyVersion,"v1");
 assert.equal(Buffer.from(envelope.nonce,"base64url").length,12);assert.equal(Buffer.from(envelope.tag,"base64url").length,16);
 assert.notEqual(Buffer.from(envelope.ciphertext,"base64url").toString("utf8"),demo.toString());
 assert(!JSON.stringify(envelope).includes(demo.toString()));
 const opened=vault.open(scope,envelope);try{assert.deepEqual(opened,demo)}finally{opened.fill(0)}
 assert(Object.isFrozen(envelope));assert.deepEqual(validateVaultEnvelope(envelope),envelope);
});

test("independent cryptographically random nonces for repeated writes and rotation",()=>{
 const vault=v1(),seen=new Set();for(let i=0;i<512;i++){const e=vault.seal(scope,demo);assert(!seen.has(e.nonce));seen.add(e.nonce)}
 const original=vault.seal(scope,demo),rotated=v2().rotate(scope,original);assert.notEqual(original.nonce,rotated.nonce);assert.notEqual(original.ciphertext,rotated.ciphertext);
});

test("AAD binds owner, product, environment, name and key version against replay",()=>{
 const old=v1(),env=old.seal(scope,demo);
 for(const changed of [{...scope,ownerUid:"other-owner"},{...scope,projectId:"atom"},{...scope,environment:"staging"},{...scope,secretName:"OTHER_KEY"}])assert.throws(()=>old.open(changed,env),generic);
 // Identical raw keys under another version still cannot authenticate a relabeled envelope.
 const aliases=createVault({activeKeyVersion:"v2",keys:{v1:oldKey,v2:oldKey}});
 assert.throws(()=>aliases.open(scope,{...env,keyVersion:"v2"}),generic);
});

test("ciphertext, tag and nonce tamper, wrong key and missing version all fail closed",()=>{
 const vault=v1(),envelope=vault.seal(scope,demo);
 for(const field of ["ciphertext","tag","nonce"])assert.throws(()=>vault.open(scope,{...envelope,[field]:flip(envelope[field])}),generic);
 assert.throws(()=>createVault({activeKeyVersion:"v1",keys:{v1:newKey}}).open(scope,envelope),generic);
 assert.throws(()=>createVault({activeKeyVersion:"v2",keys:{v2:newKey}}).open(scope,envelope),generic);
});

test("strict exact canonical envelopes reject mutation, unknown schema/fields, malformed or oversized data",()=>{
 const e=v1().seal(scope,demo);
 for(const bad of [null,[],{...e,extra:"forbidden"},{...e,schemaVersion:2},{...e,keyVersion:"wrong"},{...e,nonce:e.nonce+"="},{...e,tag:"AA"},{...e,ciphertext:""},{...e,ciphertext:"A".repeat(MAX_SECRET_BYTES*2)},{...e,nonce:"!!!!"},{...e,tag:"A".repeat(21)+"B"}])assert.throws(()=>validateVaultEnvelope(bad),generic);
 assert.throws(()=>validateVaultEnvelope(Object.create(e)),generic);
});

test("scope and byte bounds reject ambiguous IDs, path traversal, unknown projects and plaintext strings",()=>{
 const vault=v1();
 for(const bad of [{...scope,ownerUid:"../owner"},{...scope,projectId:"unknown"},{...scope,environment:"prod"},{...scope,secretName:"../KEY"},{...scope,extra:true}])assert.throws(()=>validateVaultContext(bad),generic);
 for(const bad of ["plaintext string",Buffer.alloc(0),Buffer.alloc(MAX_SECRET_BYTES+1),null])assert.throws(()=>vault.seal(scope,bad),generic);
 const max=Buffer.alloc(MAX_SECRET_BYTES,7),e=vault.seal(scope,max),opened=vault.open(scope,e);try{assert.deepEqual(opened,max)}finally{opened.fill(0)}
});

test("protected environment key ring requires canonical 32-byte keys, configured active version and no key echo",()=>{
 const env={ANITHIX_VAULT_ACTIVE_KEY_VERSION:"v1",ANITHIX_VAULT_KEYRING:JSON.stringify({v1:oldKey.toString("base64url")})};
 const vault=createVaultFromServerEnv(env),opened=vault.open(scope,vault.seal(scope,demo));try{assert.deepEqual(opened,demo)}finally{opened.fill(0)}
 for(const bad of [{},{...env,ANITHIX_VAULT_ACTIVE_KEY_VERSION:"v2"},{...env,ANITHIX_VAULT_KEYRING:"not-json-sensitive"},{...env,ANITHIX_VAULT_KEYRING:JSON.stringify({v1:"AA"})},{...env,ANITHIX_VAULT_KEYRING:JSON.stringify({v1:oldKey.toString("base64url")+"="})}])assert.throws(()=>createVaultFromServerEnv(bad),generic);
 assert.throws(()=>createVault({activeKeyVersion:"v1",keys:{v1:Buffer.alloc(31)}}),generic);
 assert.deepEqual(Object.keys(vault),["activeKeyVersion","seal","open","rotate"]);
});

test("rotation reads old version, reencrypts under new version, authenticates already-current records",()=>{
 const original=v1().seal(scope,demo),vault=v2(),rotated=vault.rotate(scope,original);
 assert.equal(rotated.keyVersion,"v2");const opened=vault.open(scope,rotated);try{assert.deepEqual(opened,demo)}finally{opened.fill(0)}
 assert.deepEqual(vault.rotate(scope,rotated),rotated);
 assert.throws(()=>vault.rotate(scope,{...rotated,tag:flip(rotated.tag)}),generic);
 assert.throws(()=>v1().open(scope,rotated),generic);
});

function memoryStore(){
 const rows=new Map();const key=s=>JSON.stringify(s);let gets=0,writes=0;
 return {
  rows,stats:()=>({gets,writes}),
  async get(s){gets++;return rows.get(key(s))??null},
  async compareAndSwap(s,expected,record){writes++;const old=rows.get(key(s));if((old?.revision??0)!==expected)return false;rows.set(key(s),record);return true}
 }
}
const validActor=Object.freeze({uid:"test-owner",owner:true,provider:"google.com",emailVerified:true,fresh:true,projects:["orbis"]});
const auth=async token=>token==="fixture-authorized"?validActor:null;
const request=(extra={})=>({token:"fixture-authorized",target,...extra});

test("owner-authorized writes persist only authenticated ciphertext, and metadata never returns value/envelope",async()=>{
 const store=memoryStore(),service=createVaultService({vault:v1(),verifyOwner:auth,store});
 assert.deepEqual(await service.getMetadata(request()),{...target,exists:false,revision:0,keyVersion:null});
 const result=await service.putSecret(request({expectedRevision:0,value:demo}));
 assert.deepEqual(result,{...target,exists:true,revision:1,keyVersion:"v1"});
 assert.deepEqual(await service.getMetadata(request()),result);
 const record=[...store.rows.values()][0];assert.deepEqual(Object.keys(record),["revision","envelope"]);
 assert(!JSON.stringify(record).includes(demo.toString()));assert(!JSON.stringify(result).includes(demo.toString()));
 assert.deepEqual(Object.keys(service),["getMetadata","putSecret","rotateSecret"]);
 const opened=v1().open(scope,record.envelope);try{assert.deepEqual(opened,demo)}finally{opened.fill(0)}
});

test("unauthenticated/unverified/non-owner/stale/project-denied/forged-UID requests never access store",async()=>{
 const store=memoryStore();
 for(const actor of [null,{...validActor,owner:false},{...validActor,provider:"password"},{...validActor,emailVerified:false},{...validActor,fresh:false},{...validActor,projects:["atom"]},{...validActor,uid:"../owner"}]){
  const service=createVaultService({vault:v1(),verifyOwner:async()=>actor,store});
  await assert.rejects(service.putSecret(request({expectedRevision:0,value:demo})),generic);
  await assert.rejects(service.getMetadata(request()),generic);
 }
 const service=createVaultService({vault:v1(),verifyOwner:auth,store});
 await assert.rejects(service.putSecret({token:"invalid",target,expectedRevision:0,value:demo}),generic);
 await assert.rejects(service.putSecret(request({target:{...target,ownerUid:"forged"},expectedRevision:0,value:demo})),generic);
 assert.deepEqual(store.stats(),{gets:0,writes:0});
});

test("separate verified owner cannot read another owner's record, even with same product/name",async()=>{
 const store=memoryStore(),service=createVaultService({vault:v1(),verifyOwner:auth,store});
 await service.putSecret(request({expectedRevision:0,value:demo}));
 const other=createVaultService({vault:v1(),verifyOwner:async()=>({...validActor,uid:"another-owner"}),store});
 const result=await other.getMetadata(request());assert.equal(result.exists,false);assert.equal(result.revision,0);
});

test("write revision CAS rejects stale and concurrent updates; rotation is atomic",async()=>{
 const store=memoryStore(),service=createVaultService({vault:v1(),verifyOwner:auth,store});
 const first=await service.putSecret(request({expectedRevision:0,value:demo}));assert.equal(first.revision,1);
 await assert.rejects(service.putSecret(request({expectedRevision:0,value:demo})),VaultConflict);
 const outcomes=await Promise.allSettled([service.putSecret(request({expectedRevision:1,value:demo})),service.putSecret(request({expectedRevision:1,value:demo}))]);
 assert.equal(outcomes.filter(r=>r.status==="fulfilled").length,1);assert.equal(outcomes.filter(r=>r.status==="rejected"&&r.reason instanceof VaultConflict).length,1);
 const rotatedService=createVaultService({vault:v2(),verifyOwner:auth,store});
 const rotated=await rotatedService.rotateSecret(request({expectedRevision:2}));assert.equal(rotated.revision,3);assert.equal(rotated.keyVersion,"v2");
 const repeated=await rotatedService.rotateSecret(request({expectedRevision:3}));assert.deepEqual(repeated,rotated);
 await assert.rejects(rotatedService.rotateSecret(request({expectedRevision:2})),VaultConflict);
});

test("verifier/storage exceptions and malformed storage fail closed without echoing nested plaintext",async()=>{
 const leak="synthetic-sensitive-string";const failingVerify=createVaultService({vault:v1(),verifyOwner:async()=>{throw Error(leak)},store:memoryStore()});
 await assert.rejects(failingVerify.getMetadata(request()),e=>generic(e)&&!e.message.includes(leak));
 const failingStore={get:async()=>({revision:1,envelope:{value:leak}}),compareAndSwap:async()=>{throw Error(leak)}};
 const service=createVaultService({vault:v1(),verifyOwner:auth,store:failingStore});
 await assert.rejects(service.getMetadata(request()),e=>generic(e)&&!e.message.includes(leak));
 const writeStore={get:async()=>null,compareAndSwap:async()=>{throw Error(leak)}};
 const writer=createVaultService({vault:v1(),verifyOwner:auth,store:writeStore});
 await assert.rejects(writer.putSecret(request({expectedRevision:0,value:demo})),e=>generic(e)&&!e.message.includes(leak));
});

test("service validates even injected crypto payloads and will not persist invalid envelopes",async()=>{
 const store=memoryStore(),fake={seal:()=>({value:"synthetic-plaintext"}),rotate:()=>({value:"synthetic-plaintext"})};
 const service=createVaultService({vault:fake,verifyOwner:auth,store});
 await assert.rejects(service.putSecret(request({expectedRevision:0,value:demo})),generic);assert.equal(store.stats().writes,0);assert.equal(store.rows.size,0);
});

test("revision exhaustion fails closed without unsafe integer writes",async()=>{
 const record={revision:Number.MAX_SAFE_INTEGER,envelope:v1().seal(scope,demo)};let writes=0;const store={get:async()=>record,compareAndSwap:async()=>{writes++;return true}};
 const service=createVaultService({vault:v1(),verifyOwner:auth,store});
 await assert.rejects(service.putSecret(request({expectedRevision:Number.MAX_SAFE_INTEGER,value:demo})),generic);assert.equal(writes,0);
});
