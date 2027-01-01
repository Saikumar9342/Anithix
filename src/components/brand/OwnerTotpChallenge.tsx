'use client';
import './owner-totp.css';
import {useEffect,useRef,useState} from 'react';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import {isTotpCode,safeTotpMessage,type TotpChallenge} from '@/lib/owner-totp-contract';
export function OwnerTotpChallenge({challenge,onDone,presentation="default"}:{challenge:TotpChallenge;onDone:()=>void;presentation?:"default"|"entrance"}){
 const [id,setId]=useState(challenge.options[0]?.id??''),[code,setCode]=useState(''),[busy,setBusy]=useState(false),[note,setNote]=useState('');
 const request=useRef(false),mounted=useRef(false);
 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;queueMicrotask(()=>{if(!mounted.current)challenge.cancel()})}},[challenge]);
 async function submit(){
  if(request.current||!isTotpCode(code))return;
  request.current=true;setBusy(true);setNote('');const value=code;setCode('');
  try{await challenge.submit(id,value);onDone()}catch(error){setNote(safeTotpMessage(error))}finally{request.current=false;setBusy(false)}
 }
 return <section aria-label="Authenticator verification" className="owner-totp-challenge" data-presentation={presentation}>
  {presentation==="default"&&<><h2>Verify your sign-in</h2><p>Enter the current code from your authenticator app. Cancel to return to Google sign-in.</p></>}
  {challenge.options.length>1&&<label>Authenticator<select value={id} disabled={busy} onChange={e=>setId(e.target.value)}>{challenge.options.map(o=><option key={o.id} value={o.id}>{o.label}</option>)}</select></label>}
  <label className="owner-auth-code">Six-digit code{presentation==="entrance"?<span className="owner-code-boxes">
   {Array.from({length:6},(_,index)=><span key={index} aria-hidden="true" className="owner-code-cell" data-filled={index<code.length} data-current={index===Math.min(code.length,5)}>{index<code.length?'•':''}</span>)}
   <Input type="password" inputMode="numeric" autoComplete="one-time-code" aria-label="Authenticator verification code" maxLength={6} value={code} disabled={busy} autoFocus onChange={e=>setCode(e.target.value.replace(/[^0-9]/g,'').slice(0,6))} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();void submit()}}}/>
  </span>:<Input type="password" inputMode="numeric" autoComplete="one-time-code" aria-label="Authenticator verification code" maxLength={6} value={code} disabled={busy} onChange={e=>setCode(e.target.value.replace(/[^0-9]/g,'').slice(0,6))}/>}</label>
  <div className="owner-auth-actions"><Button type="button" disabled={busy||!isTotpCode(code)} onClick={submit}>{busy?'Verifying…':'Verify code'}</Button>
  <Button type="button" variant="outline" disabled={busy} onClick={()=>{challenge.cancel();setCode('');onDone()}}>Cancel</Button></div>
  {note&&<p role="alert">{note}</p>}
 </section>;
}
