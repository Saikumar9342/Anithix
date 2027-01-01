'use client';
import {useEffect,useLayoutEffect,useRef,useState} from 'react';
import type {User} from 'firebase/auth';
import {Button} from '@/components/ui/button';
import {MonitorSmartphone,Link2,Unplug,Maximize2,Minimize2} from 'lucide-react';
import {ownerTotpStatus} from '@/lib/firebase-brand-client';
import {atomMirrorConfig,readAtomMirrorEvent,type AtomMirrorGeometry} from '@/lib/preview-contract/atom-draft-mirror.mjs';
import './hosted-atom-canvas.css';

const HOSTED_ORIGIN='https://studio.anithix.com';
const MODES={synthetic:{origin:'http://127.0.0.1:18784',protocol:'anithix-atom-local-canvas-v1'},private:{origin:'http://127.0.0.1:18785',protocol:'anithix-atom-private-canvas-v1'}} as const;
type Mode=keyof typeof MODES;
type ViewState='closed'|'ready'|'paired'|'live'|'paused';
type LoopbackRequest=RequestInit&{targetAddressSpace:'loopback'};
function exact(v:unknown,keys:string[]):v is Record<string,unknown>{return !!v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k))}
export function HostedAtomCanvas({user,draftGeometry}:{user:User;draftGeometry?:AtomMirrorGeometry}){
 const [auth,setAuth]=useState<'checking'|'owner'|'blocked'>('checking'),[launching,setLaunching]=useState(false),[open,setOpen]=useState(false),[state,setState]=useState<ViewState>('closed'),[note,setNote]=useState('');
 const [mode,setMode]=useState<Mode>('synthetic');const local=MODES[mode];
 const [mirrorNonce,setMirrorNonce]=useState<string|null>(null),[mirrorState,setMirrorState]=useState<'off'|'waiting'|'applied'|'unconfirmed'>('off');
 const mirrorSequence=useRef(0),mirrorPending=useRef<number|null>(null),mirrorTimer=useRef<ReturnType<typeof setTimeout>|null>(null);
 const iframe=useRef<HTMLIFrameElement>(null),mount=useRef(true),section=useRef<HTMLElement>(null),header=useRef<HTMLElement>(null);
 const [focused,setFocused]=useState(false),[frameHeight,setFrameHeight]=useState<number>();
 useEffect(()=>{mount.current=true;let active=true;
  ownerTotpStatus(user).then(v=>{if(active)setAuth(v.verifiedMfa?'owner':'blocked')}).catch(()=>{if(active)setAuth('blocked')});
  return()=>{active=false;mount.current=false};
 },[user]);
 useEffect(()=>{
  const receive=(event:MessageEvent)=>{
   const mirror=mode==='synthetic'?readAtomMirrorEvent(event,iframe.current?.contentWindow,local.origin):null;
   if(mirror){if(mirror.type==='ATOM_DRAFT_MIRROR_READY'){mirrorPending.current=null;setMirrorNonce(mirror.nonce);setMirrorState(mirror.nonce?'waiting':'off');}else if(mirror.nonce===mirrorNonce&&mirror.requestId===mirrorPending.current){mirrorPending.current=null;if(mirrorTimer.current)clearTimeout(mirrorTimer.current);setMirrorState(mirror.applied?'applied':'unconfirmed');}return;}
   if(event.origin!==local.origin||event.source!==iframe.current?.contentWindow||!exact(event.data,['protocol','state'])||event.data.protocol!==local.protocol||!['closed','ready','paired','live','paused'].includes(String(event.data.state)))return;
   const next=event.data.state as ViewState;setState(next);
   if(next==='ready')setNote('Private local frame loaded. Enter its one-time companion code.');
   if(next==='live')setNote('Actual native emulator connected locally. No hosted screenshot relay or publication.');
   if(next==='paused')setNote(mode==='private'?'Return to Atom in the native emulator window after Google sign-in or a system picker.':'Native rendering paused. Keep the dedicated review app open in its emulator.');
   if(next==='closed'){setMirrorNonce(null);setMirrorState('off');mirrorPending.current=null;}
   if(next==='closed')setNote('The local pairing session closed. Restart the companion for a fresh code.');
  };
  window.addEventListener('message',receive);return()=>window.removeEventListener('message',receive);
 },[local,mode,mirrorNonce]);
 useEffect(()=>{
  if(mirrorTimer.current)clearTimeout(mirrorTimer.current);mirrorPending.current=null;
  if(!open||mode!=='synthetic'||state!=='live'||auth!=='owner'||!mirrorNonce||!draftGeometry)return;
  const timer=setTimeout(()=>{const target=iframe.current?.contentWindow;if(!target)return;try{const requestId=++mirrorSequence.current;mirrorPending.current=requestId;setMirrorState('waiting');target.postMessage(atomMirrorConfig(mirrorNonce,requestId,draftGeometry),local.origin);mirrorTimer.current=setTimeout(()=>{if(mirrorPending.current===requestId){mirrorPending.current=null;setMirrorState('unconfirmed')}},15000)}catch{setMirrorState('unconfirmed')}},250);
  return()=>{clearTimeout(timer);if(mirrorTimer.current)clearTimeout(mirrorTimer.current);mirrorPending.current=null};
 },[open,mode,state,auth,mirrorNonce,draftGeometry,local.origin]);
 useEffect(()=>{
  if(!open||state!=='closed')return;
  const timer=setTimeout(()=>setNote('No verified local iframe response. Check browser loopback access, or use local Studio in Chrome on this computer.'),10000);
  return()=>clearTimeout(timer);
 },[open,state]);
 useEffect(()=>{
  const changed=()=>setFocused(document.fullscreenElement===section.current);
  document.addEventListener('fullscreenchange',changed);return()=>document.removeEventListener('fullscreenchange',changed);
 },[]);
 useLayoutEffect(()=>{
  if(!open)return;
  const measure=()=>{const frame=iframe.current;if(!frame)return;
   const top=frame.getBoundingClientRect().top;
   const narrow=frame.clientWidth<=560;
   const available=Math.floor(window.innerHeight-Math.max(top,0)-(state==='live'?6:18));
   // Narrow local frames stack the QA tools below the screen; avoid a nested scroll pane.
   const next=narrow?Math.max(1120,available):Math.max(400,available);
   setFrameHeight(previous=>previous===next?previous:next);
  };
  const observer=new ResizeObserver(measure);if(header.current)observer.observe(header.current);
  if(section.current)observer.observe(section.current);
  measure();window.addEventListener('resize',measure);window.addEventListener('scroll',measure,{passive:true});
  document.addEventListener('fullscreenchange',measure);
  return()=>{observer.disconnect();window.removeEventListener('resize',measure);window.removeEventListener('scroll',measure);document.removeEventListener('fullscreenchange',measure)};
 },[open,focused,state]);
 async function toggleFocus(){
  try{if(document.fullscreenElement===section.current)await document.exitFullscreen();else if(section.current&&document.fullscreenEnabled)await section.current.requestFullscreen();else setNote('Full-screen display is unavailable in this browser. Hide screen controls to give the emulator more room.')}
  catch{setNote('Full-screen display could not be opened. Hide screen controls to give the emulator more room.')}
 }
 async function connect(){
  if(auth!=='owner'||launching)return;
  if(window.location.origin!==HOSTED_ORIGIN||!window.isSecureContext){setNote('Open the verified Studio HTTPS domain on the computer running your emulator.');return}
  setLaunching(true);setNote('Connecting to your computer. Allow Loopback Network Access if your browser asks.');
  try{
   let denied=false;try{denied=(await navigator.permissions.query({name:'loopback-network' as PermissionName})).state==='denied'}catch{}
   if(denied){setNote('Loopback access is blocked. Allow it for studio.anithix.com in your browser site permissions, then retry.');return}
   const options:LoopbackRequest={method:'GET',mode:'cors',credentials:'omit',cache:'no-store',redirect:'error',targetAddressSpace:'loopback',signal:AbortSignal.timeout(30000)};
   const response=await fetch(local.origin+'/ready',options);
   if(!response.ok)throw Error('Local companion unavailable');
   const value=await response.json();if(!exact(value,['protocol','frameOrigin'])||value.protocol!==local.protocol||value.frameOrigin!==local.origin)throw Error('Wrong companion');
   if(mount.current){setOpen(true);setState('closed');setNote('Companion found. Enter the one-time code inside the private local frame.')}
  }catch{if(mount.current)setNote('Local preview not connected. Start the Atom companion on this same computer, allow browser loopback access and retry. No phone or cloud connection is attempted.')}
  finally{if(mount.current)setLaunching(false)}
 }
 function close(){if(document.fullscreenElement===section.current)void document.exitFullscreen();setOpen(false);setState('closed');setMirrorNonce(null);setMirrorState('off');setNote('Local frame closed. No remote capture or publication is active.')}
 return <section ref={section} className="hosted-atom-canvas" data-state={state} aria-label="Atom hosted local native Canvas">
  <header ref={header}><MonitorSmartphone size={20}/><div><strong>Atom · Native Android Canvas</strong><small>{state==='live'?(mode==='private'?'Live private account · local only':'Live dedicated emulator · synthetic data'):state==='paired'?'Paired · waiting for native frame':state==='paused'?'Native frame paused':state==='ready'?'Local companion · not paired':'Not connected'}</small></div>{open&&<><Button variant="outline" size="studio" type="button" aria-pressed={focused} onClick={()=>void toggleFocus()}>{focused?<Minimize2 size={15}/>:<Maximize2 size={15}/>} {focused?'Restore display':'Maximize display'}</Button><Button variant="outline" size="studio" type="button" onClick={close}><Unplug size={15}/> Close local frame</Button></>}</header>
  {open?<iframe ref={iframe} style={frameHeight?{height:frameHeight}:undefined} src={local.origin+'/canvas'} title="Private local Atom Android emulator and controls" sandbox="allow-scripts allow-same-origin" allow="loopback-network; camera 'none'; microphone 'none'; geolocation 'none'; payment 'none'" referrerPolicy="no-referrer" />:<div className="hosted-atom-connect">
    <h3>Connect a local Android emulator</h3><div className="atom-preview-modes" role="group" aria-label="Atom preview mode"><Button type="button" variant="outline" size="studio" aria-pressed={mode==='synthetic'} disabled={launching} onClick={()=>{setMode('synthetic');setNote('')}}>Synthetic QA</Button><Button type="button" variant="outline" size="studio" aria-pressed={mode==='private'} disabled={launching} onClick={()=>{setMode('private');setNote('')}}>Private live app</Button></div><p>Start the free Atom Canvas companion on this computer. Then connect here and pair its one-time code. Your real native preview stays in a separate localhost frame; the hosted Studio cannot read its screenshot or pairing code.</p>
    <p>{mode==='private'?'Runs the real Atom APK using your own locally authenticated account. Real actions modify real data. Complete Google sign-in and external Android pickers in the native emulator window. Screen frames never leave localhost.':'No login or production data. Use synthetic QA for local geometry experiments. USB is not required.'}</p>
    <Button type="button" size="studio" disabled={auth!=='owner'||launching} onClick={()=>void connect()}><Link2 size={15}/> {launching?'Connecting…':mode==='private'?'Connect private live emulator':'Connect local emulator'}</Button>
    {auth!=='owner'&&<small role="status">{auth==='checking'?'Verifying your owner and multifactor access…':'A verified owner/multifactor session is required. Re-sign in using your enrolled authenticator if needed.'}</small>}
   </div>}
  {note&&<p role="status">{note}</p>}
  {mode==='synthetic'&&open&&<p role="status">{mirrorState==='off'?'To mirror mapped changes, open Local QA controls in the emulator and enable Mirror six Studio draft controls.':mirrorState==='applied'?'Actual synthetic Android renderer confirmed the six mapped geometry fields. Other screen, theme and layout changes are not mirrored.':mirrorState==='waiting'?'Waiting for exact native draft acknowledgement.':'Native draft not confirmed; check emulator. Only six geometry controls are supported.'}</p>}
  <small>Local preview only. Publication, full element mapping and native account data are independent. No public relay, server-side device access, or remote screenshot upload.</small>
 </section>
}