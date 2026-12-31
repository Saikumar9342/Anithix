// Dedicated LOCAL STAGING fixture only. No production identity or key.
import {generateKeyPairSync,randomUUID,sign,verify,randomBytes} from "node:crypto";
const enc=v=>Buffer.from(JSON.stringify(v)).toString("base64url");
const parsePart=v=>JSON.parse(Buffer.from(v,"base64url").toString("utf8"));
export function stagingIssuer({issuer,audience,now=()=>Math.floor(Date.now()/1000)}){
 const {privateKey,publicKey}=generateKeyPairSync("rsa",{modulusLength:2048});const revoked=new Set();
 function issue(claims,ttl=300){if(!Number.isInteger(ttl)||ttl<1||ttl>300)throw Error("Invalid staged lifetime");
  const issued=now(),payload={...claims,iss:issuer,aud:audience,iat:issued,nbf:issued,exp:issued+ttl,jti:randomUUID()};
  const parts=enc({alg:"RS256",typ:"JWT"})+"."+enc(payload);
  return parts+"."+sign("RSA-SHA256",Buffer.from(parts),privateKey).toString("base64url")
 }
 function authenticate(token){
  if(typeof token!=="string"||token.length>8192||!/^[-\w]+\.[-\w]+\.[-\w]+$/.test(token))throw Error("Invalid token");
  const [a,b,s]=token.split("."),h=parsePart(a),p=parsePart(b),time=now();
  if(h.alg!=="RS256"||h.typ!=="JWT"||Object.keys(h).length!==2||!verify("RSA-SHA256",Buffer.from(a+"."+b),publicKey,Buffer.from(s,"base64url"))||p.iss!==issuer||p.aud!==audience||typeof p.sub!=="string"||typeof p.jti!=="string"||revoked.has(p.jti)||![p.iat,p.nbf,p.exp].every(Number.isSafeInteger)||p.iat>time||p.nbf>time||p.exp<=time||p.exp-p.iat>300)throw Error("Token rejected");
  return p;
 }
 function revoke(token){revoked.add(authenticate(token).jti)}
 return {issue,authenticate,revoke}
}
export function createStageAuthority(){
 const owner=stagingIssuer({issuer:"stage-studio",audience:"stage-studio-review"});
 const product=stagingIssuer({issuer:"stage-orbis",audience:"stage-orbis-product"});
 const service=stagingIssuer({issuer:"stage-runtime",audience:"stage-private-definition"});
 const binding=Object.freeze({product:"orbis",subject:"stage-orbis-user",owner:"stage-studio-owner",tenant:"stage-tenant-a"});
 const now=()=>Math.floor(Date.now()/1000);
 const ownerToken=()=>owner.issue({sub:binding.owner,email_verified:true,provider:"google.com",owner:true,auth_time:now(),mfa:true});
 const productToken=(sub=binding.subject)=>product.issue({sub,tenant:binding.tenant,auth_time:now()});
 const passkeySessions=new Map();
 function passkeyGrant(token){const p=product.authenticate(token),id=randomBytes(32).toString("base64url");passkeySessions.set(id,{subject:p.sub,jti:p.jti,expires:now()+120});return id}
 function verifyPasskey(token,id){const p=product.authenticate(token),session=passkeySessions.get(id);return !!session&&session.subject===p.sub&&session.jti===p.jti&&session.expires>now()}
 function verifyOwner(token){const p=owner.authenticate(token);if(p.sub!==binding.owner||p.email_verified!==true||p.provider!=="google.com"||p.owner!==true||p.mfa!==true||!Number.isSafeInteger(p.auth_time)||now()-p.auth_time>120||p.auth_time>now())throw Error("Owner denied");return {uid:p.sub,owner:true,fresh:true}}
 function resolveBinding({authorization,product:prod}){const p=product.authenticate(authorization.slice(7));if(prod!==binding.product||p.sub!==binding.subject||p.tenant!==binding.tenant)return null;return {product:binding.product,owner:binding.owner,tenant:binding.tenant}}
 function serviceToken(mapped,scope="lowcode:published:read"){return service.issue({sub:"stage-orbis-runtime",owner:mapped.owner,tenant:mapped.tenant,product:mapped.product,scope},60)}
 function verifyService(token){const p=service.authenticate(token);if(p.sub!=="stage-orbis-runtime"||p.owner!==binding.owner||p.tenant!==binding.tenant||p.product!==binding.product||p.scope!=="lowcode:published:read")throw Error("Service denied");return p.owner}
 return {owner,product,service,binding,ownerToken,productToken,passkeyGrant,verifyPasskey,verifyOwner,resolveBinding,serviceToken,verifyService,revokePasskey:id=>passkeySessions.delete(id)}
}
