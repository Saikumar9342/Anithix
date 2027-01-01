'use client';
import {useCallback,useEffect,useRef,useState,type RefObject} from 'react';
import type {User} from 'firebase/auth';
import {Link2,ShieldCheck,Copy,ArrowUpRight,LockKeyhole,RefreshCw,Check} from 'lucide-react';
import {OwnerTotpChallenge} from './OwnerTotpChallenge';
import {safeTotpMessage,type TotpChallenge} from '@/lib/owner-totp-contract';
import {Button} from '@/components/ui/button';
import {Dialog,DialogTrigger,DialogContent,DialogHeader,DialogTitle,DialogDescription} from '@/components/ui/dialog';
import {ORBIS_PREVIEW_SSO_ORIGIN,ORBIS_PREVIEW_SSO_PATH,ORBIS_PREVIEW_LINK_URL,readSsoLink,readLinkStart,readPreviewTicket,readPreviewWindow,readSsoChallenge,ssoCodeMessage,readSsoResult,type SsoLink,type SsoLinkStart,type SsoChallenge} from '@/lib/preview-contract/preview-sso-client.mjs';
export const ORBIS_PREVIEW_SSO_READY=process.env.NEXT_PUBLIC_ANITHIX_ORBIS_PREVIEW_SSO_ENABLED==='1';
type Owner=Pick<User,'uid'|'getIdToken'>;
type Action={operation:'status'}|{operation:'start';confirm:true}|{operation:'confirm';linkId:string;proofHash:string;confirm:true}|{operation:'preview';linkId:string;challenge:string}|{operation:'preview-open';challenge:string}|{operation:'revoke';linkId:string;confirm:true};
const errors:Record<string,string>={FRESH_MFA_REQUIRED:'Verify Studio with your authenticator again to continue.',OWNER_VERIFICATION_FAILED:'Your verified Studio owner session is required.',SSO_NOT_PROVISIONED:'Secure preview linking is not enabled yet.',LINK_STATE_CHANGED:'The link changed. Check its status and try again.',LINK_ALREADY_EXISTS:'A pending or active link already exists.',LINK_REQUIRED:'Link your Orbis account first.',REVOCATION_UNCONFIRMED:'Orbis has not confirmed revocation. New preview requests are blocked here.',PRODUCT_UNAVAILABLE:'Orbis could not verify the connection. Try again shortly.'};
async function call(owner:Owner,action:Action,signal?:AbortSignal):Promise<unknown>{
 const deadline=AbortSignal.timeout(40000),requestSignal=signal?AbortSignal.any([signal,deadline]):deadline;
 const token=await Promise.race([owner.getIdToken(),new Promise<never>((_,reject)=>requestSignal.addEventListener('abort',()=>reject(new DOMException('Request timed out or cancelled','AbortError')),{once:true}))]);requestSignal.throwIfAborted();
 const response=await fetch(ORBIS_PREVIEW_SSO_PATH,{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},cache:'no-store',credentials:'same-origin',redirect:'error',referrerPolicy:'no-referrer',body:JSON.stringify(action),signal:requestSignal});
 const result=await response.json();
 if(!response.ok)throw Error(typeof result?.code==='string'&&Object.hasOwn(errors,result.code)?errors[result.code]:'Secure preview is unavailable. Try again.');
 return result;
}
type PreviewPhase='idle'|'ticket'|'redeeming'|'confirmed'|'failed';
const operationNames:Record<Action['operation'],string>={status:'Checking linked account',start:'Creating one-time link',confirm:'Confirming verified account',preview:'Requesting secure preview ticket','preview-open':'Checking link and opening preview',revoke:'Checking revocation'};
function ProgressFeedback({label,percent}:{label:string;percent?:number}){
 const [elapsed,setElapsed]=useState(0);
 useEffect(()=>{const start=Date.now();const timer=window.setInterval(()=>setElapsed(Math.floor((Date.now()-start)/1000)),1000);return()=>window.clearInterval(timer)},[]);
 return <div className="orbis-link-progress" role="status"><div><strong>{label}</strong><span aria-live="off">{percent===undefined?elapsed+'s elapsed':percent+'% | '+elapsed+'s elapsed'}</span></div><div className="orbis-link-progress-track" role="progressbar" aria-label={label} aria-valuenow={percent}><span data-indeterminate={percent===undefined} style={percent===undefined?undefined:{width:percent+'%'}}/></div><p>{elapsed>=15?'Taking longer than usual. We will stop safely if the request cannot complete.':'Secure verification in progress.'}</p></div>
}
export function OrbisSsoLinkControls({owner,frame,nonce,onReload,reauthenticateOwner}:{owner:Owner;frame:RefObject<HTMLIFrameElement|null>;nonce:string|null;onReload:()=>void;reauthenticateOwner?:(owner:Owner)=>Promise<TotpChallenge|null>}){
 const [previewExpiresAt,setPreviewExpiresAt]=useState<number|null>(null),[clock,setClock]=useState(()=>Math.floor(Date.now()/1000));
 const [open,setOpen]=useState(false),[link,setLink]=useState<SsoLink|null>(null),[start,setStart]=useState<SsoLinkStart|null>(null),[busy,setBusy]=useState(false),[notice,setNotice]=useState(''),[blocked,setBlocked]=useState(false),[ready,setReady]=useState(false),[busyAction,setBusyAction]=useState<Action['operation']|null>(null),[previewPhase,setPreviewPhase]=useState<PreviewPhase>('idle');
 const ownerRef=useRef(owner),statusLoaded=useRef(false),awaitingAck=useRef(false),revocationChannel=useRef<BroadcastChannel|null>(null);
 useEffect(()=>{ownerRef.current=owner},[owner]);
 const pending=useRef<SsoChallenge|null>(null),issued=useRef<string|null>(null),seen=useRef(new Set<string>()),last=useRef(0),request=useRef<AbortController|null>(null),linkRef=useRef<SsoLink|null>(null),lock=useRef(false),isBlocked=useRef(false),mounted=useRef(true);
 const acceptLink=useCallback((value:SsoLink|null)=>{statusLoaded.current=true;const prev=linkRef.current;if(prev?.state===value?.state&&prev?.linkId===value?.linkId&&prev?.proofHash===value?.proofHash)return;linkRef.current=value;setLink(value);if(value?.state!=='requested')setStart(null);if(value?.state!=='active')setReady(false)},[]);
 const ask=useCallback(async(action:Action,resumePreview=false)=>{
  if(lock.current)return;lock.current=true;setBusy(true);setBusyAction(action.operation);setNotice('');
  try{
   if(action.operation==='revoke'){isBlocked.current=true;setBlocked(true);request.current?.abort();setReady(false);onReload()}
   const result=await call(ownerRef.current,action);
   if(!mounted.current)return;
   const windowEnd=readPreviewWindow(result);if(windowEnd)setPreviewExpiresAt(windowEnd);
   if(action.operation==='start'){const v=readLinkStart(result);setStart(v);acceptLink({state:'requested',linkId:v.linkId});setNotice('Copy this one-time code to Orbis and verify your account.')}
   else if(action.operation==='revoke'){const v=result as {link:unknown;productConfirmed?:boolean};if(v.productConfirmed!==true)throw Error(errors.REVOCATION_UNCONFIRMED);const state=readSsoLink({link:v.link});if(state?.state!=='revoked')throw Error(errors.REVOCATION_UNCONFIRMED);acceptLink(state);setPreviewExpiresAt(null);isBlocked.current=false;setBlocked(false);setNotice('Orbis confirmed revocation.');revocationChannel.current?.postMessage('revoked');onReload()}
   else {const state=readSsoLink(result);acceptLink(state);if((action.operation==='confirm'||(action.operation==='status'&&resumePreview))&&state?.state==='active'){isBlocked.current=false;setBlocked(false);setNotice('Account linked. Opening your private read-only preview.');onReload()}}
  }catch(e){if(mounted.current)setNotice(e instanceof Error&&Object.values(errors).includes(e.message)?e.message :'Secure request could not complete. Check link status before retrying.')}
  finally{lock.current=false;if(mounted.current){setBusy(false);setBusyAction(null)}}
 },[acceptLink,onReload]);
 const [reauthChallenge,setReauthChallenge]=useState<TotpChallenge|null>(null),[reauthBusy,setReauthBusy]=useState(false),[reauthNotice,setReauthNotice]=useState('');
 const reauthLock=useRef(false),dialogOpen=useRef(false);
 const changeOpen=(next:boolean)=>{dialogOpen.current=next;setOpen(next);if(next&&!statusLoaded.current&&!request.current&&!lock.current&&!isBlocked.current)void ask({operation:'status'});if(!next){reauthChallenge?.cancel();reauthLock.current=false;setReauthChallenge(null);setReauthNotice('')}};
 const beginReauth=async()=>{
  if(reauthLock.current||lock.current)return;reauthLock.current=true;setReauthBusy(true);setReauthNotice('');let challengeCreated=false;
  try{
   const verify=reauthenticateOwner??(await import('@/lib/firebase-brand-client')).reauthenticateBrandGoogle;
   const challenge=await verify(owner);
   if(!mounted.current||!dialogOpen.current){challenge?.cancel();return}
   if(challenge){challengeCreated=true;setReauthChallenge(challenge)}else await ask({operation:'status'},true);
  }catch(error){if(mounted.current&&dialogOpen.current)setReauthNotice(safeTotpMessage(error))}
  finally{if(!challengeCreated)reauthLock.current=false;if(mounted.current)setReauthBusy(false)}
 };
 const onReauthDone=()=>{reauthLock.current=false;setReauthChallenge(null);void ask({operation:'status'},true)};
 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;request.current?.abort()}},[]);
 // Firebase emits identity and owner membership changes; no continuous preview-status API polling.
 useEffect(()=>{let active=true,stop:(()=>void)|undefined;const invalidate=()=>{if(!active||isBlocked.current)return;isBlocked.current=true;request.current?.abort();setBlocked(true);setReady(false);setPreviewExpiresAt(null);setNotice(errors.FRESH_MFA_REQUIRED);onReload()};
  void import('@/lib/firebase-brand-client').then(module=>module.listenPreviewOwner(owner.uid,invalidate)).then(fn=>{if(active)stop=fn;else fn()}).catch(invalidate);
  const channel=typeof BroadcastChannel==='function'?new BroadcastChannel('anithix-orbis-preview-revoked'):null;
  revocationChannel.current=channel;if(channel)channel.onmessage=event=>{if(event.data==='revoked')invalidate()};
  return()=>{active=false;stop?.();if(revocationChannel.current===channel)revocationChannel.current=null;channel?.close()};
 },[owner.uid,onReload]);
 useEffect(()=>{const refresh=()=>{if(!isBlocked.current&&!reauthLock.current&&!request.current&&linkRef.current?.state==='requested')void ask({operation:'status'})};window.addEventListener('focus',refresh);return()=>window.removeEventListener('focus',refresh)},[ask]);
 useEffect(()=>{if(!start)return;const timer=window.setTimeout(()=>setStart(null),Math.max(0,start.expiresAt*1000-Date.now()));return()=>window.clearTimeout(timer)},[start]);
 useEffect(()=>{pending.current=null;issued.current=null;awaitingAck.current=false;seen.current.clear();request.current?.abort();last.current=0;const reset=window.setTimeout(()=>{setReady(false);setPreviewPhase('idle')},0);return()=>window.clearTimeout(reset)},[nonce]);
 useEffect(()=>{
  const send=async(challenge:SsoChallenge)=>{
   const current=linkRef.current,target=frame.current?.contentWindow;
   if(isBlocked.current||lock.current||request.current||awaitingAck.current||(statusLoaded.current&&current?.state!=='active')||!target||challenge.nonce!==nonce||seen.current.has(challenge.requestId)||seen.current.size>=80||Date.now()-last.current<3000)return;
   seen.current.add(challenge.requestId);last.current=Date.now();setPreviewPhase('ticket');
   const controller=new AbortController();request.current=controller;
   try{
    const opening=!current;
    const result=await call(ownerRef.current,opening?{operation:'preview-open',challenge:challenge.challenge}:{operation:'preview',linkId:current.linkId,challenge:challenge.challenge},controller.signal) as {link?:unknown;code?:unknown;expiresAt?:unknown;previewExpiresAt?:unknown};
    if(controller.signal.aborted||isBlocked.current||frame.current?.contentWindow!==target)return;
    const windowEnd=readPreviewWindow(result);if(windowEnd)setPreviewExpiresAt(windowEnd);
    if(opening){const verified=readSsoLink({link:result.link});acceptLink(verified);if(verified?.state!=='active'){setPreviewPhase('idle');return}}
    else if(linkRef.current?.linkId!==current.linkId||linkRef.current?.state!=='active')return;
    const ticket=readPreviewTicket({code:result.code,expiresAt:result.expiresAt});issued.current=challenge.requestId;awaitingAck.current=true;setPreviewPhase('redeeming');target.postMessage(ssoCodeMessage(challenge,ticket),ORBIS_PREVIEW_SSO_ORIGIN);
   }catch(e){if(!controller.signal.aborted&&mounted.current){setPreviewPhase('failed');setNotice(e instanceof Error&&Object.values(errors).includes(e.message)?e.message:'Secure preview unavailable. Retry the preview connection.')}}
   finally{if(request.current===controller)request.current=null}
  };
  const listener=(event:MessageEvent)=>{const target=frame.current?.contentWindow??null;const acknowledged=readSsoResult(event,target,nonce,issued.current),pendingResult=readSsoResult(event,target,nonce,pending.current?.requestId??null);const result=acknowledged??(pendingResult==='failed'?'failed':null);if(result){if(result==='active'&&!issued.current)return;awaitingAck.current=false;setReady(result==='active');setPreviewPhase(result==='active'?'confirmed':'failed');if(result==='failed'){request.current?.abort();setNotice(previous=>previous===errors.FRESH_MFA_REQUIRED?previous:'Orbis could not confirm this preview. Retry the connection.');}return}const challenge=readSsoChallenge(event,target,nonce);if(challenge){pending.current=challenge;void send(challenge)}};
  window.addEventListener('message',listener);if(pending.current)void send(pending.current);
  return()=>{window.removeEventListener('message',listener);request.current?.abort()};
 },[owner.uid,frame,nonce,acceptLink]);
 useEffect(()=>{
  if(link?.state!=='active'||ready||!nonce)return;
  const timer=window.setTimeout(()=>{request.current?.abort();awaitingAck.current=false;setPreviewPhase('failed');setNotice(previous=>previous||'Preview confirmation timed out. Retry the preview connection.')},75000);
  return()=>window.clearTimeout(timer);
 },[link?.state,ready,nonce]);
 useEffect(()=>{if(!previewExpiresAt)return;const tick=()=>setClock(Math.floor(Date.now()/1000));tick();const timer=window.setInterval(tick,1000);return()=>window.clearInterval(timer)},[previewExpiresAt]);
 const timeLeft=previewExpiresAt?Math.max(0,previewExpiresAt-clock):null;
 const warning=timeLeft!==null&&timeLeft<=600;
 const timeLabel=timeLeft===null?'':Math.floor(timeLeft/3600)+'h '+String(Math.floor(timeLeft/60)%60).padStart(2,'0')+'m '+String(timeLeft%60).padStart(2,'0')+'s';
 // Expiry must synchronously invalidate the preview state; the existing security effect is intentional.
 // eslint-disable-next-line react-hooks/set-state-in-effect
 useEffect(()=>{if(link?.state==='active'&&timeLeft===0){setReady(false);setNotice(errors.FRESH_MFA_REQUIRED);onReload();setPreviewExpiresAt(null)}},[link?.state,timeLeft,onReload]);
 const state=link?.state,needsFresh=notice===errors.FRESH_MFA_REQUIRED,phase=state==='active'?(ready?4:3):state==='approved'?2:state==='requested'?1:0;
 const pendingWork=busy||reauthBusy,initialConnecting=!state&&previewPhase==='ticket';
 return <Dialog open={open} onOpenChange={changeOpen}>
  <DialogTrigger asChild><Button type="button" variant="outline" size="studio" className="orbis-connection-trigger" data-connection={ready?"verified":state==="active"?"linked":"unlinked"} title={previewExpiresAt?`Read-only verification ends by ${new Date(previewExpiresAt*1000).toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'})}. Manage Orbis preview.`:'Manage private Orbis preview connection'}>{ready?<ShieldCheck size={15}/>:<Link2 size={15}/>}<span className="orbis-connection-label">{ready?'Preview linked':state==='active'?'Linked preview':'Link Orbis'}</span>{state==='active'&&timeLabel&&<small className="orbis-link-expiry" role="timer" aria-live="off" data-warning={warning} aria-label={warning?`Preview access expires within ${timeLabel}. Verify Studio soon.`:`Verified for up to ${timeLabel}`}>{warning?'Expires: ':''}{timeLabel}</small>}</Button></DialogTrigger>
  <DialogContent className="orbis-link-dialog" data-connection={ready?"verified":state==="active"?"linked":"unlinked"}>
   <DialogHeader>
    <div className="orbis-link-header-mark"><div className="orbis-link-emblem"><ShieldCheck size={24}/></div><div className="orbis-link-header-meta"><div className="orbis-link-eyebrow">STUDIO / PRODUCT ACCESS</div><span className="orbis-link-tag"><LockKeyhole size={12}/> Private connection</span></div></div>
    <DialogTitle>Private Orbis preview</DialogTitle>
    <DialogDescription>{ready?"Your Orbis workspace is securely connected to Studio.":"Connect your Orbis account once to open its live, read-only preview inside Studio."}</DialogDescription>
   </DialogHeader>
   <ol className="orbis-link-steps" aria-label="Connection progress">
    {['Start link','Verify Orbis','Confirm','Open preview'].map((label,index)=><li key={label} data-step={index<phase?'done':index===phase?'current':'next'} aria-current={index===phase?'step':undefined}><span>{index<phase?<Check size={13}/>:index+1}</span><b>{label}</b></li>)}
   </ol>
   <div className="orbis-link-body">
    {initialConnecting&&<ProgressFeedback label="Checking link and opening preview"/>}
    {busyAction&&<ProgressFeedback key={busyAction} label={operationNames[busyAction]}/>}{reauthBusy&&<ProgressFeedback label="Waiting for Google verification"/>}
    {needsFresh&&!reauthChallenge&&<div className="orbis-link-notice" data-kind="warning" role="status"><LockKeyhole size={19}/><div><strong>Verify Studio again</strong><p>Your security session expired. Verify your Google account and authenticator here, then continue linking. No need to sign out.</p></div></div>}
    {state==='active'&&previewExpiresAt&&<div className="orbis-link-notice orbis-link-session" data-kind={warning?'warning':undefined} role={warning?'alert':'status'}><LockKeyhole size={19}/><div><strong>{warning?'Preview access expires soon':'Verified read-only access'}</strong><div className="orbis-link-session-time"><b><span role="timer" aria-live="off">{timeLabel}</span><small> remaining</small></b><span>Ends at {new Date(previewExpiresAt*1000).toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'})}</span></div><p>Short-lived sessions renew automatically while Studio is signed in.</p>{warning&&!reauthChallenge&&!needsFresh&&<Button variant="outline" size="sm" disabled={pendingWork} onClick={()=>void beginReauth()}>Verify Studio to extend</Button>}</div></div>}
    {notice&&!needsFresh&&!(ready&&notice==='Account linked. Opening your private read-only preview.')&&<div className="orbis-link-notice" role="status"><ShieldCheck size={18}/><p>{notice}</p></div>}
    {reauthNotice&&<div className="orbis-link-notice" data-kind="warning" role="alert"><p>{reauthNotice} If necessary, sign out of Studio and sign back in.</p></div>}
    {reauthChallenge?<><p className="orbis-link-hint">Enter the current six-digit code from your Studio authenticator.</p><OwnerTotpChallenge presentation="entrance" challenge={reauthChallenge} onDone={onReauthDone}/></>:needsFresh?<Button disabled={pendingWork} onClick={()=>void beginReauth()}><RefreshCw size={17}/>{reauthBusy?'Verifying…':'Verify Studio'}</Button>:<>
     {(!state||state==='revoked')&&!blocked&&!initialConnecting&&<Button disabled={pendingWork} onClick={()=>void ask({operation:'start',confirm:true})}>{busyAction==="start"?"Creating link…":"Start one-time account link"} <ArrowUpRight size={16}/></Button>}
     {state==='requested'&&<div className="orbis-link-request">
      {start?<><label htmlFor="orbis-link-code">One-time code <small>Expires in 5 minutes</small></label><div className="orbis-link-code-row"><input id="orbis-link-code" readOnly type="text" autoComplete="off" value={start.interactionCode}/><Button variant="outline" onClick={()=>void navigator.clipboard.writeText(start.interactionCode).then(()=>setNotice('Code copied.')).catch(()=>setNotice('Select and copy the code manually.'))}><Copy size={16}/> Copy</Button></div><a className="orbis-link-open" href={ORBIS_PREVIEW_LINK_URL} target="_blank" rel="noopener noreferrer">Open Orbis account verification <ArrowUpRight size={16}/></a><p className="orbis-link-hint">Paste the code in Orbis, verify with Google and your passkey, then return here.</p></>:<p className="orbis-link-hint">A pending link already exists. Check its status if you completed verification, or cancel and start again to create a new code.</p>}
     </div>}
     {state==='approved'&&link?.proofHash&&!blocked&&<Button disabled={pendingWork} onClick={()=>void ask({operation:'confirm',linkId:link.linkId,proofHash:link.proofHash!,confirm:true})}>{busyAction==="confirm"?"Confirming account…":"Confirm verified Orbis account"} <Check size={16}/></Button>}
     {state==='active'&&!blocked&&<><p className="orbis-link-success" data-ready={ready}><span className="orbis-link-result-dot" aria-hidden="true"/><span>Account linked. {ready?'Preview confirmed.':previewPhase==='failed'?'Preview not confirmed.':'Waiting for Orbis preview confirmation.'}</span></p>
      {!ready&&previewPhase!=='failed'&&<ProgressFeedback label={previewPhase==='ticket'?'Requesting secure preview ticket':previewPhase==='redeeming'?'Orbis is verifying the preview ticket':'Waiting for live Orbis application'} percent={75}/>}
      {!ready&&previewPhase==='failed'&&<Button variant="outline" disabled={pendingWork} onClick={()=>{setNotice('');onReload()}}>Retry preview connection <RefreshCw size={15}/></Button>}
     </>}
    </>}
   </div>
   <div className="orbis-link-footer"><p><LockKeyhole size={15}/> Read-only access. Posting and account changes stay protected.</p><div className="orbis-link-secondary"><Button variant="outline" className="orbis-link-check" disabled={pendingWork||!!reauthChallenge||initialConnecting} onClick={()=>void ask({operation:'status'})}>{busyAction==="status"?"Checking link status…":"Check link status"}</Button>{link&&state!=='revoked'&&<Button variant="outline" className="orbis-link-revoke" disabled={pendingWork||!!reauthChallenge||needsFresh} onClick={()=>void ask({operation:'revoke',linkId:link.linkId,confirm:true})}>{state==='active'?'Revoke preview access':'Cancel link'}</Button>}</div></div>
  </DialogContent>
 </Dialog>
}
