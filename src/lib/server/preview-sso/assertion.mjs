import {createPrivateKey,createPublicKey,sign,verify,createHash,randomBytes} from 'node:crypto';
export const STUDIO='https://studio.anithix.com';
export const ORBIS='https://orbis.anithix.com';
export const ID=/^[A-Za-z0-9_-]{1,128}$/;
export const NONCE=/^[a-f0-9]{32}$/;
export const CHALLENGE=/^[a-f0-9]{64}$/;
export const NO_LINK='0'.repeat(32);
export const PURPOSES=Object.freeze(['link-request','link-status','link-state','link-confirm','preview-exchange','revoke']);
export const STATES=Object.freeze(['none','requested','approved','active','revoked']);
export const nowSeconds=()=>Math.floor(Date.now()/1000);
export const randomHex=n=>randomBytes(n).toString('hex');
export const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
export const plain=v=>v!==null&&typeof v==='object'&&Object.getPrototypeOf(v)===Object.prototype;
export const exact=(v,keys)=>plain(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
const fields=['schemaVersion','iss','aud','product','purpose','studioOwner','subject','tenant','provider','googleSubject','linkId','jti','iat','exp','challenge'];
const validId=v=>typeof v==='string'&&ID.test(v);
const hex=(regex,v)=>typeof v==='string'&&regex.test(v);
export const opaqueCode=v=>typeof v==='string'&&/^[A-Za-z0-9_-]{43}$/.test(v)&&Buffer.from(v,'base64url').length===32&&Buffer.from(v,'base64url').toString('base64url')===v;
function validate(payload,clock,purpose){
 const stateProof=payload?.purpose==='link-state',ordered=stateProof?[...fields,'state','linkChallenge']:fields;
 if(!exact(payload,ordered)||payload.schemaVersion!==1||payload.product!=='orbis'||!PURPOSES.includes(payload.purpose)||purpose&&payload.purpose!==purpose||!validId(payload.studioOwner)||!validId(payload.googleSubject)||!hex(NONCE,payload.linkId)||!hex(NONCE,payload.jti)||!hex(CHALLENGE,payload.challenge)||!Number.isSafeInteger(payload.iat)||!Number.isSafeInteger(payload.exp)||payload.iat>clock||payload.exp<=clock||payload.exp-payload.iat>30||payload.exp<=payload.iat)throw Error('Invalid preview assertion');
 if(payload.iss!==(stateProof?ORBIS:STUDIO)||payload.aud!==(stateProof?STUDIO:ORBIS))throw Error('Invalid preview audience');
 if(stateProof&&(!STATES.includes(payload.state)||!(payload.state==='none'?payload.linkChallenge===null:hex(CHALLENGE,payload.linkChallenge))))throw Error('Invalid product link state');
 if(payload.purpose==='link-status'||stateProof&&payload.state==='none'){if(payload.linkId!==NO_LINK)throw Error('Invalid status sentinel')}else if(payload.linkId===NO_LINK)throw Error('Invalid link ID');
 const empty=payload.subject===null&&payload.tenant===null&&payload.provider===null;
 const linked=validId(payload.subject)&&(payload.tenant===null||validId(payload.tenant))&&payload.provider==='google.com';
 if(payload.purpose==='link-request'||payload.purpose==='link-status'||stateProof&&['none','requested'].includes(payload.state)){
  if(!empty)throw Error('Unexpected product identity');
 }else if(payload.purpose==='revoke'||stateProof&&payload.state==='revoked'){if(!empty&&!linked)throw Error('Invalid revoked identity')}
 else if(!linked)throw Error('Invalid linked identity');
 return Object.fromEntries(ordered.map(k=>[k,payload[k]]));
}
function key(pem,privateKey){const input=typeof pem==="string"&&pem.includes("\\n")?pem.replaceAll("\\n","\n"):pem;const result=privateKey?createPrivateKey(input):createPublicKey(input);if(result.asymmetricKeyType!=='ed25519')throw Error('Dedicated Ed25519 preview key required');return result}
function decode(v,limit){if(typeof v!=='string'||! /^[A-Za-z0-9_-]+$/.test(v)||v.length>limit)throw Error('Invalid preview assertion encoding');const bytes=Buffer.from(v,'base64url');if(bytes.toString('base64url')!==v)throw Error('Noncanonical preview assertion');return bytes}
export function assertDistinctPreviewKeys(studioPrivateKey,orbisPublicKey){
 const a=createPublicKey(key(studioPrivateKey,true)).export({format:'der',type:'spki'}),b=key(orbisPublicKey,false).export({format:'der',type:'spki'});
 if(a.equals(b))throw Error('Preview signing identities must be separate');
}
export function createAssertionSigner(privateKey,now=nowSeconds){
 const signingKey=key(privateKey,true);
 return payload=>{const canonical=validate(payload,now()),bytes=Buffer.from(JSON.stringify(canonical));return {payload:bytes.toString('base64url'),signature:sign(null,bytes,signingKey).toString('base64url')}};
}
export function createAssertionVerifier(publicKey,now=nowSeconds){
 const verifyingKey=key(publicKey,false);
 return (envelope,purpose)=>{
  if(!exact(envelope,['payload','signature']))throw Error('Invalid preview assertion envelope');
  const bytes=decode(envelope.payload,4096),signature=decode(envelope.signature,86);
  if(signature.length!==64||!verify(null,bytes,verifyingKey,signature))throw Error('Invalid preview assertion signature');
  const payload=validate(JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes)),now(),purpose);
  if(JSON.stringify(payload)!==bytes.toString('utf8'))throw Error('Noncanonical preview assertion fields');
  return payload;
 };
}
export function studioAssertion({purpose,studioOwner,googleSubject,identity,linkId,challenge,clock=nowSeconds()}){
 return {schemaVersion:1,iss:STUDIO,aud:ORBIS,product:'orbis',purpose,studioOwner,subject:identity?.subject??null,tenant:identity?.tenant??null,provider:identity?.provider??null,googleSubject,linkId,jti:randomHex(16),iat:clock,exp:clock+30,challenge};
}
export function identityOf(proof){return {subject:proof.subject,tenant:proof.tenant,provider:proof.provider,googleSubject:proof.googleSubject}}
export function linkProofHash(proof){return digest(JSON.stringify({studioOwner:proof.studioOwner,subject:proof.subject,tenant:proof.tenant,provider:proof.provider,googleSubject:proof.googleSubject,linkId:proof.linkId,linkChallenge:proof.linkChallenge}))}
