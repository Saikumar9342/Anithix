'use client';
import type {User,MultiFactorError} from 'firebase/auth';
import {googleSignInWithTotp,createTotpChallenge,beginTotpEnrollment,type TotpChallenge} from './owner-totp-contract';
import {CLOUD_CONFIG,isCloudConfigured,validatePublicProducts,PUBLIC_IDS,sdkSnapshot,type PublicProducts} from '@/lib/brand-cloud-contract';
import {prepareApprovedAtomIdentity,assertApprovedAtomOnly} from './brand-contract/atom-identity-scope';
import type {BrandSnapshot} from '@/lib/brand-contract/brand-consumer.mjs';
let cached:Promise<Awaited<ReturnType<typeof init>>>|null=null;
async function init(){if(!isCloudConfigured())throw new Error('Brand service environment is not configured.');const [appSdk,authSdk,fs]=await Promise.all([import('firebase/app'),import('firebase/auth'),import('firebase/firestore')]);const name='anithix-brand-only';const app=appSdk.getApps().find(x=>x.name===name)||appSdk.initializeApp(CLOUD_CONFIG,name);return {auth:authSdk.getAuth(app),db:fs.getFirestore(app),authSdk,fs}}
const load=()=>cached||(cached=init().catch(e=>{cached=null;throw e}));
export async function signInBrandGoogle():Promise<TotpChallenge|null>{
 const {auth,authSdk}=await load();await authSdk.setPersistence(auth,authSdk.browserSessionPersistence);
 const provider=new authSdk.GoogleAuthProvider();provider.setCustomParameters({prompt:'select_account'});
 return googleSignInWithTotp(()=>authSdk.signInWithPopup(auth,provider),error=>{
  const resolver=authSdk.getMultiFactorResolver(auth,error as MultiFactorError);
  return createTotpChallenge(resolver.hints,(id,code)=>authSdk.TotpMultiFactorGenerator.assertionForSignIn(id,code),value=>resolver.resolveSignIn(value));
 });
}
/** Refresh the current owner's existing Google + TOTP session without signing out.
 * The server still checks the signed MFA claim, owner record and five-minute freshness. */
export async function reauthenticateBrandGoogle(owner:Pick<User,'uid'>):Promise<TotpChallenge|null>{
 const {auth,authSdk}=await load(),user=auth.currentUser;
 if(!user||user.uid!==owner.uid||!user.emailVerified)throw Error('Verified owner required.');
 const provider=new authSdk.GoogleAuthProvider();provider.setCustomParameters({prompt:'select_account'});
 const finish=async()=>{if(auth.currentUser?.uid!==owner.uid)throw Error('Owner changed.');const token=await auth.currentUser.getIdTokenResult(true);if(token.signInProvider!=='google.com'||token.signInSecondFactor!=='totp')throw Error('Authenticator verification required.');await verifyBrandOwner(auth.currentUser)};
 const challenge=await googleSignInWithTotp(async()=>{await authSdk.reauthenticateWithPopup(user,provider)},error=>{
  const resolver=authSdk.getMultiFactorResolver(auth,error as MultiFactorError);
  return createTotpChallenge(resolver.hints,(id,code)=>authSdk.TotpMultiFactorGenerator.assertionForSignIn(id,code),async value=>{const result=await resolver.resolveSignIn(value);if(result.user.uid!==owner.uid)throw Error('Owner changed.');await finish()});
 });
 if(!challenge)await finish();
 return challenge;
}
export const OWNER_TOTP_ENROLLMENT_ENABLED=process.env.NEXT_PUBLIC_ANITHIX_NATIVE_TOTP_ENROLLMENT==='1';
export async function ownerTotpStatus(user:User){
 await verifyBrandOwner(user);const {auth,authSdk}=await load();if(auth.currentUser?.uid!==user.uid)throw Error('Owner changed.');
 const factors=authSdk.multiFactor(user).enrolledFactors,token=await user.getIdTokenResult(true);
 return {hasFactors:factors.length>0,hasTotp:factors.some(f=>f.factorId===authSdk.TotpMultiFactorGenerator.FACTOR_ID),verifiedMfa:token.signInSecondFactor==='totp'||token.signInSecondFactor==='phone'};
}
export async function beginOwnerTotp(user:User,backupAcknowledged:boolean){
 const {auth,authSdk}=await load(),factor=authSdk.multiFactor(user),provider=new authSdk.GoogleAuthProvider();
 provider.setCustomParameters({prompt:'select_account'});
 const isCurrent=()=>auth.currentUser?.uid===user.uid&&user.emailVerified;
 return beginTotpEnrollment({
  verify:async()=>{await verifyBrandOwner(user)},isCurrent,hasFactors:()=>factor.enrolledFactors.length>0,
  reauthenticate:async()=>{await authSdk.reauthenticateWithPopup(user,provider)},
  generate:async()=>authSdk.TotpMultiFactorGenerator.generateSecret(await factor.getSession()),
  enroll:(secret,code)=>factor.enroll(authSdk.TotpMultiFactorGenerator.assertionForEnrollment(secret,code),'Anithix Studio authenticator')
 },OWNER_TOTP_ENROLLMENT_ENABLED,backupAcknowledged);
}

export async function signOutBrand(){const {auth,authSdk}=await load();await authSdk.signOut(auth)}
export async function listenBrandAuth(callback:(user:User|null)=>void,onError?:(error:Error)=>void){const {auth,authSdk}=await load();return authSdk.onAuthStateChanged(auth,callback,onError)}
/** Listen to the existing, owner-only Firebase identity and membership. Never write or expose owner data. */
export async function listenPreviewOwner(expectedUid:string,onInvalid:()=>void){
 const {auth,authSdk,fs,db}=await load();let stopped=false;
 const invalid=()=>{if(!stopped)onInvalid()};
 const authStop=authSdk.onIdTokenChanged(auth,async user=>{
  if(stopped)return;if(!user||user.uid!==expectedUid||!user.emailVerified){invalid();return}
  try{const token=await user.getIdTokenResult();if(stopped)return;if(token.signInProvider!=='google.com'||token.signInSecondFactor!=='totp')invalid()}catch{invalid()}
 },invalid);
 const ownerStop=fs.onSnapshot(fs.doc(db,'brandOwners',expectedUid),{includeMetadataChanges:true},snap=>{if(stopped||snap.metadata.fromCache)return;const data=snap.data();if(!snap.exists()||data?.uid!==expectedUid||data.enabled!==true)invalid()},invalid);
 return()=>{stopped=true;authStop();ownerStop()};
}
export async function verifyBrandOwner(user:User){const {auth,fs,db}=await load();if(auth.currentUser?.uid!==user.uid||!user.emailVerified)throw new Error('Verified Google owner account required.');const token=await user.getIdTokenResult();if(token.signInProvider!=='google.com')throw new Error('Google sign-in required.');const access=await fs.getDocFromServer(fs.doc(db,'brandOwners',user.uid));const record=access.data();if(!access.exists()||record?.enabled!==true||record.uid!==user.uid)throw new Error('Authenticated, but no provisioned owner access.');return user.uid;}
export async function currentCloudBrand():Promise<BrandSnapshot|null>{const {db,fs}=await load();const current=await fs.getDocFromServer(fs.doc(db,'brandPublished','current'));return current.exists()?sdkSnapshot(current.data()):null}
export async function getCloudDraft(user:User):Promise<{baseRevision:number;products:PublicProducts}|null>{const uid=await verifyBrandOwner(user),{db,fs}=await load();const d=await fs.getDocFromServer(fs.doc(db,'brandDrafts',uid));if(!d.exists())return null;const v=d.data();if(v.schemaVersion!==1||!Number.isSafeInteger(v.baseRevision)||v.baseRevision<0)throw new Error('Invalid stored draft');return {baseRevision:v.baseRevision,products:validatePublicProducts(v.products)}}
export async function saveCloudDraft(user:User,baseRevision:number,products:PublicProducts){const uid=await verifyBrandOwner(user),{db,fs}=await load();if(!Number.isSafeInteger(baseRevision)||baseRevision<0)throw new Error('Invalid draft revision.');const checked=validatePublicProducts(products);
// Separate requests keep each strict product validation under Firestore's 1000-expression
// ceiling. Existing saved draft remains untouched on any partial staging failure.
await Promise.all(PUBLIC_IDS.map(id=>fs.setDoc(fs.doc(db,'brandDraftStage',uid,'products',id),{baseRevision,product:checked[id]})));
// Rules compare all seven staged products to this exact final draft before accepting.
await fs.setDoc(fs.doc(db,'brandDrafts',uid),{schemaVersion:1,baseRevision,products:checked,updatedAt:fs.serverTimestamp()})}
export async function publishCloudBrand(user:User,baseRevision:number,products:PublicProducts):Promise<BrandSnapshot>{const uid=await verifyBrandOwner(user),{db,fs}=await load();const verified=validatePublicProducts(products),currentRef=fs.doc(db,'brandPublished','current'),versionRef=fs.doc(fs.collection(db,'brandVersions')),draftRef=fs.doc(db,'brandDrafts',uid);await fs.runTransaction(db,async tx=>{const [current,draft]=await Promise.all([tx.get(currentRef),tx.get(draftRef)]);const revision=current.exists()?sdkSnapshot(current.data()).revision:0;if(revision!==baseRevision)throw new Error('Published version changed. Reload before publishing.');if(!draft.exists()||draft.data().baseRevision!==baseRevision||JSON.stringify(validatePublicProducts(draft.data().products))!==JSON.stringify(verified))throw new Error('Save the reviewed draft before publishing.');const snapshot={schemaVersion:1,revision:revision+1,publishedAt:fs.serverTimestamp(),products:verified,versionId:versionRef.id};tx.set(versionRef,snapshot);tx.set(currentRef,snapshot);});const result=await currentCloudBrand();if(!result||result.revision!==baseRevision+1)throw new Error('Publication could not be verified. Check current revision before retrying.');return result;}
export async function getBrandVersions(user:User):Promise<BrandSnapshot[]>{await verifyBrandOwner(user);const {db,fs}=await load();const q=fs.query(fs.collection(db,'brandVersions'),fs.orderBy('revision','desc'),fs.limit(8));const rows=await fs.getDocsFromServer(q);return rows.docs.map(d=>sdkSnapshot(d.data()));}

export const loadBrandSdk=load;

async function verifyAtomIdentityOwner(user:User){const status=await ownerTotpStatus(user);if(!status.verifiedMfa)throw Error('Verified multifactor owner session required.')}
export async function prepareAtomIdentityDraft(user:User,base:number,local:PublicProducts){
 await verifyAtomIdentityOwner(user);const [live,stored]=await Promise.all([currentCloudBrand(),getCloudDraft(user)]);
 return prepareApprovedAtomIdentity(live,base,local,stored);
}
export async function saveAtomIdentityDraft(user:User,base:number,products:PublicProducts){
 await verifyAtomIdentityOwner(user);const [live,stored]=await Promise.all([currentCloudBrand(),getCloudDraft(user)]);
 prepareApprovedAtomIdentity(live,base,products,stored);const checked=assertApprovedAtomOnly(live,base,products);
 await saveCloudDraft(user,base,checked);
}
export async function publishAtomIdentity(user:User,base:number,products:PublicProducts){
 await verifyAtomIdentityOwner(user);const live=await currentCloudBrand(),checked=assertApprovedAtomOnly(live,base,products);
 const result=await publishCloudBrand(user,base,checked);
 if(JSON.stringify(validatePublicProducts(result.products))!==JSON.stringify(checked))throw Error('Published identity could not be verified.');
 return result;
}
