/** Bounded ephemeral controllers. No persistence, logging, clipboard, or network
 * beyond the injected official Firebase SDK operations. */
export const TOTP_FACTOR_ID='totp';
export function isTotpCode(code:unknown):code is string{return typeof code==='string'&&/^\d{6}$/.test(code)}
export function authErrorCode(error:unknown):string{return error&&typeof error==='object'&&'code' in error&&typeof error.code==='string'?error.code:''}
export function safeTotpMessage(error:unknown):string{
 const code=authErrorCode(error);
 if(code==='auth/invalid-verification-code')return 'The code was not accepted. Try the next code from your authenticator.';
 if(code==='auth/code-expired'||code==='auth/session-expired'||code==='auth/invalid-multi-factor-session')return 'This verification expired. Cancel and start again.';
 if(code==='auth/too-many-requests')return 'Too many attempts. Wait before starting again.';
 if(code==='auth/popup-closed-by-user'||code==='auth/cancelled-popup-request')return 'Google verification was canceled. No enrollment was completed.';
 return 'Verification could not be confirmed. No success is assumed. Check your account and try again.';
}
export type TotpHint={uid:string;factorId:string;displayName?:string|null};
export type TotpChallenge={options:readonly {id:string;label:string}[];submit:(id:string,code:string)=>Promise<void>;cancel:()=>void};
export function createTotpChallenge<A>(hints:readonly TotpHint[],assertion:(id:string,code:string)=>A,resolve:(value:A)=>Promise<unknown>):TotpChallenge{
 const options=hints.filter(h=>h.factorId===TOTP_FACTOR_ID&&typeof h.uid==='string'&&h.uid.length>0).map((h,i)=>({id:h.uid,label:'Authenticator '+(i+1)}));
 if(!options.length||new Set(options.map(o=>o.id)).size!==options.length)throw Error('No supported authenticator factor.');
 let active=true,busy=false;
 return {options:Object.freeze(options.map(o=>Object.freeze(o))),cancel:()=>{active=false},submit:async(id,code)=>{
  if(!active||busy||!options.some(o=>o.id===id)||!isTotpCode(code))throw Error('Invalid verification request.');
  busy=true;try{await resolve(assertion(id,code));active=false}finally{busy=false}
 }};
}
export async function googleSignInWithTotp(start:()=>Promise<unknown>,fromMfaError:(error:unknown)=>TotpChallenge):Promise<TotpChallenge|null>{
 try{await start();return null}catch(error){if(authErrorCode(error)!=='auth/multi-factor-auth-required')throw error;return fromMfaError(error)}
}
type Secret={secretKey:string;codeLength:number;codeIntervalSeconds:number;hashingAlgorithm:string;enrollmentCompletionDeadline:string};
export type Enrollment={reveal:()=>Promise<string>;metadata:Readonly<{digits:number;seconds:number;algorithm:string;deadline:number}>;complete:(code:string,backupAcknowledged:boolean)=>Promise<void>;cancel:()=>void};
export type EnrollmentOperations<S extends Secret>={verify:()=>Promise<void>;reauthenticate:()=>Promise<void>;hasFactors:()=>boolean;generate:()=>Promise<S>;enroll:(secret:S,code:string)=>Promise<unknown>;isCurrent:()=>boolean};
export async function beginTotpEnrollment<S extends Secret>(ops:EnrollmentOperations<S>,enabled:boolean,backupAcknowledged:boolean):Promise<Enrollment>{
 if(!enabled||!backupAcknowledged||!ops.isCurrent())throw Error('Explicit owner enrollment required.');
 await ops.verify();if(!ops.isCurrent()||ops.hasFactors())throw Error('Account already enrolled or session changed.');
 await ops.reauthenticate();await ops.verify();if(!ops.isCurrent()||ops.hasFactors())throw Error('Account already enrolled or session changed.');
 let secret:S|null=await ops.generate();
 if(!ops.isCurrent()||!secret||!secret.secretKey||secret.codeLength!==6||!Number.isInteger(secret.codeIntervalSeconds)||secret.codeIntervalSeconds<1||secret.codeIntervalSeconds>120||!Number.isFinite(Date.parse(secret.enrollmentCompletionDeadline))||Date.parse(secret.enrollmentCompletionDeadline)<=Date.now()){secret=null;throw Error('Invalid or expired setup.')}
 const metadata=Object.freeze({digits:secret.codeLength,seconds:secret.codeIntervalSeconds,algorithm:secret.hashingAlgorithm,deadline:Date.parse(secret.enrollmentCompletionDeadline)});
 let active=true,busy=false;
 const cancel=()=>{active=false;secret=null};
 return {metadata,reveal:async()=>{
  if(!active||busy||!secret||!ops.isCurrent()||Date.now()>=metadata.deadline){cancel();throw Error('Setup expired.')}
  try{await ops.verify()}catch(error){cancel();throw error}
  if(!active||busy||!secret||!ops.isCurrent()||ops.hasFactors()||Date.now()>=metadata.deadline){cancel();throw Error('Setup session changed.')}
  return secret.secretKey;
 },cancel,
  complete:async(code,backup)=>{
   if(!active||busy||!secret||!backup||!isTotpCode(code)||!ops.isCurrent()||Date.now()>=metadata.deadline){if(!ops.isCurrent()||Date.now()>=metadata.deadline)cancel();throw Error('Invalid or expired enrollment.')}
   busy=true;try{
    try{await ops.verify()}catch(error){cancel();throw error}if(!active||!secret||!ops.isCurrent()||ops.hasFactors()||Date.now()>=metadata.deadline){cancel();throw Error('Setup session changed.')}
    await ops.enroll(secret,code);cancel();
   }finally{busy=false}
  }};
}
