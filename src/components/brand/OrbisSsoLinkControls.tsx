'use client';
import {useCallback,useEffect,useRef,useState,type RefObject} from 'react';
import type {User} from 'firebase/auth';
import {Link2,ShieldCheck,Copy,ArrowUpRight} from 'lucide-react';
import {Button} from '@/components/ui/button';
import {Dialog,DialogTrigger,DialogContent,DialogHeader,DialogTitle,DialogDescription} from '@/components/ui/dialog';
import {ORBIS_PREVIEW_SSO_ORIGIN,ORBIS_PREVIEW_SSO_PATH,ORBIS_PREVIEW_LINK_URL,readSsoLink,readLinkStart,readPreviewTicket,readSsoChallenge,ssoCodeMessage,readSsoResult,type SsoLink,type SsoLinkStart,type SsoChallenge} from '@/lib/preview-contract/preview-sso-client.mjs';
export const ORBIS_PREVIEW_SSO_READY=process.env.NEXT_PUBLIC_ANITHIX_ORBIS_PREVIEW_SSO_ENABLED==='1';
type Owner=Pick<User,'uid'|'getIdToken'>;
type Action={operation:'status'}|{operation:'start';confirm:true}|{operation:'confirm';linkId:string;proofHash:string;confirm:true}|{operation:'preview';linkId:string;challenge:string}|{operation:'revoke';linkId:string;confirm:true};
const errors:Record<string,string>={FRESH_MFA_REQUIRED:'Verify Studio with your authenticator again to continue.',OWNER_VERIFICATION_FAILED:'Your verified Studio owner session is required.',SSO_NOT_PROVISIONED:'Secure preview linking is not enabled yet.',LINK_STATE_CHANGED:'The link changed. Check its status and try again.',LINK_ALREADY_EXISTS:'A pending or active link already exists.',LINK_REQUIRED:'Link your Orbis account first.',REVOCATION_UNCONFIRMED:'Orbis has not confirmed revocation. New preview requests are blocked here.',PRODUCT_UNAVAILABLE:'Orbis could not verify the connection. Try again shortly.'};
async function call(owner:Owner,action:Action,signal?:AbortSignal):Promise<unknown>{
 const token=await owner.getIdToken();
 const response=await fetch(ORBIS_PREVIEW_SSO_PATH,{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},cache:'no-store',credentials:'same-origin',redirect:'error',referrerPolicy:'no-referrer',body:JSON.stringify(action),signal});
 const result=await response.json();
 if(!response.ok)throw Error(typeof result?.code==='string'&&Object.hasOwn(errors,result.code)?errors[result.code]:'Secure preview is unavailable. Try again.');
 return result;
}
export function OrbisSsoLinkControls({owner,frame,nonce,onReload}:{owner:Owner;frame:RefObject<HTMLIFrameElement|null>;nonce:string|null;onReload:()=>void}){
 const [open,setOpen]=useState(false),[link,setLink]=useState<SsoLink|null>(null),[start,setStart]=useState<SsoLinkStart|null>(null),[busy,setBusy]=useState(false),[notice,setNotice]=useState(''),[blocked,setBlocked]=useState(false),[ready,setReady]=useState(false);
 const pending=useRef<SsoChallenge|null>(null),issued=useRef<string|null>(null),seen=useRef(new Set<string>()),last=useRef(0),request=useRef<AbortController|null>(null),linkRef=useRef<SsoLink|null>(null),lock=useRef(false),isBlocked=useRef(false),mounted=useRef(true);
 const acceptLink=useCallback((value:SsoLink|null)=>{const prev=linkRef.current;if(prev?.state===value?.state&&prev?.linkId===value?.linkId&&prev?.proofHash===value?.proofHash)return;linkRef.current=value;setLink(value);if(value?.state!=='requested')setStart(null);if(value?.state!=='active')setReady(false)},[]);
 const ask=useCallback(async(action:Action)=>{
  if(lock.current)return;lock.current=true;setBusy(true);setNotice('');
  try{
   if(action.operation==='revoke'){isBlocked.current=true;setBlocked(true);request.current?.abort();setReady(false);onReload()}
   const result=await call(owner,action);
   if(!mounted.current)return;
   if(action.operation==='start'){const v=readLinkStart(result);setStart(v);acceptLink({state:'requested',linkId:v.linkId});setNotice('Copy this one-time code to Orbis and verify your account.')}
   else if(action.operation==='revoke'){const v=result as {link:unknown;productConfirmed?:boolean};if(v.productConfirmed!==true)throw Error(errors.REVOCATION_UNCONFIRMED);const state=readSsoLink({link:v.link});if(state?.state!=='revoked')throw Error(errors.REVOCATION_UNCONFIRMED);acceptLink(state);isBlocked.current=false;setBlocked(false);setNotice('Orbis confirmed revocation.');onReload()}
   else {const state=readSsoLink(result);acceptLink(state);if(action.operation==='confirm'&&state?.state==='active'){isBlocked.current=false;setBlocked(false);setNotice('Account linked. Opening your private read-only preview.');onReload()}}
  }catch(e){if(mounted.current)setNotice(e instanceof Error&&Object.values(errors).includes(e.message)?e.message:'Secure preview is unavailable.')}
  finally{lock.current=false;if(mounted.current)setBusy(false)}
 },[owner,acceptLink,onReload]);
 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;request.current?.abort()}},[]);
 useEffect(()=>{const refresh=()=>{if(!isBlocked.current)void ask({operation:'status'})};const timer=window.setTimeout(refresh,0);window.addEventListener('focus',refresh);return()=>{window.clearTimeout(timer);window.removeEventListener('focus',refresh)}},[ask]);
 useEffect(()=>{if(!start)return;const timer=window.setTimeout(()=>setStart(null),Math.max(0,start.expiresAt*1000-Date.now()));return()=>window.clearTimeout(timer)},[start]);
 useEffect(()=>{pending.current=null;issued.current=null;seen.current.clear();request.current?.abort();last.current=0;const reset=window.setTimeout(()=>setReady(false),0);return()=>window.clearTimeout(reset)},[nonce]);
 useEffect(()=>{
  const send=async(challenge:SsoChallenge)=>{
   const active=linkRef.current, target=frame.current?.contentWindow;
   if(isBlocked.current||active?.state!=='active'||!target||challenge.nonce!==nonce||seen.current.has(challenge.requestId)||seen.current.size>=64||Date.now()-last.current<3000)return;
   seen.current.add(challenge.requestId);last.current=Date.now();request.current?.abort();
   const controller=new AbortController();request.current=controller;
   try{const ticket=readPreviewTicket(await call(owner,{operation:'preview',linkId:active.linkId,challenge:challenge.challenge},controller.signal));if(controller.signal.aborted||isBlocked.current||frame.current?.contentWindow!==target||linkRef.current?.linkId!==active.linkId||linkRef.current?.state!=='active')return;issued.current=challenge.requestId;target.postMessage(ssoCodeMessage(challenge,ticket),ORBIS_PREVIEW_SSO_ORIGIN)}
   catch(e){if(!controller.signal.aborted&&mounted.current)setNotice(e instanceof Error&&Object.values(errors).includes(e.message)?e.message:'Secure preview unavailable.')}
  };
  const listener=(event:MessageEvent)=>{const target=frame.current?.contentWindow??null;const result=readSsoResult(event,target,nonce,issued.current);if(result){setReady(result==='active');if(result==='failed')setNotice('Orbis could not confirm this preview. Retry the connection.');return}const challenge=readSsoChallenge(event,target,nonce);if(challenge){pending.current=challenge;void send(challenge)}};
  window.addEventListener('message',listener);if(pending.current)void send(pending.current);
  return()=>{window.removeEventListener('message',listener);request.current?.abort()};
 },[owner,frame,nonce,link]);
 const state=link?.state;
 return <Dialog open={open} onOpenChange={setOpen}><DialogTrigger asChild><Button type="button" variant="outline" size="studio" title="Manage private Orbis preview connection"><Link2 size={15}/>{ready?'Preview linked':state==='active'?'Linked preview':'Link Orbis'}</Button></DialogTrigger>
 <DialogContent className="max-w-[480px]"><DialogHeader><DialogTitle><span className="flex items-center gap-2"><ShieldCheck size={20}/> Private Orbis preview</span></DialogTitle><DialogDescription>Link your existing Orbis account once. Studio can then open a short-lived read-only preview without repeating Orbis login. Posting, account changes and standalone access remain protected.</DialogDescription></DialogHeader>
 <div className="grid gap-3 text-sm">
 {notice&&<p role="status" className="rounded-lg border p-3">{notice}</p>}
 {(!state||state==='revoked')&&!blocked&&<Button disabled={busy} onClick={()=>void ask({operation:'start',confirm:true})}>Start one-time account link</Button>}
 {state==='requested'&&<div className="grid gap-2">{start&&<><label htmlFor="orbis-link-code">One-time code (expires in five minutes)</label><div className="flex gap-2"><input id="orbis-link-code" readOnly type="text" className="min-w-0 flex-1 rounded-lg border bg-background p-2 font-mono text-xs" value={start.interactionCode}/><Button variant="outline" onClick={()=>void navigator.clipboard.writeText(start.interactionCode).then(()=>setNotice('Code copied.')).catch(()=>setNotice('Select and copy the code manually.'))}><Copy size={16}/> Copy</Button></div></>}<a className="inline-flex items-center gap-2 underline" href={ORBIS_PREVIEW_LINK_URL} target="_blank" rel="noopener noreferrer">Open Orbis account verification <ArrowUpRight size={15}/></a><p>Complete Google and passkey verification in Orbis, then return here. If the code is lost or expired, cancel this link and start again.</p></div>}
 {state==='approved'&&link?.proofHash&&!blocked&&<Button disabled={busy} onClick={()=>void ask({operation:'confirm',linkId:link.linkId,proofHash:link.proofHash!,confirm:true})}>Confirm verified Orbis account</Button>}
 {state==='active'&&!blocked&&<p><ShieldCheck size={16} className="inline mr-2"/>Account linked. {ready?'Preview confirmed.':'Waiting for Orbis preview confirmation.'}</p>}
 <div className="flex flex-wrap gap-2"><Button variant="outline" disabled={busy} onClick={()=>void ask({operation:'status'})}>Check link status</Button>{link&&state!=='revoked'&&<Button variant="outline" disabled={busy} onClick={()=>void ask({operation:'revoke',linkId:link.linkId,confirm:true})}>{state==='active'?'Revoke preview access':'Cancel link'}</Button>}</div>
 </div></DialogContent></Dialog>
}
