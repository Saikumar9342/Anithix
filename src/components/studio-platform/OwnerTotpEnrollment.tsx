'use client';
import '../brand/owner-totp.css';
import {useEffect,useRef,useState} from 'react';
import type {User} from 'firebase/auth';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import {beginOwnerTotp,ownerTotpStatus,signOutBrand} from '@/lib/firebase-brand-client';
import {isTotpCode,safeTotpMessage,type Enrollment} from '@/lib/owner-totp-contract';
export function OwnerTotpEnrollment({user}:{user:User}){
 const [status,setStatus]=useState<'checking'|'eligible'|'enrolled'|'other'|'unavailable'>('checking');
 const [backup,setBackup]=useState(false),[busy,setBusy]=useState(false),[setup,setSetup]=useState<Enrollment|null>(null),[visibleKey,setVisibleKey]=useState<string|null>(null),[code,setCode]=useState(''),[note,setNote]=useState('');
 const active=useRef<Enrollment|null>(null),epoch=useRef(0),request=useRef(false);
 // Account switch/unmount discards the private setup and pending form input.
 useEffect(()=>{let disposed=false;ownerTotpStatus(user).then(s=>{if(!disposed)setStatus(s.hasTotp?'enrolled':s.hasFactors?'other':'eligible')}).catch(()=>{if(!disposed)setStatus('unavailable')});
  // eslint-disable-next-line react-hooks/exhaustive-deps -- Deliberately invalidate the latest request and discard its current private setup on unmount.
  return()=>{disposed=true;++epoch.current;active.current?.cancel();active.current=null}
 },[user]);
 useEffect(()=>{if(!setup)return;const delay=Math.max(0,setup.metadata.deadline-Date.now()),timer=window.setTimeout(()=>{setup.cancel();active.current=null;setSetup(null);setVisibleKey(null);setCode('');setNote('Setup expired. Start a fresh setup if needed.')},delay);return()=>window.clearTimeout(timer)},[setup]);
 useEffect(()=>{if(visibleKey===null)return;
  const hide=()=>{setVisibleKey(null);setCode('')},visibility=()=>{if(document.hidden)hide()};
  const timer=window.setTimeout(hide,90000);document.addEventListener('visibilitychange',visibility);
  return()=>{window.clearTimeout(timer);document.removeEventListener('visibilitychange',visibility)}
 },[visibleKey]);
 function clear(){++epoch.current;active.current?.cancel();active.current=null;setSetup(null);setVisibleKey(null);setCode('')}
 async function start(){
  if(request.current||status!=='eligible'||!backup)return;
  const attempt=++epoch.current;request.current=true;setBusy(true);setNote('');
  try{const created=await beginOwnerTotp(user,backup);if(epoch.current!==attempt){created.cancel();return}active.current=created;setSetup(created)}
  catch(error){if(epoch.current===attempt)setNote(safeTotpMessage(error))}
  finally{request.current=false;if(epoch.current===attempt)setBusy(false)}
 }
 async function toggleKey(){
  if(visibleKey!==null){setVisibleKey(null);return}
  if(!setup||request.current)return;const attempt=epoch.current;request.current=true;setBusy(true);
  try{const key=await setup.reveal();if(epoch.current===attempt)setVisibleKey(key)}
  catch(error){if(epoch.current===attempt){clear();setBusy(false);setNote(safeTotpMessage(error))}}
  finally{request.current=false;if(epoch.current===attempt)setBusy(false)}
 }
 async function complete(){
  if(request.current||!setup||!backup||!isTotpCode(code))return;
  const attempt=epoch.current;const current=setup,value=code;request.current=true;setBusy(true);setVisibleKey(null);setCode('');
  try{await current.complete(value,backup);if(epoch.current===attempt){clear();setStatus('enrolled');setNote('Authenticator enrolled. Sign out and then sign in with your Google account and authenticator to verify the session.');setBusy(false)}}
  catch(error){if(epoch.current===attempt)setNote(safeTotpMessage(error))}
  finally{request.current=false;if(epoch.current===attempt)setBusy(false)}
 }
 async function signOut(){if(request.current)return;request.current=true;setBusy(true);try{await signOutBrand()}catch{setNote('Could not sign out. Use the Studio sign-out action when ready.')}finally{request.current=false;setBusy(false)}}
 if(status==='checking'||status==='unavailable')return null;
 if(status==='other')return <p role="status">A different verification factor is already enrolled. No authenticator enrollment will be attempted here.</p>;
 if(status==='enrolled')return <section aria-label="Owner authenticator status" className="native-owner-totp"><p>Authenticator enrolled. Native publishing needs a Google sign-in completed with your authenticator.</p><div className="owner-auth-actions"><Button type="button" variant="outline" disabled={busy} onClick={signOut}>Sign out to verify</Button></div>{note&&<p role="status">{note}</p>}</section>;
 return <OwnerTotpEnrollmentView backup={backup} busy={busy} setup={setup} visibleKey={visibleKey} code={code} note={note} setBackup={setBackup} setCode={setCode} start={start} toggleKey={toggleKey} complete={complete} cancelSetup={()=>{clear();setNote('Setup canceled. No enrollment was committed.')}}/>;
}
/** Presentation only; real owner authentication and private setup remain in the controller above. */
export function OwnerTotpEnrollmentView({backup,busy,setup,visibleKey,code,note,setBackup,setCode,start,toggleKey,complete,cancelSetup}:{backup:boolean;busy:boolean;setup:Pick<Enrollment,'metadata'>|null;visibleKey:string|null;code:string;note:string;setBackup:(v:boolean)=>void;setCode:(v:string)=>void;start:()=>void;toggleKey:()=>void;complete:()=>void;cancelSetup:()=>void}){
 return <section aria-label="Owner authenticator enrollment" className="native-owner-totp">
  <h3>Secure Atom publishing</h3><p>Set up an authenticator only for this verified Studio owner. Once enrolled, Studio sign-in needs your authenticator. Losing every backed-up authenticator can lock you out. No product or data will be changed.</p>
  <label><input type="checkbox" checked={backup} disabled={busy||!!setup} onChange={e=>setBackup(e.target.checked)}/> I have a securely backed-up authenticator or recovery plan and understand the sign-in requirement.</label>
  {!setup?<div className="owner-auth-actions"><Button type="button" disabled={!backup||busy} onClick={start}>{busy?'Verifying Google…':'Begin authenticator setup'}</Button></div>:<>
   <p>Add a time-based account named Anithix Studio in your authenticator. Use its manual setup key. Do not share or save the key in chat, screenshots or logs.</p>
   <div className="owner-auth-actions"><Button type="button" variant="outline" disabled={busy} onClick={toggleKey}>{visibleKey!==null?'Hide setup key':'Show private setup key'}</Button></div>
   {visibleKey!==null&&!busy&&<div aria-label="Private setup key" data-private="true"><code style={{overflowWrap:'anywhere',userSelect:'none'}}>{visibleKey}</code></div>}
   <p className="owner-auth-meta">{setup.metadata.digits} digits · {setup.metadata.seconds} seconds · {setup.metadata.algorithm}</p>
   <label className="owner-auth-code">Authenticator code<Input type="password" aria-label="Enrollment authenticator code" autoComplete="off" inputMode="numeric" maxLength={6} value={code} disabled={busy} onChange={e=>setCode(e.target.value.replace(/[^0-9]/g,'').slice(0,6))}/></label>
   <div className="owner-auth-actions"><Button type="button" disabled={busy||!isTotpCode(code)} onClick={complete}>{busy?'Verifying enrollment…':'Confirm enrollment'}</Button>
   <Button type="button" variant="outline" disabled={busy} onClick={cancelSetup}>Cancel setup</Button></div>
  </>}
  {note&&<p role="status">{note}</p>}
 </section>;
}
