/** Browser-side selector for the dedicated, owner-linked Orbis preview SSO flow.
 * This module never accepts or handles a Firebase token, password or product data. */
export const ORBIS_PREVIEW_SSO_ORIGIN='https://orbis.anithix.com';
export const ORBIS_PREVIEW_LINK_URL=ORBIS_PREVIEW_SSO_ORIGIN+'/preview-link';
export const ORBIS_PREVIEW_SSO_PATH='/api/preview-sso/v1/orbis';
const exact=(value,keys)=>!!value&&typeof value==='object'&&!Array.isArray(value)&&Object.keys(value).length===keys.length&&keys.every(k=>Object.hasOwn(value,k));
const idOk=v=>typeof v==='string'&&/^[a-f0-9]{32}$/.test(v)&&!/^0+$/.test(v);
const shaOk=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
const codeOk=v=>typeof v==='string'&&/^[A-Za-z0-9_-]{42}[AEIMQUYcgkosw048]$/.test(v);
const reqOk=idOk;
const nonceOk=v=>typeof v==='string'&&/^[a-f0-9]{32}$/.test(v);
const expiryOk=(v,now,max)=>Number.isSafeInteger(v)&&v>now-2&&v<=now+max+5;
const types=Object.freeze(['requested','approved','active','revoked']);
const wire=['type','schemaVersion','productId','nonce','requestId'];
export function readSsoLink(value){
 if(!exact(value,['link'])&&!exact(value,['link','previewExpiresAt']))throw Error('Invalid preview link status');
 const link=value.link;if(link===null)return null;
 if(!link||typeof link!=='object'||Array.isArray(link)||!Object.keys(link).every(k=>['state','linkId','identity','proofHash'].includes(k))||!types.includes(link.state)||!idOk(link.linkId))throw Error('Invalid preview link status');
 if(link.identity!==undefined&&(!exact(link.identity,['subject','tenant','provider'])||typeof link.identity.subject!=='string'||link.identity.subject.length<1||link.identity.subject.length>128||link.identity.provider!=='google.com'||!(link.identity.tenant===null||typeof link.identity.tenant==='string'&&link.identity.tenant.length<=128)))throw Error('Invalid link identity');
 if(link.proofHash!==undefined&&!shaOk(link.proofHash)||link.state==='approved'&&!shaOk(link.proofHash))throw Error('Invalid link proof');
 // Discard private provider-subject metadata before entering component state.
 return {state:link.state,linkId:link.linkId,...(link.state==='approved'?{proofHash:link.proofHash}:{})};
}
export function readLinkStart(v,now=Math.floor(Date.now()/1000)){
 if(!exact(v,['linkId','interactionCode','expiresAt'])||!idOk(v.linkId)||!codeOk(v.interactionCode)||!expiryOk(v.expiresAt,now,300))throw Error('Invalid linking response');
 return {linkId:v.linkId,interactionCode:v.interactionCode,expiresAt:v.expiresAt};
}
export function readPreviewTicket(v,now=Math.floor(Date.now()/1000)){
 if((!exact(v,['code','expiresAt'])&&!exact(v,['code','expiresAt','previewExpiresAt']))||!codeOk(v.code)||!expiryOk(v.expiresAt,now,30))throw Error('Invalid preview response');
 return {code:v.code,expiresAt:v.expiresAt};
}
export function readPreviewWindow(v,now=Math.floor(Date.now()/1000)){
 const end=v?.previewExpiresAt;if(end===undefined)return null;if(!Number.isSafeInteger(end)||end<=now||end>now+14405)throw Error("Invalid preview security window");return end;
}
export function readSsoChallenge(event,frame,nonce){
 const d=event?.data;if(!frame||event?.source!==frame||event.origin!==ORBIS_PREVIEW_SSO_ORIGIN||!nonceOk(nonce)||!exact(d,[...wire,'challenge'])||d.type!=='ANITHIX_PREVIEW_SSO_CHALLENGE'||d.schemaVersion!==1||d.productId!=='orbis'||d.nonce!==nonce||!reqOk(d.requestId)||!shaOk(d.challenge))return null;
 return {nonce:d.nonce,requestId:d.requestId,challenge:d.challenge};
}
export function ssoCodeMessage(challenge,ticket,now=Math.floor(Date.now()/1000)){
 if(!exact(challenge,['nonce','requestId','challenge'])||!nonceOk(challenge.nonce)||!reqOk(challenge.requestId)||!shaOk(challenge.challenge))throw Error('Invalid preview challenge');
 return {type:'ANITHIX_PREVIEW_SSO_CODE',schemaVersion:1,productId:'orbis',...challenge,...readPreviewTicket(ticket,now)};
}
export function readSsoResult(event,frame,nonce,requestId){
 const d=event?.data;if(!frame||event?.source!==frame||event.origin!==ORBIS_PREVIEW_SSO_ORIGIN||!nonceOk(nonce)||!exact(d,[...wire,'state'])||d.type!=='ANITHIX_PREVIEW_SSO_RESULT'||d.schemaVersion!==1||d.productId!=='orbis'||d.nonce!==nonce||!reqOk(d.requestId)||d.requestId!==requestId||!['active','failed'].includes(d.state))return null;
 return d.state;
}
