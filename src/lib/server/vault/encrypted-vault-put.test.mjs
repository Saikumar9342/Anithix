import test,{before} from "node:test";
import assert from "node:assert/strict";
import {webcrypto} from "node:crypto";
import {createVault,MAX_SECRET_BYTES} from "./vault-crypto.mjs";
import {VaultConflict} from "./vault-service.mjs";
import {createEncryptedVaultPut,derivePublicDescriptor} from "./encrypted-vault-put.mjs";
import {sealPrivateVaultPayload} from "../../private-payload/client.mjs";
import {
 PrivatePayloadError,PAYLOAD_VERSION,PAYLOAD_SUITE,PAYLOAD_MAX_JSON_BYTES,
 PAYLOAD_TTL_MS,PAYLOAD_FUTURE_SKEW_MS,parseCanonicalEnvelope,serializeEnvelope,
 canonicalBase64url,decodeBase64url,assertFresh,
} from "../../private-payload/contract.mjs";

const demo = new TextEncoder().encode("synthetic fixture value; never an actual credential");
const owner = "synthetic-owner";
const target = Object.freeze({projectId:"orbis",environment:"development",secretName:"TEST_KEY"});
const scope = Object.freeze({ownerUid:owner,...target});
const context = Object.freeze({...scope,expectedRevision:0});
const validActor = Object.freeze({uid:owner,owner:true,provider:"google.com",emailVerified:true,fresh:true,projects:["orbis","atom"]});
const testToken = "synthetic-token";
const auth = async token => token === testToken ? validActor : null;
const fakeVaultKey = Uint8Array.from({length:32},(_,i)=>i+1);
const bad = e => e instanceof PrivatePayloadError && e.code==="PRIVATE_PAYLOAD_REJECTED" &&
  e.message==="Private request unavailable" && e.cause===undefined && !String(e).includes("synthetic fixture");
const atRest = () => createVault({activeKeyVersion:"v1",keys:{v1:fakeVaultKey}});
const flip = s => {const b=decodeBase64url(s,1,MAX_SECRET_BYTES+16); b[0]^=1; return canonicalBase64url(b)};
const shape = body => JSON.parse(body);
const makeBody = (envelope,changes={}) => JSON.stringify({...shape(envelope),...changes});
const generate = (modulusLength=3072,extractable=false) => webcrypto.subtle.generateKey(
  {name:"RSA-OAEP",modulusLength,publicExponent:new Uint8Array([1,0,1]),hash:"SHA-256"},extractable,["encrypt","decrypt"]);
let pair, alternate, descriptor, alternateDescriptor;
before(async()=>{
 pair=await generate();alternate=await generate();
 descriptor=await derivePublicDescriptor(pair.publicKey);
 alternateDescriptor=await derivePublicDescriptor(alternate.publicKey);
});

function memoryNonceStore() {
 const entries=new Map();let calls=0,accepted=0;
 return {
  entries,stats:()=>({calls,accepted}),
  async claim({key,expiresAt}) {
   calls++;
   // Synthetic, same-process atomic operation (no await before insertion).
   // Production must use a shared, durable atomic create-if-absent.
   if(entries.has(key))return false;
   entries.set(key,expiresAt);accepted++;return true;
  }
 };
}
function memoryCipherStore() {
 const rows=new Map();let gets=0,writes=0;
 return {rows,stats:()=>({gets,writes}),
  async get(s){gets++;return rows.get(JSON.stringify(s))??null},
  async compareAndSwap(s,expected,r){writes++;const k=JSON.stringify(s),old=rows.get(k);
    if((old?.revision??0)!==expected)return false;rows.set(k,r);return true;}
 };
}
async function fixture(options={}) {
 const nonce=options.nonceStore??memoryNonceStore();
 const store=options.store??memoryCipherStore();
 const vault=options.vault??atRest();
 const receiver=await createEncryptedVaultPut({
  keys:[pair],activeKeyId:descriptor.keyId,verifyOwner:auth,nonceStore:nonce,vault,store,...options
 });
 return {receiver,nonce,store,vault};
}
const seal=(overrides={})=>sealPrivateVaultPayload({descriptor,context,value:demo,...overrides});
const request=(body,overrides={})=>({token:testToken,target,expectedRevision:0,body,...overrides});

test("end-to-end WebCrypto client → authorized server → encrypted existing vault, metadata only",async()=>{
 const {receiver,store,nonce,vault}=await fixture();
 const publicInfo=await receiver.getPublicDescriptor({token:testToken,target});
 assert.deepEqual(publicInfo,descriptor);
 assert.deepEqual(Object.keys(publicInfo),["schemaVersion","suite","keyId","spki"]);
 const body=await seal({descriptor:publicInfo});
 const encrypted=parseCanonicalEnvelope(body);
 assert.equal(encrypted.schemaVersion,PAYLOAD_VERSION);assert.equal(encrypted.suite,PAYLOAD_SUITE);
 assert.deepEqual(Object.keys(encrypted),["schemaVersion","suite","keyId","requestId","issuedAt","iv","wrappedKey","ciphertext"]);
 assert.equal(decodeBase64url(encrypted.iv,12,12).byteLength,12);
 assert.equal(decodeBase64url(encrypted.wrappedKey,384,384).byteLength,384);
 assert.equal(decodeBase64url(encrypted.ciphertext,17,MAX_SECRET_BYTES+16).byteLength,demo.byteLength+16);
 assert(!body.includes(new TextDecoder().decode(demo)));assert(!body.includes(testToken));assert(!body.includes(owner));
 assert.deepEqual(await receiver.putEncryptedSecret(request(body)),{...target,exists:true,revision:1,keyVersion:"v1"});
 assert.equal(store.rows.size,1);assert.deepEqual(nonce.stats(),{calls:1,accepted:1});
 const record=[...store.rows.values()][0];
 assert.deepEqual(Object.keys(record),["revision","envelope"]);
 assert(!JSON.stringify(record).includes(new TextDecoder().decode(demo)));
 const opened=vault.open(scope,record.envelope);
 try{assert.deepEqual(new Uint8Array(opened),demo)}finally{opened.fill(0)}
 assert.deepEqual(Object.keys(receiver),["getPublicDescriptor","putEncryptedSecret"]);
});

test("random independent AES keys, IVs, RSA-wrapped keys and request IDs",async()=>{
 const list=await Promise.all(Array.from({length:24},()=>seal()));
 for(const key of ["iv","requestId","wrappedKey","ciphertext"]){
  assert.equal(new Set(list.map(body=>shape(body)[key])).size,list.length,key);
 }
});

test("strict exact canonical wire format rejects duplicate fields, escapes, extra or oversized payloads",async()=>{
 const body=await seal(),e=shape(body);
 const malformed=[null,[],body+" ",body.replace('{"schemaVersion":1','{"schemaVersion":1,"schemaVersion":1'),
  body.replace('"schemaVersion":1','"schemaVersion":1.0'),body.replace('"suite"','"\\u0073uite"'),
  JSON.stringify({...e,extra:true}),JSON.stringify({...e,schemaVersion:2}),JSON.stringify({...e,suite:"none"}),
  JSON.stringify({...e,iv:e.iv+"="}),JSON.stringify({...e,iv:"AA"}),
  JSON.stringify({...e,wrappedKey:"X"}),JSON.stringify({...e,ciphertext:"AA"}),
  JSON.stringify({...e,issuedAt:"7"}),JSON.stringify({...e,issuedAt:1.5}),
  JSON.stringify({...e,requestId:"?"}),JSON.stringify({...e,ciphertext:"A".repeat(PAYLOAD_MAX_JSON_BYTES)}),
  JSON.stringify(Object.fromEntries(Object.entries(e).reverse()))];
 for(const value of malformed)assert.throws(()=>parseCanonicalEnvelope(value),bad);
 assert.equal(serializeEnvelope(parseCanonicalEnvelope(body)),body);
});

test("invalid envelope never claims nonce or reaches at-rest store",async()=>{
 const {receiver,nonce,store}=await fixture(),body=await seal();
 for(const field of ["iv","wrappedKey","ciphertext","requestId","keyId"]){
  await assert.rejects(receiver.putEncryptedSecret(request(makeBody(body,{[field]:flip(shape(body)[field])}))),bad,field);
 }
 await assert.rejects(receiver.putEncryptedSecret(request(makeBody(body,{issuedAt:shape(body).issuedAt-1}))),bad);
 await assert.rejects(receiver.putEncryptedSecret(request(body+" ")),bad);
 assert.deepEqual(nonce.stats(),{calls:0,accepted:0});
 assert.deepEqual(store.stats(),{gets:0,writes:0});
});

test("AAD + OAEP label bind independently verified owner, target and CAS revision",async()=>{
 const body=await seal(),{receiver,nonce,store}=await fixture();
 for(const modified of [
   {target:{...target,projectId:"atom"}},
   {target:{...target,environment:"staging"}},
   {target:{...target,secretName:"OTHER_KEY"}},
   {expectedRevision:1},
   {target:{...target,ownerUid:"forged"}},
   {token:"wrong-token"},
 ])await assert.rejects(receiver.putEncryptedSecret(request(body,modified)),bad);
 const second=await fixture({verifyOwner:async()=>({...validActor,uid:"another-owner"})});
 await assert.rejects(second.receiver.putEncryptedSecret(request(body)),bad);
 assert.deepEqual(nonce.stats(),{calls:0,accepted:0});
 assert.deepEqual(store.stats(),{gets:0,writes:0});
 assert.deepEqual(second.store.stats(),{gets:0,writes:0});
});

test("all unauthorized actor states fail before claim/storage; descriptor also requires owner",async()=>{
 const body=await seal();
 for(const actor of [null,{...validActor,owner:false},{...validActor,provider:"password"},
  {...validActor,emailVerified:false},{...validActor,fresh:false},{...validActor,projects:["atom"]},
  {...validActor,projects:["orbis","unrecognized"]},{...validActor,uid:"../forged"}]){
   const {receiver,nonce,store}=await fixture({verifyOwner:async()=>actor});
   await assert.rejects(receiver.getPublicDescriptor({token:testToken,target}),bad);
   await assert.rejects(receiver.putEncryptedSecret(request(body)),bad);
   assert.equal(nonce.stats().calls,0);assert.equal(store.stats().writes,0);
  }
});

test("bounded freshness rejects stale and excessive future clock, even with replay records purged",async()=>{
 const body=await seal(),issued=shape(body).issuedAt;
 for(const serverTime of [issued+PAYLOAD_TTL_MS, issued-PAYLOAD_FUTURE_SKEW_MS-1]){
   const {receiver,nonce,store}=await fixture({clock:()=>serverTime});
   await assert.rejects(receiver.putEncryptedSecret(request(body)),bad);
   assert.equal(nonce.stats().calls,0);assert.equal(store.stats().writes,0);
 }
 assert.equal(assertFresh(issued,issued-PAYLOAD_FUTURE_SKEW_MS),issued+PAYLOAD_TTL_MS);
 const {receiver}=await fixture({clock:()=>issued+PAYLOAD_TTL_MS-1});
 assert.equal((await receiver.putEncryptedSecret(request(body))).revision,1);
});

test("post-decryption freshness is rechecked before an atomic nonce claim",async()=>{
 const body=await seal(),issued=shape(body).issuedAt;let times=0;
 const {receiver,nonce,store}=await fixture({clock:()=>times++===0?issued:issued+PAYLOAD_TTL_MS});
 await assert.rejects(receiver.putEncryptedSecret(request(body)),bad);
 assert.equal(nonce.stats().calls,0);assert.equal(store.stats().writes,0);
});

test("time consumed in claim cannot lead to stale write; consumed nonce remains",async()=>{
 const body=await seal(),issued=shape(body).issuedAt;let times=0;
 const {receiver,nonce,store}=await fixture({clock:()=>times++<2?issued:issued+PAYLOAD_TTL_MS});
 await assert.rejects(receiver.putEncryptedSecret(request(body)),bad);
 assert.deepEqual(nonce.stats(),{calls:1,accepted:1});assert.equal(store.stats().writes,0);
});

test("atomic replay check allows exactly one of simultaneous copies",async()=>{
 const {receiver,nonce,store}=await fixture(),body=await seal();
 const result=await Promise.allSettled(Array.from({length:12},()=>receiver.putEncryptedSecret(request(body))));
 assert.equal(result.filter(r=>r.status==="fulfilled").length,1);
 assert(result.filter(r=>r.status==="rejected").every(r=>bad(r.reason)));
 assert.deepEqual(nonce.stats(),{calls:12,accepted:1});assert.equal(store.stats().writes,1);
 await assert.rejects(receiver.putEncryptedSecret(request(body)),bad);
});

test("nonce-store failure or unknown result fails closed with no store reads/write",async()=>{
 const body=await seal();
 for(const claim of [async()=>false,async()=>undefined,async()=>1,async()=>{throw Error("internal synthetic detail")} ]){
   const {receiver,store}=await fixture({nonceStore:{claim}});
   await assert.rejects(receiver.putEncryptedSecret(request(body)),bad);
   assert.deepEqual(store.stats(),{gets:0,writes:0});
 }
});

test("CAS conflict consumes valid nonce; only a new envelope for new revision can retry",async()=>{
 const {receiver,store,nonce}=await fixture();
 const first=await seal(),stale=await seal();
 await receiver.putEncryptedSecret(request(first));
 await assert.rejects(receiver.putEncryptedSecret(request(stale)),VaultConflict);
 await assert.rejects(receiver.putEncryptedSecret(request(stale)),bad);
 const next=await seal({context:{...context,expectedRevision:1}});
 assert.equal((await receiver.putEncryptedSecret(request(next,{expectedRevision:1}))).revision,2);
 assert.equal(nonce.stats().accepted,3);assert.equal(store.stats().writes,2);
});

test("downstream authorization rechecks stable owner before store after claim",async()=>{
 let calls=0;
 const {receiver,nonce,store}=await fixture({verifyOwner:async()=>++calls===1?validActor:{...validActor,uid:"different-owner"}});
 await assert.rejects(receiver.putEncryptedSecret(request(await seal())),bad);
 assert.equal(nonce.stats().accepted,1);assert.equal(store.stats().writes,0);
});

test("key descriptors verify public fingerprint, fixed suite and modulus; rotation bounded to configured keys",async()=>{
 const oldBody=await seal(), rotated=await fixture({keys:[pair,alternate],activeKeyId:alternateDescriptor.keyId});
 assert.deepEqual(await rotated.receiver.getPublicDescriptor({token:testToken,target}),alternateDescriptor);
 assert.equal((await rotated.receiver.putEncryptedSecret(request(oldBody))).revision,1);
 const next=await seal({descriptor:alternateDescriptor,context:{...context,expectedRevision:1}});
 assert.equal((await rotated.receiver.putEncryptedSecret(request(next,{expectedRevision:1}))).revision,2);
 const retired=await fixture({keys:[alternate],activeKeyId:alternateDescriptor.keyId});
 await assert.rejects(retired.receiver.putEncryptedSecret(request(oldBody)),bad);
 assert.equal(retired.store.stats().writes,0);
 for(const invalid of [{...descriptor,spki:alternateDescriptor.spki},{...descriptor,keyId:flip(descriptor.keyId)},
   {...descriptor,suite:"AES"},{...descriptor,privateKey:"forbidden"},{...descriptor,spki:"bad"}]){
  await assert.rejects(seal({descriptor:invalid}),bad);
 }
});

test("server bootstrap rejects mismatched, duplicate, extractable private, wrong-size keys",async()=>{
 await assert.rejects(fixture({keys:[{publicKey:pair.publicKey,privateKey:alternate.privateKey}]}),bad);
 await assert.rejects(fixture({keys:[pair,pair]}),bad);
 const wrong=await generate(2048),extractable=await generate(3072,true);
 await assert.rejects(fixture({keys:[wrong]}),bad);
 await assert.rejects(fixture({keys:[extractable]}),bad);
 await assert.rejects(fixture({activeKeyId:alternateDescriptor.keyId}),bad);
 await assert.rejects(fixture({keys:[]}),bad);
});

test("maximum payload round-trip and strict byte-only inputs",async()=>{
 const value=new Uint8Array(MAX_SECRET_BYTES).fill(0x87);
 const {receiver,vault,store}=await fixture(),body=await seal({value});
 assert(body.length<=PAYLOAD_MAX_JSON_BYTES);
 await receiver.putEncryptedSecret(request(body));
 const opened=vault.open(scope,[...store.rows.values()][0].envelope);
 try{assert.deepEqual(new Uint8Array(opened),value)}finally{opened.fill(0)}
 for(const invalid of [new Uint8Array(0),new Uint8Array(MAX_SECRET_BYTES+1),"plaintext",null]){
  await assert.rejects(seal({value:invalid}),bad);
 }
});
