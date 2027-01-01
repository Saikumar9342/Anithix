import test from 'node:test';
import assert from 'node:assert/strict';
import {generateKeyPairSync,randomBytes} from 'node:crypto';
import {createAssertionSigner,createAssertionVerifier,studioAssertion,STUDIO,ORBIS,NO_LINK,linkProofHash} from './assertion.mjs';
import {createStudioPreviewBroker} from './broker-route.mjs';
import {bindStudioPreviewBroker} from './bindings.mjs';

const key=()=>{const pair=generateKeyPairSync('ed25519');return {privateKey:pair.privateKey.export({format:'pem',type:'pkcs8'}),publicKey:pair.publicKey.export({format:'pem',type:'spki'})}};
const studio=key(),orbis=key(),wrong=key(),uid='studio-owner',googleSubject='google-immutable',identity={subject:'orbis-user',tenant:null,provider:'google.com',googleSubject};
const hex=n=>randomBytes(n).toString('hex'),opaque=()=>randomBytes(32).toString('base64url');
function fixture(){
 let clock=1800000000,ownerIdentity={uid,owner:true,fresh:true,mfa:true,googleSubject},current=null,unavailable=false,wrongState=false,staleState=false,wrongSignature=false,wrongGoogle=false;
 const calls=[],seen=new Set(),verifyStudio=createAssertionVerifier(studio.publicKey,()=>clock),signOrbis=createAssertionSigner(orbis.privateKey,()=>clock),signWrong=createAssertionSigner(wrong.privateKey,()=>clock);
 const fetcher=async(url,opts)=>{
  assert.equal(opts.method,'POST');assert.equal(opts.redirect,'error');assert.equal(opts.cache,'no-store');assert.equal(opts.credentials,'omit');assert.deepEqual(Object.keys(opts.headers),['Content-Type']);
  const a=verifyStudio(JSON.parse(opts.body));assert(!seen.has(a.jti));seen.add(a.jti);calls.push(a);
  const routes={'link-request':'/link/request','link-status':'/link/status','link-confirm':'/link/confirm','preview-exchange':'/exchange',revoke:'/link/revoke'};
  assert.equal(url,ORBIS+'/api/preview-sso/v1'+routes[a.purpose]);
  if(unavailable)return new Response('',{status:503});
  if(a.purpose==='link-status'){
   const link=current&&current.owner===a.studioOwner&&current.googleSubject===a.googleSubject?current:null;
   const approved=link&&['approved','active','revoked'].includes(link.state)&&link.identity;
   const state={schemaVersion:1,iss:ORBIS,aud:STUDIO,product:'orbis',purpose:'link-state',studioOwner:a.studioOwner,subject:approved?link.identity.subject:null,tenant:approved?link.identity.tenant:null,provider:approved?link.identity.provider:null,googleSubject:wrongGoogle?'wrong-google':a.googleSubject,linkId:link?.linkId??NO_LINK,jti:hex(16),iat:staleState?clock-60:clock,exp:staleState?clock-30:clock+30,challenge:wrongState?hex(32):a.challenge,state:link?.state??'none',linkChallenge:link?.challenge??null};
   if(staleState)return Response.json({assertion:createAssertionSigner(orbis.privateKey,()=>clock-60)(state)});
   return Response.json({assertion:(wrongSignature?signWrong:signOrbis)(state)});
  }
  if(a.purpose==='link-request'){
   assert(!current||current.state==='revoked');current={owner:a.studioOwner,googleSubject:a.googleSubject,linkId:a.linkId,challenge:a.challenge,state:'requested',identity:null,expiresAt:a.iat+300};
   return Response.json({interactionCode:opaque(),expiresAt:current.expiresAt});
  }
  assert(current&&current.owner===a.studioOwner&&current.googleSubject===a.googleSubject&&current.linkId===a.linkId);
  if(a.purpose==='link-confirm'){assert.equal(current.state,'approved');assert.equal(a.subject,identity.subject);assert.equal(a.challenge,current.challenge);current.state='active';return Response.json({ok:true})}
  if(a.purpose==='preview-exchange'){assert.equal(current.state,'active');assert.equal(a.subject,identity.subject);return Response.json({code:opaque(),expiresAt:clock+25})}
  assert.equal(a.challenge,current.challenge);
  if(current.identity)assert.equal(a.subject,current.identity.subject);else assert.equal(a.subject,null);
  current.state='revoked';return Response.json({ok:true});
 };
 const newBroker=()=>createStudioPreviewBroker({enabled:()=>true,verifyOwner:async token=>{assert.equal(token,'studio.fixture.token');return ownerIdentity},studioPrivateKey:studio.privateKey,orbisPublicKey:orbis.publicKey,fetcher,now:()=>clock});
 const broker=newBroker(),request=body=>new Request(STUDIO+'/api/preview-sso/v1/orbis',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer studio.fixture.token'},body:JSON.stringify(body)});
 return {broker,newBroker,calls,request,approve(subject=googleSubject){if(!current||current.state!=='requested'||current.googleSubject!==subject||current.expiresAt<=clock)throw Error('Product proof rejected');current.identity={...identity,googleSubject:subject};current.state='approved'},
 setClock:v=>{clock=v},setIdentity:v=>{ownerIdentity=v},setUnavailable:v=>{unavailable=v},setWrongState:v=>{wrongState=v},setStaleState:v=>{staleState=v},setWrongSignature:v=>{wrongSignature=v},setWrongGoogle:v=>{wrongGoogle=v}};
}
async function link(f){
 const started=await f.broker(f.request({operation:'start',confirm:true}));assert.equal(started.status,200);const {linkId}=await started.json();
 assert.equal((await f.broker(f.request({operation:'preview',linkId,challenge:hex(32)}))).status,409);
 f.approve();const status=await f.newBroker()(f.request({operation:'status'}));const {link}=await status.json();assert.equal(link.state,'approved');assert.equal(link.identity.subject,identity.subject);assert.equal(Object.hasOwn(link.identity,'googleSubject'),false);
 const confirmed=await f.newBroker()(f.request({operation:'confirm',linkId,proofHash:link.proofHash,confirm:true}));assert.equal(confirmed.status,200);assert.equal((await confirmed.json()).link.state,'active');return linkId;
}
test('canonical Ed25519 assertions enforce exact direction, purpose, identities and expiry',()=>{
 const now=1800000000,signer=createAssertionSigner(studio.privateKey,()=>now),verifier=createAssertionVerifier(studio.publicKey,()=>now),assertion=studioAssertion({purpose:'preview-exchange',studioOwner:uid,googleSubject,identity,linkId:hex(16),challenge:hex(32),clock:now});
 const envelope=signer(assertion);assert.deepEqual(verifier(envelope,'preview-exchange'),assertion);
 assert.throws(()=>createAssertionVerifier(wrong.publicKey,()=>now)(envelope,'preview-exchange'));assert.throws(()=>createAssertionVerifier(studio.publicKey,()=>now+31)(envelope,'preview-exchange'));assert.throws(()=>verifier(envelope,'link-confirm'));
 for(const changed of [{...assertion,aud:STUDIO},{...assertion,product:'atom'},{...assertion,subject:'../user'},{...assertion,exp:now+31},{...assertion,challenge:[hex(32)]},{...assertion,url:'https://example.invalid'},{...assertion,googleSubject:null}])assert.throws(()=>signer(changed));
 assert.throws(()=>verifier({...envelope,signature:opaque()},'preview-exchange'));
 assert.throws(()=>signer(studioAssertion({purpose:'link-status',studioOwner:uid,googleSubject,linkId:hex(16),challenge:hex(32),clock:now})));
});
test('sole Orbis authority, explicit fresh link confirmation, read-only ticket and durable revoke across new Studio instances',async()=>{
 const f=fixture(),linkId=await link(f),challenge=hex(32);
 assert.equal((await f.broker(f.request({operation:'confirm',linkId,proofHash:hex(32),confirm:true}))).status,409);
 const ticket=await f.newBroker()(f.request({operation:'preview',linkId,challenge}));assert.equal(ticket.status,200);assert.deepEqual(Object.keys(await ticket.json()),['code','expiresAt']);
 const assertion=f.calls.at(-1);assert.equal(assertion.purpose,'preview-exchange');assert.equal(assertion.challenge,challenge);assert.equal(assertion.studioOwner,uid);assert.equal(assertion.subject,identity.subject);assert.equal(assertion.exp-assertion.iat,30);
 assert.equal((await f.broker(f.request({operation:'preview',linkId,challenge,returnUrl:'https://evil.invalid'}))).status,400);
 assert.equal((await f.broker(f.request({operation:'preview',linkId:hex(16),challenge}))).status,409);
 const revoked=await f.newBroker()(f.request({operation:'revoke',linkId,confirm:true}));assert.equal(revoked.status,200);assert.equal((await revoked.json()).productConfirmed,true);
 assert.equal((await f.newBroker()(f.request({operation:'preview',linkId,challenge}))).status,409);
});
test('pinned reverse state signature, echoed challenge, fresh owner and immutable same-Google identity fail closed',async()=>{
 const f=fixture();assert.equal((await f.broker(f.request({operation:'start',confirm:false}))).status,400);
 const started=await f.broker(f.request({operation:'start',confirm:true}));const {linkId}=await started.json();
 assert.throws(()=>f.approve('different-google'));f.approve();
 const state=await f.broker(f.request({operation:'status'})),{link}=await state.json();
 assert.equal((await f.broker(f.request({operation:'confirm',linkId,proofHash:hex(32),confirm:true}))).status,409);
 for(const setter of ['setWrongState','setStaleState','setWrongSignature','setWrongGoogle']){
  f[setter](true);assert.equal((await f.broker(f.request({operation:'confirm',linkId,proofHash:link.proofHash,confirm:true}))).status,503);f[setter](false);
 }
 f.setIdentity({uid,owner:true,fresh:true,mfa:false,googleSubject});assert.equal((await f.broker(f.request({operation:'status'}))).status,403);
 f.setIdentity({uid,owner:true,fresh:true,mfa:true});assert.equal((await f.broker(f.request({operation:'status'}))).status,403);
 f.setIdentity({uid:'other',owner:true,fresh:true,mfa:true,googleSubject});assert.equal((await f.broker(f.request({operation:'confirm',linkId,proofHash:link.proofHash,confirm:true}))).status,409);
});
test('revocation outage is explicitly unconfirmed and new previews fail closed; requested links revoke safely',async()=>{
 const f=fixture(),linkId=await link(f);f.setUnavailable(true);
 const fail=await f.broker(f.request({operation:'revoke',linkId,confirm:true}));assert.equal(fail.status,503);assert.deepEqual(await fail.json(),{error:'Product revocation not confirmed',code:'REVOCATION_UNCONFIRMED',productConfirmed:false});
 assert.equal((await f.newBroker()(f.request({operation:'preview',linkId,challenge:hex(32)}))).status,503);
 f.setUnavailable(false);const retry=await f.newBroker()(f.request({operation:'revoke',linkId,confirm:true}));assert.equal((await retry.json()).productConfirmed,true);
 const started=await f.broker(f.request({operation:'start',confirm:true})),pending=(await started.json()).linkId;
 assert.equal((await f.broker(f.request({operation:'revoke',linkId:pending,confirm:true}))).status,200);
});
test('changed Google provider cannot reuse linked identity and confirmation proof hash is stable across fresh status nonces',async()=>{
 const f=fixture(),started=await f.broker(f.request({operation:'start',confirm:true})),{linkId}=await started.json();f.approve();
 const one=(await (await f.broker(f.request({operation:'status'}))).json()).link;f.setClock(1800000001);
 const two=(await (await f.newBroker()(f.request({operation:'status'}))).json()).link;assert.equal(one.proofHash,two.proofHash);assert.equal(one.proofHash.length,64);
 assert.equal((await f.broker(f.request({operation:'confirm',linkId,proofHash:one.proofHash,confirm:true}))).status,200);
 f.setIdentity({uid,owner:true,fresh:true,mfa:true,googleSubject:'other-provider-id'});
 assert.equal((await f.broker(f.request({operation:'preview',linkId,challenge:hex(32)}))).status,409);
 assert.notEqual(linkProofHash({studioOwner:uid,...identity,linkId,linkChallenge:hex(32)}),one.proofHash);
});
test('deployment defaults disabled, two separate keys and explicit flags required',async()=>{
 for(const env of [{ANITHIX_ORBIS_PREVIEW_SSO_ENABLED:'1',ANITHIX_ORBIS_PREVIEW_SSO_PROVISIONED:'1',ANITHIX_ORBIS_PREVIEW_STUDIO_ED25519_PRIVATE_KEY:studio.privateKey,ANITHIX_ORBIS_PREVIEW_ORBIS_ED25519_PUBLIC_KEY:studio.publicKey}, {},{ANITHIX_ORBIS_PREVIEW_SSO_ENABLED:'1'},{ANITHIX_ORBIS_PREVIEW_SSO_ENABLED:'1',ANITHIX_ORBIS_PREVIEW_SSO_PROVISIONED:'1'}]){
  const handler=bindStudioPreviewBroker({env,fetcher:()=>{throw Error('network must not run')}});
  assert.equal((await handler(new Request(STUDIO+'/api/preview-sso/v1/orbis',{method:'POST'}))).status,503);
 }
});

test('only verified freshness error is mapped to the explicit reauthentication code, no raw error',async()=>{
 const request=new Request(STUDIO+'/api/preview-sso/v1/orbis',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer studio.fixture.token'},body:'{"operation":"status"}'});
 const broker=createStudioPreviewBroker({enabled:()=>true,studioPrivateKey:studio.privateKey,orbisPublicKey:orbis.publicKey,verifyOwner:async()=>{throw Object.assign(Error('private data must not leak'),{code:'FRESH_MFA_REQUIRED'})},fetcher:()=>{throw Error('must not fetch')}});
 const result=await broker(request);assert.equal(result.status,401);assert.deepEqual(await result.json(),{error:'Private preview unavailable',code:'FRESH_MFA_REQUIRED'});
});

test('single-line escaped PEM is interoperable with ordinary PEM',()=>{
 const clock=1800000000,escaped=value=>value.replaceAll('\n','\\n');
 const payload=studioAssertion({purpose:'link-status',studioOwner:uid,googleSubject,linkId:NO_LINK,challenge:hex(32),clock});
 const signer=createAssertionSigner(escaped(studio.privateKey),()=>clock);
 const verifier=createAssertionVerifier(escaped(studio.publicKey),()=>clock);
 assert.deepEqual(verifier(signer(payload),'link-status'),payload);
 assert.deepEqual(createAssertionVerifier(studio.publicKey,()=>clock)(signer(payload),'link-status'),payload);
});


test('active linked previews may renew within absolute four-hour window but link mutations and final issuance remain guarded',async()=>{
 const f=fixture(),linkId=await link(f),end=1800014400;
 f.setIdentity({uid,owner:true,fresh:false,mfa:true,googleSubject,previewExpiresAt:end});f.setClock(1800003600);
 const status=await f.broker(f.request({operation:'status'}));assert.equal(status.status,200);assert.equal((await status.json()).previewExpiresAt,end);
 const ticket=await f.broker(f.request({operation:'preview',linkId,challenge:hex(32)}));assert.equal(ticket.status,200);assert.equal((await ticket.json()).previewExpiresAt,end);
 for(const action of [{operation:'start',confirm:true},{operation:'confirm',linkId,proofHash:hex(32),confirm:true},{operation:'revoke',linkId,confirm:true},{operation:'preview',linkId,challenge:hex(32),extra:true}])assert.equal((await f.broker(f.request(action))).status,401);
 f.setClock(end-330);assert.equal((await f.broker(f.request({operation:'preview',linkId,challenge:hex(32)}))).status,401);
 f.setClock(end);assert.equal((await f.broker(f.request({operation:'status'}))).status,401);
 const unlinked=fixture();unlinked.setIdentity({uid,owner:true,fresh:false,mfa:true,googleSubject,previewExpiresAt:end});assert.equal((await unlinked.broker(unlinked.request({operation:'status'}))).status,401);
});


test('single preview-open handshake does one verified status and one exchange; no inactive account is linked implicitly',async()=>{
 const f=fixture();const none=await f.broker(f.request({operation:'preview-open',challenge:hex(32)}));assert.equal(none.status,200);assert.equal((await none.json()).link,null);assert.deepEqual(f.calls.map(x=>x.purpose),['link-status']);
 const linkId=await link(f),end=1800014400;f.setIdentity({uid,owner:true,fresh:false,mfa:true,googleSubject,previewExpiresAt:end});f.setClock(1800000600);const before=f.calls.length;const r=await f.broker(f.request({operation:'preview-open',challenge:hex(32)}));assert.equal(r.status,200);const result=await r.json();assert.equal(result.link.linkId,linkId);assert.ok(result.code);assert.equal(result.previewExpiresAt,end);assert.deepEqual(f.calls.slice(before).map(x=>x.purpose),['link-status','preview-exchange']);
 assert.equal((await f.broker(f.request({operation:'preview-open',challenge:hex(32),linkId}))).status,401);
});
