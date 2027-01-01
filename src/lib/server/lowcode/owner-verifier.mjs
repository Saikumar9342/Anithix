import {createPublicKey,verify} from 'node:crypto';
import {STUDIO_PROJECT,SAFE_ID,isRecord,fixedRequest} from './google-json.mjs';
const CERTS='https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';
const LOOKUP='https://identitytoolkit.googleapis.com/v1/accounts:lookup';
const OWNER_ROOT='https://firestore.googleapis.com/v1/projects/'+STUDIO_PROJECT+'/databases/(default)/documents/brandOwners/';
const unauthorized=()=>{throw Error('Owner verification failed')};
const seconds=()=>Math.floor(Date.now()/1000);
const b64=part=>{if(typeof part!=='string'||!part.length||!/^[A-Za-z0-9_-]+$/.test(part))unauthorized();const decoded=Buffer.from(part,'base64url');if(decoded.toString('base64url')!==part)unauthorized();return decoded};
const decode=part=>JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(b64(part)));
const timeInt=v=>Number.isSafeInteger(v)&&v>=0;
export function createStudioOwnerVerifier({apiKey,fetcher=fetch,now=seconds,maxAge=300,requireGoogleSubject=false,allowReadOnlyPreview=false}={}){
 if(typeof apiKey!=='string'||!/^AIza[\w-]{20,80}$/.test(apiKey)||!Number.isInteger(maxAge)||maxAge<30||maxAge>300)throw Error('Trusted Studio owner verifier unavailable');
 let keys=null,until=0,pending=null;
 async function loadKeys(){
  if(keys&&now()<until)return keys;
  if(!pending)pending=(async()=>{const reply=await fixedRequest(fetcher,CERTS,{},131072);if(!isRecord(reply.data)||!Object.keys(reply.data).length||Object.keys(reply.data).length>32)unauthorized();const next=new Map();
   for(const [kid,pem] of Object.entries(reply.data)){if(!/^[A-Za-z0-9_-]{1,128}$/.test(kid)||typeof pem!=='string'||pem.length>16384)unauthorized();const key=createPublicKey(pem);if(key.asymmetricKeyType!=='rsa'||(key.asymmetricKeyDetails?.modulusLength??0)<2048)unauthorized();next.set(kid,key)}
   const match=reply.headers.get('cache-control')?.match(/(?:^|[, ])max-age=(\d+)/i);const age=match?Math.min(3600,Number(match[1])):0;keys=next;until=now()+age;return next;
  })().finally(()=>{pending=null});return pending;
 }
 return async (token,{readOnlyPreview=false}={})=>{
  if(typeof token!=='string'||token.length>16384)unauthorized();
  const parts=token.split('.');if(parts.length!==3)unauthorized();const [headerPart,claimsPart,sigPart]=parts;
  const header=decode(headerPart),claims=decode(claimsPart),signature=b64(sigPart);
  const t=now();
  if(!isRecord(header)||header.alg!=='RS256'||typeof header.kid!=='string'||!SAFE_ID.test(header.kid)||header.typ!==undefined&&header.typ!=='JWT'||['jku','jwk','x5u','x5c','crit'].some(k=>Object.hasOwn(header,k)))unauthorized();
  if(!isRecord(claims)||claims.aud!==STUDIO_PROJECT||claims.iss!=='https://securetoken.google.com/'+STUDIO_PROJECT||typeof claims.sub!=='string'||!SAFE_ID.test(claims.sub)||claims.user_id!==undefined&&claims.user_id!==claims.sub||!timeInt(claims.exp)||!timeInt(claims.iat)||!timeInt(claims.auth_time)||claims.exp<=t||claims.iat>t||claims.auth_time>claims.iat||claims.exp-claims.iat>3660||claims.nbf!==undefined&&(!timeInt(claims.nbf)||claims.nbf>t)||claims.email_verified!==true||typeof claims.email!=='string'||claims.email.length>256||!isRecord(claims.firebase)||claims.firebase.sign_in_provider!=='google.com'||claims.firebase.tenant!==undefined)unauthorized();
  const hasTotp=claims.firebase.sign_in_second_factor==='totp'&&typeof claims.firebase.second_factor_identifier==='string'&&SAFE_ID.test(claims.firebase.second_factor_identifier);
  const previewOnly=requireGoogleSubject&&allowReadOnlyPreview&&readOnlyPreview===true;
  const allowedAge=previewOnly?14400:maxAge;
  const needsFresh=t-claims.auth_time>allowedAge||!hasTotp;
  // Existing lowcode verification remains unchanged. Only the separately
  // opted-in SSO path may classify freshness after authenticating the owner.
  if(!requireGoogleSubject&&needsFresh)unauthorized();
  const key=(await loadKeys()).get(header.kid);if(!key||!verify('RSA-SHA256',Buffer.from(headerPart+'.'+claimsPart,'ascii'),key,signature))unauthorized();
  const lookupRequest=()=>fixedRequest(fetcher,LOOKUP+'?key='+encodeURIComponent(apiKey),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({idToken:token})},131072);
  const ownerRequest=()=>fixedRequest(fetcher,OWNER_ROOT+encodeURIComponent(claims.sub)+'?mask.fieldPaths=uid&mask.fieldPaths=enabled',{headers:{Authorization:'Bearer '+token}},32768);
  // After signature verification, neither pinned read depends on the other.
  // Only the SSO path overlaps them; both must still pass on every request.
  const [lookup,parallelOwner]=requireGoogleSubject?await Promise.all([lookupRequest(),ownerRequest()]):[await lookupRequest(),null];
  const users=lookup.data?.users;if(!Array.isArray(users)||users.length!==1)unauthorized();const account=users[0];
  // A successful user-token account lookup excludes disabled accounts; a missing
  // validSince is never inferred as zero. Compare auth_time, not newly refreshed iat.
  if(!isRecord(account)||account.localId!==claims.sub||account.email!==claims.email||account.emailVerified!==true||account.disabled!==undefined&&account.disabled!==false||account.tenantId!==undefined||typeof account.validSince!=='string'||!/^(0|[1-9]\d{0,10})$/.test(account.validSince)||!timeInt(Number(account.validSince))||claims.auth_time<Number(account.validSince)||!Array.isArray(account.providerUserInfo)||!account.providerUserInfo.some(p=>p?.providerId==='google.com'))unauthorized();
  if(hasTotp&&(!Array.isArray(account.mfaInfo)||!account.mfaInfo.some(m=>m?.mfaEnrollmentId===claims.firebase.second_factor_identifier&&isRecord(m.totpInfo))))unauthorized();
  let googleSubject;
  if(requireGoogleSubject){
   const claimsIds=claims.firebase.identities?.['google.com'],accountIds=account.providerUserInfo.filter(p=>p?.providerId==='google.com');
   if(!Array.isArray(claimsIds)||claimsIds.length!==1||typeof claimsIds[0]!=='string'||!SAFE_ID.test(claimsIds[0])||accountIds.length!==1||accountIds[0].rawId!==claimsIds[0])unauthorized();
   googleSubject=claimsIds[0];
  }
  const owner=parallelOwner??await ownerRequest();
  const fields=owner.data?.fields;
  if(owner.data?.name!=='projects/'+STUDIO_PROJECT+'/databases/(default)/documents/brandOwners/'+claims.sub||!isRecord(fields)||Object.keys(fields).length!==2||fields.enabled?.booleanValue!==true||fields.uid?.stringValue!==claims.sub||Object.keys(fields.enabled).length!==1||Object.keys(fields.uid).length!==1)unauthorized();
  if(claims.exp<=now())unauthorized();
  if(needsFresh||now()-claims.auth_time>allowedAge){if(requireGoogleSubject)throw Object.assign(Error('Fresh Studio multifactor session required'),{code:'FRESH_MFA_REQUIRED'});unauthorized()}
  return {uid:claims.sub,owner:true,fresh:now()-claims.auth_time<=maxAge,mfa:true,...(requireGoogleSubject?{googleSubject}:{}),...(allowReadOnlyPreview&&requireGoogleSubject?{previewExpiresAt:claims.auth_time+14400}:{})};
 }
}
