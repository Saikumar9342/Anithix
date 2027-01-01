import test from 'node:test';
import assert from 'node:assert/strict';
import {generateKeyPairSync,sign,createHmac,createHash,verify,randomBytes} from 'node:crypto';
import {createStudioOwnerVerifier} from './owner-verifier.mjs';
import {createRuntimeAccessToken,createRuntimeRestStore} from './runtime-rest-store.mjs';
import {createRuntimeServiceReadRoute} from './service-read-route.mjs';
import {bindPrivateReview,bindServiceRead} from './runtime-bindings.mjs';
import {compileComposition} from '../../lowcode/compile.mjs';
import {blankComposition,makeBlock,addBlock} from '../../../components/studio-platform/builder-model.mjs';

const clock=1800000000,apiKey='AIza'+('x'.repeat(35)),owner='owner-a',email='owner@example.invalid';
const pair=generateKeyPairSync('rsa',{modulusLength:2048});
const base={aud:'anithix-studio',iss:'https://securetoken.google.com/anithix-studio',sub:owner,user_id:owner,iat:clock-5,exp:clock+3500,auth_time:clock-10,email,email_verified:true,firebase:{sign_in_provider:'google.com',sign_in_second_factor:'totp',second_factor_identifier:'factor-a'}};
const b64=v=>Buffer.from(JSON.stringify(v)).toString('base64url');
function jwt(claims=base,header={alg:'RS256',typ:'JWT',kid:'fixture-key'}){const input=b64(header)+'.'+b64(claims);return input+'.'+sign('RSA-SHA256',Buffer.from(input),pair.privateKey).toString('base64url')}
const account={localId:owner,email,emailVerified:true,validSince:String(clock-100),providerUserInfo:[{providerId:'google.com'}],mfaInfo:[{mfaEnrollmentId:'factor-a',totpInfo:{}}]};
const ok=v=>Response.json(v);
function ownerFixture(changes={}){
 const calls=[],fetcher=async(url,opts)=>{
  calls.push({url,opts});assert.equal(opts.redirect,'error');assert.equal(opts.cache,'no-store');
  if(url==='https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com')return Response.json({'fixture-key':pair.publicKey.export({type:'spki',format:'pem'})},{headers:{'Cache-Control':'public,max-age=600'}});
  if(url==='https://identitytoolkit.googleapis.com/v1/accounts:lookup?key='+apiKey){assert.equal(opts.method,'POST');assert.deepEqual(Object.keys(JSON.parse(opts.body)),['idToken']);if(changes.parallelBarrier)await changes.parallelBarrier('lookup');return changes.lookupStatus?new Response('',{status:changes.lookupStatus}):ok({users:[{...account,...changes.account}]})}
  if(url==='https://firestore.googleapis.com/v1/projects/anithix-studio/databases/(default)/documents/brandOwners/'+owner+'?mask.fieldPaths=uid&mask.fieldPaths=enabled'){assert.match(opts.headers.Authorization,/^Bearer /);if(changes.parallelBarrier)await changes.parallelBarrier('owner');return ok({name:'projects/anithix-studio/databases/(default)/documents/brandOwners/'+owner,fields:{uid:{stringValue:owner},enabled:{booleanValue:!changes.ownerDenied}}})}
  throw Error('No real network allowed');
 };
 return {calls,verifyOwner:createStudioOwnerVerifier({apiKey,fetcher,now:()=>clock,requireGoogleSubject:changes.requireGoogleSubject===true,allowReadOnlyPreview:changes.allowReadOnlyPreview===true})}
}
test('signed Studio token verifies only pinned Google endpoints and current user owner record',async()=>{
 const f=ownerFixture();assert.deepEqual(await f.verifyOwner(jwt()),{uid:owner,owner:true,fresh:true,mfa:true});assert.equal(f.calls.length,3);assert.equal(f.calls[2].opts.headers.Authorization,'Bearer '+jwt());await f.verifyOwner(jwt());assert.equal(f.calls.length,5,'Only signing certs cached; revocation and owner rechecked');
});
test('Studio owner verifier fails closed for forged, stale, non-MFA, revoked and inaccessible identities',async()=>{
 for(const claims of [{...base,aud:'portfolio-86c25'},{...base,iss:'https://securetoken.google.com/not-studio'},{...base,auth_time:clock-301},{...base,exp:clock-1},{...base,sub:'../../owner'},{...base,email_verified:false},{...base,firebase:{...base.firebase,sign_in_second_factor:'phone'}},{...base,firebase:{...base.firebase,tenant:'other'}}]){
  const f=ownerFixture();await assert.rejects(f.verifyOwner(jwt(claims)));assert.equal(f.calls.length,0);
 }
 for(const changes of [{account:{validSince:undefined}},{account:{validSince:String(clock-3)}},{account:{disabled:true}},{account:{mfaInfo:[]}},{account:{localId:'someone-else'}},{account:{providerUserInfo:[]}},{lookupStatus:403},{ownerDenied:true}]){
  const f=ownerFixture(changes);await assert.rejects(f.verifyOwner(jwt()));
 }
 const f=ownerFixture();const original=jwt();const [h,c,s]=original.split('.');await assert.rejects(f.verifyOwner(h+'.'+c+'.'+(s[0]==='a'?'b':'a')+s.slice(1)));assert.equal(f.calls.length,1);
});
const serviceAccount={type:'service_account',project_id:'anithix-runtime-config',client_email:'studio-runtime-writer@anithix-runtime-config.iam.gserviceaccount.com',token_uri:'https://oauth2.googleapis.com/token',private_key_id:'fixture-key',private_key:pair.privateKey.export({type:'pkcs8',format:'pem'})};
test('dedicated service credentials cannot redirect, cross project, or add OAuth scope',async()=>{
 for(const data of [{...serviceAccount,project_id:'anithix-studio'},{...serviceAccount,client_email:'admin@portfolio-86c25.iam.gserviceaccount.com'},{...serviceAccount,token_uri:'https://example.invalid'}])assert.throws(()=>createRuntimeAccessToken({serviceAccount:data}));
 let calls=0;
 const token=createRuntimeAccessToken({serviceAccount,now:()=>clock,fetcher:async(url,opts)=>{calls++;assert.equal(url,'https://oauth2.googleapis.com/token');assert.equal(opts.redirect,'error');const assertion=opts.body.get('assertion');const [header,payload,signature]=assertion.split('.');assert(verify('RSA-SHA256',Buffer.from(header+'.'+payload),pair.publicKey,Buffer.from(signature,'base64url')));const p=JSON.parse(Buffer.from(payload,'base64url'));assert.deepEqual(p,{iss:serviceAccount.client_email,scope:'https://www.googleapis.com/auth/datastore',aud:serviceAccount.token_uri,iat:clock,exp:clock+300});return ok({access_token:'fixture-token-abcdefghijklmnop',token_type:'Bearer',expires_in:3600})}});
 assert.equal(await token(),'fixture-token-abcdefghijklmnop');await token();assert.equal(calls,1);
});
const dbRoot='projects/anithix-runtime-config/databases/(default)/documents';
const api='https://firestore.googleapis.com/v1/'+dbRoot;
function fakeRest(expectedToken="fixture-token"){
 let docs=new Map(),seq=0,collision=false,failCommit=false;const txs=new Map(),calls=[];
 const docName=name=>assert.match(name,new RegExp('^'+dbRoot.replace(/[()]/g,'\\$&')+'/lowcodeOwners/[A-Za-z0-9_-]+/(state/current|drafts/current|versions/[1-9]\\d*|serviceReplay/orbis)$'));
 const fetcher=async(url,opts)=>{
  calls.push(url);assert.equal(opts.headers.Authorization,'Bearer '+expectedToken);assert.equal(opts.redirect,'error');assert(url.startsWith(api));const body=opts.body?JSON.parse(opts.body):undefined;
  if(url===api+':beginTransaction'){const tx=Buffer.from(String(++seq).padStart(3,'0')).toString('base64');txs.set(tx,structuredClone(docs));return ok({transaction:tx})}
  if(url===api+':batchGet'){const tx=txs.get(body.transaction);assert(tx);assert.equal(body.documents.length,1);const name=body.documents[0];docName(name);return ok([tx.has(name)?{found:tx.get(name)}:{missing:name}])}
  if(url===api+':rollback'){txs.delete(body.transaction);return ok({})}
  if(url===api+':commit'){if(failCommit)return new Response('',{status:409});const tx=txs.get(body.transaction);assert(tx);for(const w of body.writes){
    if(w.update){docName(w.update.name);if(w.currentDocument?.exists===false&&docs.has(w.update.name))collision=true;if(collision)return new Response('',{status:409});const data=structuredClone(w.update);if(w.updateTransforms){assert.deepEqual(w.updateTransforms,[{fieldPath:'publishedAt',setToServerValue:'REQUEST_TIME'}]);data.fields.publishedAt={timestampValue:'2027-01-01T00:00:00Z'}}tx.set(data.name,data)}
    else{docName(w.delete);tx.delete(w.delete)}
   }docs=tx;txs.delete(body.transaction);return ok({writeResults:body.writes.map(()=>({updateTime:'2027-01-01T00:00:00Z'}))})}
  if(opts.method===undefined&&url.startsWith(api+'/')){const name=url.slice('https://firestore.googleapis.com/v1/'.length);docName(name);return docs.has(name)?ok(docs.get(name)):new Response('',{status:404})}
  throw Error('Unexpected REST path');
 };
 return {fetcher,calls,docs:()=>docs,setFail(v){failCommit=v}};
}
const definition=()=>JSON.stringify(compileComposition(addBlock(blankComposition('orbis'),'screen-1',makeBlock('metric','metric-1')),{'metric-1':{query:'posts-list',fields:['total']}}));
test('REST transaction adapter writes only dedicated project, preserves hash, CAS, immutable version and rollback',async()=>{
 const rest=fakeRest(),store=createRuntimeRestStore({accessToken:async()=>'fixture-token',fetcher:rest.fetcher});
 assert.deepEqual(await store.state(owner),{revision:0,draftVersion:0});const saved=await store.transact(owner,{operation:'save',revision:0,draftVersion:0,definition:definition()});
 await assert.rejects(store.transact(owner,{operation:'publish',revision:0,draftVersion:0,confirm:true,hash:saved.hash,capabilityHash:saved.capabilityHash}),/Stale/);
 await assert.rejects(store.transact(owner,{operation:'publish',revision:0,draftVersion:1,confirm:true,hash:'bad',capabilityHash:saved.capabilityHash}),/hash mismatch/);
 await store.transact(owner,{operation:'publish',revision:0,draftVersion:1,confirm:true,hash:saved.hash,capabilityHash:saved.capabilityHash});
 assert.equal((await store.readPublished(owner)).hash,saved.hash);assert.equal(await store.readPublished('owner-b'),null);
 assert.deepEqual(await store.transact(owner,{operation:'rollback',revision:1,draftVersion:2,target:1,confirm:true}),{revision:2,draftVersion:3});
 assert.equal((await store.readPublished(owner)).revision,2);assert(rest.docs().has(dbRoot+'/lowcodeOwners/owner-a/versions/1'));assert(rest.docs().has(dbRoot+'/lowcodeOwners/owner-a/versions/2'));
 await assert.rejects(store.state('../wrong'));rest.setFail(true);await assert.rejects(store.transact(owner,{operation:'save',revision:2,draftVersion:3,definition:definition()}));rest.setFail(false);assert.deepEqual(await store.state(owner),{revision:2,draftVersion:3});
});
test('durable rolling nonce record rejects replay and prunes expired entries without TTL',async()=>{
 const rest=fakeRest(),first=createRuntimeRestStore({accessToken:async()=>'fixture-token',fetcher:rest.fetcher}),second=createRuntimeRestStore({accessToken:async()=>'fixture-token',fetcher:rest.fetcher});
 const nonce='a'.repeat(32);assert.equal(await first.consumeNonce(owner,nonce,clock,clock+30),true);await assert.rejects(second.consumeNonce(owner,nonce,clock+1,clock+31),/Replay/);await second.consumeNonce(owner,'b'.repeat(32),clock+31,clock+61);const row=rest.docs().get(dbRoot+'/lowcodeOwners/owner-a/serviceReplay/orbis');assert.equal(row.fields.entries.arrayValue.values.length,1);
});
test('service HMAC uses exact binding, body bytes, 30s window and durable replay before reads',async()=>{
 const key=randomBytes(32),binding={product:'orbis',owner,tenant:'tenant-a',subject:'subject-a'},seen=new Set();let reads=0;
 const store={async consumeNonce(o,n){assert.equal(o,owner);if(seen.has(n))throw Error('Replay');seen.add(n);return true},async readPublished(o){assert.equal(o,owner);reads++;return {revision:1,definition:'fixture'}}};
 const handler=createRuntimeServiceReadRoute({enabled:()=>true,binding,secret:key.toString('base64url'),store,now:()=>clock});
 const request=(body=JSON.stringify(binding),timestamp=clock,nonce='a'.repeat(32),wrong=false)=>{const hash=createHash('sha256').update(body).digest('hex'),signature=createHmac('sha256',wrong?randomBytes(32):key).update(timestamp+'.'+nonce+'.'+hash).digest('hex');return new Request('https://studio.anithix.com/api/lowcode/v1/service/read',{method:'POST',headers:{'Content-Type':'application/json','X-Anithix-Service-Timestamp':String(timestamp),'X-Anithix-Service-Nonce':nonce,'X-Anithix-Service-Signature':signature},body})};
 assert.equal((await handler(request(JSON.stringify({...binding,tenant:'different'})))).status,403);assert.equal((await handler(request(JSON.stringify(binding),clock-31))).status,401);assert.equal((await handler(request(JSON.stringify(binding),clock,'a'.repeat(32),true))).status,401);assert.equal(reads,0);
 const resp=await handler(request());assert.equal(resp.status,200);assert.deepEqual(await resp.json(),{revision:1,definition:'fixture'});assert.equal(resp.headers.get('cache-control'),'private, no-store');assert.notEqual((await handler(request())).status,200);assert.equal(reads,1);
 assert.equal((await bindServiceRead({})(request())).status,503);
 const unboundReview=bindPrivateReview({ANITHIX_LOWCODE_CLOUD:'1'},()=>{throw Error('No network')});assert.equal((await unboundReview(new Request('https://studio.anithix.com/api/lowcode/v1/review',{method:'POST'}))).status,503);
});

test('actual deployment bindings remain gated and can complete a private owner-to-service fixture',async()=>{
 const t=Math.floor(Date.now()/1000),goodClaims={...base,iat:t-5,exp:t+3500,auth_time:t-10},binding={product:'orbis',owner,tenant:'tenant-a',subject:'subject-a'},key=randomBytes(32);
 const rest=fakeRest('fixture-token-abcdefghijklmnop');
 const fetcher=async (url,opts)=>{
  if(url==='https://oauth2.googleapis.com/token')return ok({access_token:'fixture-token-abcdefghijklmnop',token_type:'Bearer',expires_in:3600});
  if(url==='https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com')return Response.json({'fixture-key':pair.publicKey.export({type:'spki',format:'pem'})},{headers:{'Cache-Control':'max-age=600'}});
  if(url==='https://identitytoolkit.googleapis.com/v1/accounts:lookup?key='+apiKey)return ok({users:[{...account,validSince:String(t-100)}]});
  if(url.startsWith('https://firestore.googleapis.com/v1/projects/anithix-studio/'))return ok({name:'projects/anithix-studio/databases/(default)/documents/brandOwners/'+owner,fields:{uid:{stringValue:owner},enabled:{booleanValue:true}}});
  return rest.fetcher(url,opts);
 };
 const env={ANITHIX_LOWCODE_RUNTIME_PROVISIONED:'1',ANITHIX_LOWCODE_RUNTIME_PROJECT:'anithix-runtime-config',ANITHIX_LOWCODE_RUNTIME_SERVICE_ACCOUNT_JSON:JSON.stringify(serviceAccount),NEXT_PUBLIC_FIREBASE_API_KEY:apiKey,ANITHIX_LOWCODE_CLOUD:'1',ANITHIX_LOWCODE_SERVICE_READ:'1',ANITHIX_LOWCODE_ORBIS_BINDING_JSON:JSON.stringify(binding),ANITHIX_LOWCODE_ORBIS_SERVICE_KEY:key.toString('base64url')};
 const request=body=>new Request('https://studio.anithix.com/api/lowcode/v1/review',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+jwt(goodClaims)},body:JSON.stringify(body)});
 for(const changed of [{...env,ANITHIX_LOWCODE_RUNTIME_PROVISIONED:'0'},{...env,ANITHIX_LOWCODE_RUNTIME_PROJECT:'anithix-studio'},{...env,ANITHIX_LOWCODE_CLOUD:'0'}])assert.equal((await bindPrivateReview(changed,fetcher)(request({operation:'state'}))).status,503);
 const probeEnv={...env,ANITHIX_LOWCODE_CLOUD:'0',ANITHIX_LOWCODE_OWNER_PROBE:'1',ANITHIX_LOWCODE_SERVICE_READ:'0'};
 const probe=bindPrivateReview(probeEnv,fetcher);
 assert.equal((await probe(request({operation:'state'}))).status,200);
 for(const operation of ['save','publish','rollback'])assert.equal((await probe(request({operation}))).status,403);
 assert.equal((await probe(new Request('https://studio.anithix.com/api/lowcode/v1/review',{method:'POST',body:'{}'}))).status,401);
 assert.equal(rest.docs().size,0);
 const both=bindPrivateReview({...probeEnv,ANITHIX_LOWCODE_CLOUD:'1'},fetcher);assert.equal((await both(request({operation:'save'}))).status,403);
 const handler=bindPrivateReview(env,fetcher);
 const state=await handler(request({operation:'state'}));assert.equal(state.status,200);assert.deepEqual(await state.json(),{revision:0,draftVersion:0});
 const save=await handler(request({operation:'save',revision:0,draftVersion:0,definition:definition()}));assert.equal(save.status,200);const value=await save.json();
 const publication=await handler(request({operation:'publish',revision:0,draftVersion:1,hash:value.hash,capabilityHash:value.capabilityHash,confirm:true}));assert.equal(publication.status,200);
 const body=JSON.stringify(binding),nonce=randomBytes(16).toString('hex'),timestamp=String(t),hash=createHash('sha256').update(body).digest('hex'),signature=createHmac('sha256',key).update(timestamp+'.'+nonce+'.'+hash).digest('hex');
 const readRequest=()=>new Request('https://studio.anithix.com/api/lowcode/v1/service/read',{method:'POST',headers:{'Content-Type':'application/json','X-Anithix-Service-Timestamp':timestamp,'X-Anithix-Service-Nonce':nonce,'X-Anithix-Service-Signature':signature},body});
 assert.equal((await bindServiceRead({...env,ANITHIX_LOWCODE_OWNER_PROBE:'1'},fetcher)(readRequest())).status,503);
 const response=await bindServiceRead(env,fetcher)(readRequest());assert.equal(response.status,200);const result=await response.json();assert.equal(result.hash,value.hash);assert.equal(result.revision,1);assert.equal(result.product,'orbis');
 assert.notEqual((await bindServiceRead(env,fetcher)(readRequest())).status,200); // Separate function instances share durable ledger.
});

test('preview-specific owner verifier binds immutable Google subject, not email',async()=>{
 const googleSubject='verified_google_subject',claims={...base,firebase:{...base.firebase,identities:{'google.com':[googleSubject]}}};
 const verified=ownerFixture({requireGoogleSubject:true,account:{providerUserInfo:[{providerId:'google.com',rawId:googleSubject}]}});
 assert.deepEqual(await verified.verifyOwner(jwt(claims)),{uid:owner,owner:true,fresh:true,mfa:true,googleSubject});
 for(const rawId of [undefined,'different_google_subject']){
  const mismatch=ownerFixture({requireGoogleSubject:true,account:{providerUserInfo:[{providerId:'google.com',rawId}]}});
  await assert.rejects(mismatch.verifyOwner(jwt(claims)));
 }
 const noProviderClaim=ownerFixture({requireGoogleSubject:true,account:{providerUserInfo:[{providerId:'google.com',rawId:googleSubject}]}});
 await assert.rejects(noProviderClaim.verifyOwner(jwt()));
 const ambiguous=ownerFixture({requireGoogleSubject:true,account:{providerUserInfo:[{providerId:'google.com',rawId:googleSubject},{providerId:'google.com',rawId:googleSubject}]}});
 await assert.rejects(ambiguous.verifyOwner(jwt(claims)));
});

test('preview freshness code is returned only after signed Google identity and exact owner verification',async()=>{
 const googleSubject='verified_google_subject',claims={...base,auth_time:clock-301,firebase:{...base.firebase,identities:{'google.com':[googleSubject]}}};
 const account={validSince:String(clock-500),providerUserInfo:[{providerId:'google.com',rawId:googleSubject}]};
 const owner=ownerFixture({requireGoogleSubject:true,account});
 await assert.rejects(owner.verifyOwner(jwt(claims)),{code:'FRESH_MFA_REQUIRED'});assert.equal(owner.calls.length,3);
 const denied=ownerFixture({requireGoogleSubject:true,account,ownerDenied:true});
 await assert.rejects(denied.verifyOwner(jwt(claims)),e=>e.code!=='FRESH_MFA_REQUIRED');
 const revoked=ownerFixture({requireGoogleSubject:true,account:{...account,validSince:String(clock-100)}});
 await assert.rejects(revoked.verifyOwner(jwt(claims)),e=>e.code!=='FRESH_MFA_REQUIRED');
 const noMfa=ownerFixture({requireGoogleSubject:true,account});
 const googleOnly={...claims,auth_time:clock-5,firebase:{sign_in_provider:'google.com',identities:{'google.com':[googleSubject]}}};
 await assert.rejects(noMfa.verifyOwner(jwt(googleOnly)),{code:'FRESH_MFA_REQUIRED'});
});

test('preview owner lookup and owner record read overlap only after JWT verification', {timeout:3000}, async()=>{
 const subject='verified_google_subject',started=new Set();let release;
 const gate=new Promise(resolve=>{release=resolve});
 const parallelBarrier=async name=>{started.add(name);if(started.size===2)release();await gate};
 const f=ownerFixture({requireGoogleSubject:true,account:{providerUserInfo:[{providerId:'google.com',rawId:subject}]},parallelBarrier});
 const claims={...base,firebase:{...base.firebase,identities:{'google.com':[subject]}}};
 assert.deepEqual(await f.verifyOwner(jwt(claims)),{uid:owner,owner:true,fresh:true,mfa:true,googleSubject:subject});
 assert.deepEqual([...started].sort(),['lookup','owner']);
});


test('four-hour read-only MFA window is absolute and opt-in; writes, revoked and non-MFA accounts remain protected',async()=>{
 const googleSubject='google-owner-stable',firebase={...base.firebase,identities:{'google.com':[googleSubject]}},auth_time=clock-3600;
 const changes={requireGoogleSubject:true,allowReadOnlyPreview:true,account:{providerUserInfo:[{providerId:'google.com',rawId:googleSubject}],validSince:String(clock-15000)}};
 const token=jwt({...base,firebase,auth_time});const f=ownerFixture(changes);
 const verified=await f.verifyOwner(token,{readOnlyPreview:true});assert.equal(verified.fresh,false);assert.equal(verified.previewExpiresAt,auth_time+14400);
 await assert.rejects(f.verifyOwner(token),{code:'FRESH_MFA_REQUIRED'});
 await assert.rejects(ownerFixture({...changes,allowReadOnlyPreview:false}).verifyOwner(token,{readOnlyPreview:true}),{code:'FRESH_MFA_REQUIRED'});
 await assert.rejects(f.verifyOwner(jwt({...base,firebase,auth_time:clock-14401}),{readOnlyPreview:true}),{code:'FRESH_MFA_REQUIRED'});
 await assert.rejects(ownerFixture({...changes,account:{...changes.account,validSince:String(clock-100)}}).verifyOwner(token,{readOnlyPreview:true}));
 await assert.rejects(ownerFixture({...changes,account:{...changes.account,mfaInfo:[]}}).verifyOwner(token,{readOnlyPreview:true}));
 await assert.rejects(ownerFixture({...changes,ownerDenied:true}).verifyOwner(token,{readOnlyPreview:true}));
});
