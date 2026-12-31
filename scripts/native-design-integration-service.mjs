/** Disposable QA only. No Firebase production requests, real owner identities,
 * credentials, hosted services or private records. Uses actual Studio persistence
 * logic and exact GET route code, with network transport pinned to a loopback
 * Firestore emulator. All mutations are fixed synthetic QA steps. */
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {createServer} from 'node:http';
import {join,resolve} from 'node:path';
import {tmpdir} from 'node:os';
const mode=process.argv[2];
if(process.env.ANITHIX_NATIVE_INTEGRATION_TEST!=='1'||!['--serve','--self-test'].includes(mode))throw Error('Explicit disposable integration mode required');
const host=process.env.FIRESTORE_EMULATOR_HOST;
if(!/^127\.0\.0\.1:\d{4,5}$/.test(host??''))throw Error('Loopback Firestore emulator required');
const emulatorPort=Number(host.split(':')[1]);if(emulatorPort<1024||emulatorPort>65535)throw Error('Invalid emulator port');
const projectId=process.env.ANITHIX_NATIVE_QA_PROJECT??'demo-anithix-brand';
if(!['demo-anithix-brand','demo-anithix-native-integration'].includes(projectId))throw Error('Only isolated demo project allowed');
const endpoint='http://127.0.0.1:18781',restPrefix='http://'+host+'/v1/projects/'+projectId+'/databases/(default)/documents/';
const output=resolve(process.env.ANITHIX_NATIVE_QA_OUTPUT??join(tmpdir(),'atom-native-live-snapshots.json'));
const depRoot=process.env.ANITHIX_EMULATOR_DEPS;
const require=createRequire(depRoot?join(resolve(depRoot),'package.json'):import.meta.url);
const fs=require('firebase/firestore'),{initializeTestEnvironment,assertFails}=require('@firebase/rules-unit-testing');
// Synthetic values satisfy the production handler's fixed configuration guard.
// All outbound production URLs are intercepted and asserted before transport.
Object.assign(process.env,{NEXT_PUBLIC_ANITHIX_BRAND_CLOUD:'1',NEXT_PUBLIC_ANITHIX_DESIGN_CLOUD:'1',NEXT_PUBLIC_ANITHIX_NATIVE_DESIGN_CLOUD:'1',NEXT_PUBLIC_FIREBASE_PROJECT_ID:'anithix-studio',NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN:'anithix-studio.firebaseapp.com',NEXT_PUBLIC_FIREBASE_API_KEY:'AIza'+('QA'.repeat(14)),NEXT_PUBLIC_FIREBASE_APP_ID:'1:123456789:web:abc123'});
const {createNativeDesignStore}=await import('../src/lib/native-design-store.ts');
const {NATIVE_DEFAULT_PRODUCTS,createNativeDesignDraft,validateNativeSnapshot}=await import('../src/lib/design-contract/native-consumer.mjs');
const {DESIGN_PRODUCT_IDS,ATOM_DESIGN_DEFAULT,WEBSITE_DESIGN_DEFAULT}=await import('../src/lib/design-contract/website-profile.mjs');
const {presetDesign}=await import('../src/lib/design-contract/design-consumer.mjs');
const {GET:nativeGET}=await import('../src/app/api/design/native/v1/route.ts');
const {GET:appearanceGET}=await import('../src/app/api/design/v1/route.ts');
const fixtures=JSON.parse(readFileSync(new URL('../src/lib/design-contract/fixtures/native-design-v1.json',import.meta.url),'utf8'));
const base=NATIVE_DEFAULT_PRODUCTS,alternate=fixtures.alternate.products,uid='qa-native-owner';
assert.deepEqual(fixtures.defaults.products,base);
const checks=[],snapshots=[],etags=[];
const check=(name)=>{checks.push(name);console.log('PASS',name)};
let phase='boot',currentRevision=0,appearanceSnapshot=null,env,server,ownerStore,stopping=false,queue=Promise.resolve();
function evidence(){writeFileSync(output,JSON.stringify({source:'actual Studio GET handler + isolated Firebase emulator',schemaVersion:1,selection:'synthetic MFA owner auth-rule context',snapshots,etags,appearanceSnapshot,checks},null,2)+'\n')}
// Only the exact two trusted production handler URLs can be translated. This
// shim is installed inside this test process, never in production route code.
async function readRoute(kind,{offline=false}={}){
 const name=kind==='native'?'nativeDesignPublished/current':'designPublished/current',handler=kind==='native'?nativeGET:appearanceGET;
 const expected='https://firestore.googleapis.com/v1/projects/anithix-studio/databases/(default)/documents/'+name;
 const original=globalThis.fetch;let requests=0;
 globalThis.fetch=async (input,init)=>{
  const url=new URL(input instanceof Request?input.url:String(input));
  requests++;
  assert.equal(url.origin+url.pathname,expected,'Unexpected outbound URL blocked before network');
  assert.deepEqual([...url.searchParams.keys()],['key']);assert.equal(url.searchParams.get('key'),process.env.NEXT_PUBLIC_FIREBASE_API_KEY);
  assert.equal(init?.redirect,'error');assert(!init?.method||init.method==='GET');
  if(offline)throw Error('Simulated isolated transport interruption');
  return original(restPrefix+name,{method:'GET',signal:init?.signal,redirect:'error'});
 };
 try {
  const response=await handler();
  assert.equal(requests,1,'Actual route must attempt exactly one bounded trusted read');
  const raw=await response.text();return {status:response.status,headers:Object.fromEntries(response.headers),raw};
 }finally{globalThis.fetch=original}
}
function body(r){return JSON.parse(r.raw)}
async function verifyCurrent(revision,products){
 const result=await readRoute('native');assert.equal(result.status,200);assert.equal(result.headers.etag,'"native-design-v'+revision+'"');assert.match(result.headers['cache-control'],/^public, max-age=60/);
 const value=validateNativeSnapshot(body(result));assert.equal(value.revision,revision);assert.deepEqual(value.products,products);
 assert.deepEqual(Object.keys(value).sort(),['schemaVersion','revision','publishedAt','products'].sort());
 snapshots.push(value);etags.push(result.headers.etag);check('actual public GET revision '+revision+' exact and bounded');evidence();return result;
}
async function publish(baseRevision,products){
 const exported=createNativeDesignDraft(baseRevision,products);assert.equal(exported.baseRevision,baseRevision);assert.deepEqual(exported.products,products);
 // This exact object is the source of the Studio Geometry JSON download.
 await ownerStore.save(exported.baseRevision,exported.products);
 const before=await ownerStore.read();assert.deepEqual(before.draft,{baseRevision,products});
 const published=await ownerStore.publish(baseRevision,products);assert.equal(published.revision,baseRevision+1);assert.deepEqual(published.products,products);
 const after=await ownerStore.read();assert.equal(after.published.revision,baseRevision+1);assert.deepEqual(after.versions[0],published);
 currentRevision=published.revision;check('canonical export, private save, transaction and immutable history revision '+currentRevision);
 return verifyCurrent(currentRevision,products);
}
async function setup(){
 env=await initializeTestEnvironment({projectId,firestore:{host:'127.0.0.1',port:emulatorPort,rules:readFileSync(new URL('../firebase/firestore.rules',import.meta.url),'utf8')}});
 await env.clearFirestore();await env.withSecurityRulesDisabled(c=>fs.setDoc(fs.doc(c.firestore(),'brandOwners',uid),{uid,enabled:true}));
 const claims={email_verified:true,firebase:{sign_in_provider:'google.com',sign_in_second_factor:'totp'}};
 const owner=env.authenticatedContext(uid,claims).firestore(),anon=env.unauthenticatedContext().firestore();
 const noMfa=env.authenticatedContext(uid,{...claims,firebase:{sign_in_provider:'google.com'}}).firestore(),other=env.authenticatedContext('other-qa-user',claims).firestore();
 ownerStore=createNativeDesignStore({db:owner,fs,uid});
 const bad={atom:{...base.atom,geometry:{...base.atom.geometry,navBridgePx:25}}};
 for(const db of [anon,noMfa,other]){
  await assertFails(createNativeDesignStore({db,fs,uid}).save(0,base));
  await assertFails(fs.setDoc(fs.doc(db,'nativeDesignPublished/current'),{schemaVersion:1,revision:1,products:base,versionId:'forged',publishedAt:fs.serverTimestamp()}));
 }
 await assert.rejects(()=>ownerStore.save(0,bad));
 await assertFails(fs.setDoc(fs.doc(owner,'nativeDesignDrafts',uid),{schemaVersion:1,baseRevision:0,products:bad,updatedAt:fs.serverTimestamp()}));
 await assert.rejects(()=>ownerStore.publish(0,base));check('anonymous/non-MFA/other writes, invalid shape and unsaved publish denied');
 const absent=await readRoute('native');assert.equal(absent.status,503);assert.equal(absent.headers['cache-control'],'no-store');check('unpublished actual route fails closed');
 await publish(0,base);
 await assert.rejects(()=>ownerStore.publish(0,base));check('stale transaction rejected');
 await assertFails(fs.getDoc(fs.doc(anon,'nativeDesignDrafts',uid)));
 const history=(await ownerStore.read()).versions;
 assert.equal(history.length,1);
 const q=await fs.getDocs(fs.collection(owner,'nativeDesignVersions'));assert.equal(q.size,1);
 await assertFails(fs.updateDoc(q.docs[0].ref,{revision:99}));await assertFails(fs.deleteDoc(q.docs[0].ref));check('draft private and version history immutable');
 // Separate synthetic appearance catalog; every product except Atom is an
 // illustrative local profile and no production revision is read or mutated.
 const products=Object.fromEntries(DESIGN_PRODUCT_IDS.map(id=>[id,id==='atom'?ATOM_DESIGN_DEFAULT:id==='anithix'?WEBSITE_DESIGN_DEFAULT:presetDesign('native')]));
 await Promise.all(DESIGN_PRODUCT_IDS.map(id=>fs.setDoc(fs.doc(owner,'designDraftStage',uid,'products',id),{baseRevision:0,product:products[id]})));
 await fs.setDoc(fs.doc(owner,'designDrafts',uid),{schemaVersion:1,baseRevision:0,products,updatedAt:fs.serverTimestamp()});
 const versionRef=fs.doc(fs.collection(owner,'designVersions')),batch=fs.writeBatch(owner);
 const snapshot={schemaVersion:1,revision:1,versionId:versionRef.id,products,publishedAt:fs.serverTimestamp()};
 batch.set(versionRef,snapshot);batch.set(fs.doc(owner,'designPublished/current'),snapshot);await batch.commit();
 const appResult=await readRoute('appearance');assert.equal(appResult.status,200);appearanceSnapshot=body(appResult);
 assert.deepEqual(appearanceSnapshot.products.atom,ATOM_DESIGN_DEFAULT);check('actual appearance GET published approved Atom palette');
 for(const path of ['brandPublished/current','uiPublished/current'])assert.equal((await fs.getDoc(fs.doc(anon,path))).exists(),false);
 check('brand and UI stores untouched');phase='default';evidence();
}
async function stage(next){
 if(next==='alternate'&&phase==='default'){
  await publish(1,alternate);phase='alternate';
 }else if(next==='stale'&&phase==='alternate'){
  phase='stale';check('test-only stale response replays captured revision 1; current revision 2 remains immutable');
 }else if(next==='rollback'&&(phase==='stale'||phase==='alternate')){
  const prior=(await ownerStore.read()).versions.find(v=>v.revision===1);assert(prior);assert.deepEqual(prior.products,base);
  await publish(2,prior.products);phase='rollback';
 }else if(next==='offline'&&phase==='rollback'){
  phase='offline';const r=await readRoute('native',{offline:true});assert.equal(r.status,503);assert.equal(r.headers['cache-control'],'no-store');check('actual handler returns 503/no-store on transport interruption');
 }else if(next==='online'&&phase==='offline'){
  phase='online';const r=await readRoute('native');assert.equal(r.status,200);assert.equal(body(r).revision,3);check('actual handler restored revision 3');
 }else throw Error('Invalid fixed QA stage order');
 evidence();return {phase,revision:currentRevision};
}
function respond(res,status,value,headers={}){res.writeHead(status,{'content-type':'application/json; charset=utf-8','cache-control':'no-store',...headers});res.end(typeof value==='string'?value:JSON.stringify(value))}
async function handle(req,res){
 try{
  if(req.method==='GET'&&req.url==='/qa/native/status')return respond(res,200,{phase,revision:currentRevision});
  if(req.url==='/api/design/native/v1'||req.url==='/api/design/v1'){
   if(req.method!=='GET')return respond(res,405,{error:'Read only'},{allow:'GET'});
   if(req.url==='/api/design/native/v1'&&phase==='stale')return respond(res,200,snapshots[0],{etag:etags[0]});
   const result=await readRoute(req.url==='/api/design/native/v1'?'native':'appearance',{offline:req.url==='/api/design/native/v1'&&phase==='offline'});
   return respond(res,result.status,result.raw,result.headers);
  }
  if(req.method==='POST'&&/^\/qa\/native\/stage\/(alternate|stale|rollback|offline|online)$/.test(req.url??'')){
   if(Number(req.headers['content-length']??0)!==0)return respond(res,400,{error:'Fixed empty QA controls only'});
   for await(const chunk of req){if(chunk.length)return respond(res,400,{error:'Fixed empty QA controls only'})}
   try{return respond(res,200,await stage(req.url.split('/').pop()))}catch(e){console.error('QA stage failure',e);return respond(res,409,{error:'Invalid QA transition'})}
  }
  return respond(res,404,{error:'Local QA path not found'});
 }catch(e){console.error('QA request failed',e);return respond(res,500,{error:'Local QA failure'})}
}
async function close(){if(stopping)return;stopping=true;if(server){server.closeAllConnections();await new Promise(done=>server.close(done))}await env?.cleanup()}
try{
 await setup();
 server=createServer((req,res)=>{queue=queue.then(()=>handle(req,res),()=>handle(req,res));});
 await new Promise((done,fail)=>{server.once('error',fail);server.listen(18781,'127.0.0.1',done)});
 console.log('NATIVE_QA_READY',endpoint,'phase',phase,'evidence',output);
 if(mode==='--self-test'){
  const get=async()=>{const r=await fetch(endpoint+'/api/design/native/v1');return {status:r.status,etag:r.headers.get('etag'),json:await r.json()}};
  const advance=async phase=>{const r=await fetch(endpoint+'/qa/native/stage/'+phase,{method:'POST'});assert.equal(r.status,200);return r.json()};
  const one=await get();assert.equal(one.json.revision,1);
  assert.equal((await fetch(endpoint+'/api/design/native/v1',{method:'POST'})).status,405);
  assert.equal((await advance('alternate')).revision,2);assert.equal((await get()).json.revision,2);
  assert.equal((await advance('stale')).revision,2);assert.deepEqual((await get()).json,one.json);
  assert.equal((await advance('rollback')).revision,3);assert.deepEqual((await get()).json.products,one.json.products);
  await advance('offline');assert.equal((await get()).status,503);
  await advance('online');assert.equal((await get()).json.revision,3);
  check('loopback HTTP endpoint publication, stale, rollback, offline and restore sequence passed');evidence();await close();
 }else{
  process.once('SIGTERM',()=>close().then(()=>process.exit(0)));process.once('SIGINT',()=>close().then(()=>process.exit(0)));
 }
}catch(e){console.error(e);await close();process.exitCode=1}
