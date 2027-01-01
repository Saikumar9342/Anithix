import {assertDistinctPreviewKeys,createAssertionSigner,createAssertionVerifier,studioAssertion,identityOf,linkProofHash,randomHex,nowSeconds,ID,NONCE,NO_LINK,CHALLENGE,ORBIS,exact,opaqueCode} from './assertion.mjs';
import {readBoundedJson} from '../lowcode/review-route.mjs';
import {fixedRequest} from '../lowcode/google-json.mjs';
const reply=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'}});
const denied=(status,code='PRIVATE_PREVIEW_UNAVAILABLE')=>reply({error:'Private preview unavailable',code},status);
const endpoint=Object.freeze({'link-request':ORBIS+'/api/preview-sso/v1/link/request','link-status':ORBIS+'/api/preview-sso/v1/link/status','link-confirm':ORBIS+'/api/preview-sso/v1/link/confirm','preview-exchange':ORBIS+'/api/preview-sso/v1/exchange',revoke:ORBIS+'/api/preview-sso/v1/link/revoke'});
const validLink=id=>typeof id==='string'&&NONCE.test(id)&&id!==NO_LINK;
const validChallenge=v=>typeof v==='string'&&CHALLENGE.test(v);
function publicLink(state){
 if(state.state==='none')return null;
 return {state:state.state,linkId:state.linkId,...(state.subject?{identity:{subject:state.subject,tenant:state.tenant,provider:state.provider}}:{}),...(state.state==='approved'?{proofHash:linkProofHash(state)}:{})};
}
// Sole durable authority is Orbis. Studio does not store mappings, challenges,
// tickets, replay records or a service account; both sides are independently
// authenticated, and Orbis must enforce persistent CAS/revocation/replay.
export function createStudioPreviewBroker({enabled=()=>false,verifyOwner,studioPrivateKey,orbisPublicKey,fetcher=fetch,now=nowSeconds}={}){
 let sign,verifyState;try{assertDistinctPreviewKeys(studioPrivateKey,orbisPublicKey);sign=createAssertionSigner(studioPrivateKey,now);verifyState=createAssertionVerifier(orbisPublicKey,now)}catch{/* Fail closed */}
 const ready=()=>enabled()&&!!verifyOwner&&!!sign&&!!verifyState;
 async function remote(purpose,{studioOwner,googleSubject,identity,linkId,challenge}){
  const envelope=sign(studioAssertion({purpose,studioOwner,googleSubject,identity,linkId,challenge,clock:now()}));
  const result=await fixedRequest(fetcher,endpoint[purpose],{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(envelope),credentials:'omit'},8192);
  if(result.missing)throw Error('Product preview unavailable');return result.data;
 }
 async function status(studioOwner,googleSubject){
  const challenge=randomHex(32),result=await remote('link-status',{studioOwner,googleSubject,linkId:NO_LINK,challenge});
  if(!exact(result,['assertion']))throw Error('Invalid product link response');
  const state=verifyState(result.assertion,'link-state');
  if(state.studioOwner!==studioOwner||state.googleSubject!==googleSubject||state.challenge!==challenge)throw Error('Product state binding mismatch');
  return state;
 }
 return async function ownerHandler(req){
  if(!ready())return denied(503,'SSO_NOT_PROVISIONED');if(req.method!=='POST')return denied(405,'INVALID_REQUEST');
  const auth=req.headers.get('authorization')||'';if(auth.length>16384||!/^Bearer [\w-]+\.[\w-]+\.[\w-]+$/.test(auth))return denied(401,'OWNER_VERIFICATION_FAILED');
  let reqBody;try{reqBody=await readBoundedJson(req,4096)}catch{return denied(400,'INVALID_REQUEST')}
  const operation=reqBody?.operation;
  // Only exactly-shaped status and read-only exchange requests may reuse the established MFA window.
  const openPreview=operation==='preview-open'&&exact(reqBody,['operation','challenge'])&&validChallenge(reqBody.challenge);
  const readOnlyPreview=openPreview||(operation==='status'&&exact(reqBody,['operation']))||(operation==='preview'&&exact(reqBody,['operation','linkId','challenge'])&&validLink(reqBody.linkId)&&validChallenge(reqBody.challenge));
  let owner;try{owner=await verifyOwner(auth.slice(7),{readOnlyPreview})}catch(e){return denied(401,e?.code==='FRESH_MFA_REQUIRED'?'FRESH_MFA_REQUIRED':'OWNER_VERIFICATION_FAILED')}
  if(owner?.owner!==true||owner?.mfa!==true||typeof owner.uid!=='string'||!ID.test(owner.uid)||typeof owner.googleSubject!=='string'||!ID.test(owner.googleSubject))return denied(403,'OWNER_VERIFICATION_FAILED');
  const previewExpiresAt=Number.isSafeInteger(owner.previewExpiresAt)&&owner.previewExpiresAt>now()&&owner.previewExpiresAt<=now()+14400?owner.previewExpiresAt:null;
  if(owner.fresh!==true&&(!readOnlyPreview||!previewExpiresAt))return denied(401,'FRESH_MFA_REQUIRED');
  const windowMetadata=previewExpiresAt?{previewExpiresAt}:{};
  const studioOwner=owner.uid,googleSubject=owner.googleSubject;
  try{
   if(operation==='status'&&exact(reqBody,['operation'])){const current=await status(studioOwner,googleSubject);if(owner.fresh!==true&&current.state!=='active')return denied(401,'FRESH_MFA_REQUIRED');return reply({link:publicLink(current),...windowMetadata})}
   if(operation==='start'&&exact(reqBody,['operation','confirm'])&&reqBody.confirm===true){
    const current=await status(studioOwner,googleSubject);if(!['none','revoked'].includes(current.state))return denied(409,'LINK_ALREADY_EXISTS');
    const linkId=randomHex(16),challenge=randomHex(32),clock=now();
    const result=await remote('link-request',{studioOwner,googleSubject,linkId,challenge});
    if(!exact(result,['interactionCode','expiresAt'])||!opaqueCode(result.interactionCode)||!Number.isSafeInteger(result.expiresAt)||result.expiresAt<=now()||result.expiresAt>clock+300)throw Error('Invalid product interaction');
    return reply({linkId,interactionCode:result.interactionCode,expiresAt:result.expiresAt});
   }
   if(operation==='confirm'&&exact(reqBody,['operation','linkId','proofHash','confirm'])&&validLink(reqBody.linkId)&&validChallenge(reqBody.proofHash)&&reqBody.confirm===true){
    const state=await status(studioOwner,googleSubject);
    if(state.state!=='approved'||state.linkId!==reqBody.linkId||linkProofHash(state)!==reqBody.proofHash)return denied(409,'LINK_STATE_CHANGED');
    const result=await remote('link-confirm',{studioOwner,googleSubject,identity:identityOf(state),linkId:state.linkId,challenge:state.linkChallenge});
    if(!exact(result,['ok'])||result.ok!==true)throw Error('Product confirmation unavailable');
    const confirmed=await status(studioOwner,googleSubject);if(confirmed.state!=='active'||confirmed.linkId!==state.linkId||linkProofHash(confirmed)!==reqBody.proofHash)throw Error('Link confirmation unverified');
    return reply({link:publicLink(confirmed),...windowMetadata});
   }
   if(openPreview||(operation==='preview'&&exact(reqBody,['operation','linkId','challenge'])&&validLink(reqBody.linkId)&&validChallenge(reqBody.challenge))){
    const state=await status(studioOwner,googleSubject);
    if(openPreview&&state.state!=='active'){if(owner.fresh!==true)return denied(401,'FRESH_MFA_REQUIRED');return reply({link:publicLink(state),...windowMetadata})}
    if(state.state!=='active'||(!openPreview&&state.linkId!==reqBody.linkId))return denied(409,'LINK_REQUIRED');
    // A 30-second ticket can create a 300-second product session. Stop issuing in the final 330 seconds, so even a last-second redemption cannot overrun the authorized four-hour ceiling.
    if(previewExpiresAt&&now()+330>=previewExpiresAt)return denied(401,'FRESH_MFA_REQUIRED');
    const result=await remote('preview-exchange',{studioOwner,googleSubject,identity:identityOf(state),linkId:state.linkId,challenge:reqBody.challenge});
    if(!exact(result,['code','expiresAt'])||!opaqueCode(result.code)||!Number.isSafeInteger(result.expiresAt)||result.expiresAt<=now()||result.expiresAt>now()+30)throw Error('Invalid product preview ticket');
    if(previewExpiresAt&&result.expiresAt+300>previewExpiresAt)return denied(401,'FRESH_MFA_REQUIRED');
    // Product owns issuance and redemption; it must transactionally re-check
    // active state at each step so a concurrent revoke denies ticket redemption.
    return reply({code:result.code,expiresAt:result.expiresAt,...windowMetadata,...(openPreview?{link:publicLink(state)}:{})});
   }
   if(operation==='revoke'&&exact(reqBody,['operation','linkId','confirm'])&&validLink(reqBody.linkId)&&reqBody.confirm===true){
    const state=await status(studioOwner,googleSubject);
    if(state.linkId!==reqBody.linkId||!['requested','approved','active','revoked'].includes(state.state))return denied(409,'LINK_STATE_CHANGED');
    if(state.state!=='revoked'){
     const result=await remote('revoke',{studioOwner,googleSubject,identity:identityOf(state),linkId:state.linkId,challenge:state.linkChallenge});
     if(!exact(result,['ok'])||result.ok!==true)throw Error('Product revocation unconfirmed');
    }
    const revoked=await status(studioOwner,googleSubject);if(revoked.state!=='revoked'||revoked.linkId!==state.linkId)throw Error('Product revocation unconfirmed');
    return reply({link:publicLink(revoked),productConfirmed:true});
   }
   return denied(400,'INVALID_REQUEST');
  }catch{
   // Studio has no duplicate persistence; never report revoke succeeded during
   // a product outage. New exchanges fail closed and existing preview TTL is short.
   return operation==='revoke'?reply({error:'Product revocation not confirmed',code:'REVOCATION_UNCONFIRMED',productConfirmed:false},503):denied(503,'PRODUCT_UNAVAILABLE');
  }
 };
}
