import {test} from 'node:test';import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {isTotpCode,safeTotpMessage,createTotpChallenge,googleSignInWithTotp,beginTotpEnrollment} from './owner-totp-contract.ts';
const mfa={code:'auth/multi-factor-auth-required'},invalid={code:'auth/invalid-verification-code',message:'DO NOT EXPOSE private data'};
const hints=[{uid:'phone-id',factorId:'phone'},{uid:'totp-real',factorId:'totp',displayName:'private label'},{uid:'totp-backup',factorId:'totp'}];
test('existing first factor stays unchanged; official resolver flow is only entered for MFA-required error',async()=>{
 let opened=0;const make=()=>{opened++;return createTotpChallenge(hints,(id,code)=>({id,code}),async()=>{})};
 assert.equal(await googleSignInWithTotp(async()=>{},make),null);assert.equal(opened,0);
 await assert.rejects(googleSignInWithTotp(async()=>{throw invalid},make));assert.equal(opened,0);
 const challenge=await googleSignInWithTotp(async()=>{throw mfa},e=>{assert.equal(e,mfa);return make()});assert.equal(opened,1);assert.equal(challenge.options.length,2);
});
test('resolver challenge supports exact TOTP factors only, retry invalid code, cancels and cannot be replayed',async()=>{
 const calls=[];let reject=true;
 const c=createTotpChallenge(hints,(id,code)=>({id,code}),async value=>{calls.push(value);if(reject)throw invalid});
 assert.deepEqual(c.options,[{id:'totp-real',label:'Authenticator 1'},{id:'totp-backup',label:'Authenticator 2'}]);
 for(const code of ['12345','1234567','abc123',' 123456','1.2345',123456])assert.equal(isTotpCode(code),false);
 await assert.rejects(c.submit('phone-id','123456'));await assert.rejects(c.submit('forged','123456'));await assert.rejects(c.submit('totp-real','abc123'));assert.equal(calls.length,0);
 await assert.rejects(c.submit('totp-backup','123456'));reject=false;await c.submit('totp-backup','654321');
 assert.deepEqual(calls,[{id:'totp-backup',code:'123456'},{id:'totp-backup',code:'654321'}]);await assert.rejects(c.submit('totp-backup','123456'));
 assert.throws(()=>createTotpChallenge([hints[0]],()=>{},async()=>{}));
 const canceled=createTotpChallenge(hints,()=>{},async()=>{throw Error('must not call')});canceled.cancel();await assert.rejects(canceled.submit('totp-real','123456'));
 assert.equal(safeTotpMessage(invalid).includes(invalid.message),false);
});
test('duplicate sign-in submissions do not call resolver twice',async()=>{
 let finish;let calls=0;const c=createTotpChallenge(hints,()=>({}),()=>{calls++;return new Promise(r=>finish=r)});
 const pending=c.submit('totp-real','123456');await assert.rejects(c.submit('totp-real','123456'));assert.equal(calls,1);finish();await pending;
});
function fixture(overrides={}){
 const calls=[];let current=true,factors=false;
 const secret={secretKey:'SYNTHETIC-LOCAL-KEY',codeLength:6,codeIntervalSeconds:30,hashingAlgorithm:'SHA1',enrollmentCompletionDeadline:new Date(Date.now()+60000).toISOString()};
 const ops={verify:async()=>{calls.push('verify')},isCurrent:()=>current,hasFactors:()=>factors,reauthenticate:async()=>{calls.push('reauth')},generate:async()=>{calls.push('generate');return secret},enroll:async(s,c)=>{assert.equal(s,secret);assert.equal(c,'012345');calls.push('enroll');factors=true},...overrides};
 return {ops,calls,secret,disconnect:()=>{current=false},factor:()=>{factors=true}};
}
test('feature flag, explicit backup acknowledgment, verified owner and no existing factors required before generation',async()=>{
 for(const [flag,backup] of [[false,true],[true,false]]){const f=fixture();await assert.rejects(beginTotpEnrollment(f.ops,flag,backup));assert.deepEqual(f.calls,[])}
 const bad=fixture({verify:async()=>{throw Error('non-owner')}});await assert.rejects(beginTotpEnrollment(bad.ops,true,true));assert.deepEqual(bad.calls,[]);
 const existing=fixture();existing.factor();await assert.rejects(beginTotpEnrollment(existing.ops,true,true));assert.deepEqual(existing.calls,['verify']);
 const no=fixture();no.disconnect();await assert.rejects(beginTotpEnrollment(no.ops,true,true));assert.deepEqual(no.calls,[]);
});
test('explicit enrollment never enrolls before valid code/backup, fresh verification precedes exact official assertion, then secret is discarded',async()=>{
 const f=fixture(),flow=await beginTotpEnrollment(f.ops,true,true);
 assert.deepEqual(f.calls,['verify','reauth','verify','generate']);assert.equal(await flow.reveal(),f.secret.secretKey);assert.equal(flow.metadata.digits,6);assert.equal(JSON.stringify(flow).includes(f.secret.secretKey),false);
 await assert.rejects(flow.complete('12345',true));await assert.rejects(flow.complete('012345',false));assert.equal(f.calls.includes('enroll'),false);
 await flow.complete('012345',true);assert.deepEqual(f.calls,['verify','reauth','verify','generate','verify','verify','enroll']);await assert.rejects(flow.reveal());await assert.rejects(flow.complete('012345',true));
});
test('canceled, switched, expired, stale and denied enrollments fail closed with no secret disclosure',async()=>{
 const canceled=fixture(),one=await beginTotpEnrollment(canceled.ops,true,true);one.cancel();await assert.rejects(one.reveal());await assert.rejects(one.complete('012345',true));
 const disconnected=fixture(),two=await beginTotpEnrollment(disconnected.ops,true,true);disconnected.disconnect();await assert.rejects(two.reveal());await assert.rejects(two.complete('012345',true));
 const stale=fixture(),three=await beginTotpEnrollment(stale.ops,true,true);stale.factor();await assert.rejects(three.complete('012345',true));await assert.rejects(three.reveal());
 const expired=fixture();expired.secret.enrollmentCompletionDeadline=new Date(Date.now()-1).toISOString();await assert.rejects(beginTotpEnrollment(expired.ops,true,true));
 let verifies=0;const denied=fixture({verify:async()=>{if(++verifies===3)throw Error('owner revoked')}});const four=await beginTotpEnrollment(denied.ops,true,true);await assert.rejects(four.complete('012345',true));assert.equal(denied.calls.includes('enroll'),false);await assert.rejects(four.reveal());
});
test('both real Studio login entrypoints call shared resolver; enrollment is isolated and no secret logging/storage/clipboard',()=>{
 const source=path=>readFileSync(new URL(path,import.meta.url),'utf8');
 for(const page of ['../components/brand/UiConsole.tsx','../components/brand/CloudBrandConsole.tsx']){const t=source(page);assert.match(t,/setTotpChallenge\(await (?:auth|cloud)\.signInBrandGoogle\(\)\)/);assert.match(t,/<OwnerTotpChallenge/)}
 const client=source('./firebase-brand-client.ts');assert.match(client,/getMultiFactorResolver/);assert.match(client,/assertionForSignIn/);assert.match(client,/reauthenticateWithPopup/);assert.match(client,/TotpMultiFactorGenerator\.generateSecret/);assert.match(client,/assertionForEnrollment/);
 const enrollment=source('../components/studio-platform/OwnerTotpEnrollment.tsx'),panel=source('../components/studio-platform/NativeGeometryPanel.tsx');
 assert.match(panel,/NATIVE_DESIGN_CLOUD_ENABLED&&OWNER_TOTP_ENROLLMENT_ENABLED&&user&&!ready&&!busy/);
 assert.match(enrollment,/beginOwnerTotp\(user,backup\)/);assert.doesNotMatch(enrollment,/console\.|localStorage|sessionStorage|clipboard|fetch\(|generateQrCodeUrl/);
});
