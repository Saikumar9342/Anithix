'use client';
import {useEffect,useMemo,useRef,useState,type ReactNode,type CSSProperties} from 'react';
import {ArrowUpRight,Link2Off,LockKeyhole,RefreshCw,CheckCircle2,Monitor,AlertCircle} from 'lucide-react';
import {useBrand} from './BrandProvider';
import {ProductIcon} from './ProductVisual';
import {buildPreviewConfig,ORBIS_ORIGIN,previewUrl,readPreviewEvent,type PreviewMode} from '@/lib/preview-contract/orbis-bridge.mjs';
import type {UiProduct,UiProductId} from '@/lib/ui-contract/ui-consumer.mjs';
import './real-app-preview.css';

export const ORBIS_EMBED_READY=process.env.NEXT_PUBLIC_ANITHIX_ORBIS_EMBED_READY==='1';
const APP_LINKS:Partial<Record<UiProductId,string>>={orbis:'https://orbis.anithix.com',graviton:'https://graviton.anithix.com'};
const DISCONNECTED_REASON:Record<UiProductId,string>={orbis:'The real Orbis preview connection is not enabled yet.',atom:'The resume editor has not been connected to this Studio. Its deployment and preview security need review.',graviton:'Graviton is available as a separate application. Its secure embedded preview is not connected.',lumen:'The portfolio editor has not been connected to this Studio.',forge:'The project scaffolder is still a local prototype, with no verified hosted preview.',univault:'The document organizer is still a mobile prototype, with no verified web preview.',pulse:'The desktop game activity prototype has no verified web preview.'};
type Status='connecting'|'waiting'|'applied'|'timeout';
const WAIT_MS=15000;
function OpenApp({id,children}:{id:UiProductId;children:ReactNode}){const url=APP_LINKS[id];return url?<a className="brand-secondary real-open-app" href={url} target="_blank" rel="noopener noreferrer">{children}<ArrowUpRight size={16}/></a>:null;}
function Disconnected({id}:{id:UiProductId}){
 const {manifest}=useBrand(),brand=manifest.products[id];
 return <section className="real-disconnected" aria-label="Real application not connected"><div className="real-disconnected-icon"><ProductIcon id={id} brand={brand}/><span><Link2Off size={19}/></span></div><h3>{brand.name}</h3><p>Real app preview not connected</p><p>{DISCONNECTED_REASON[id]}</p><OpenApp id={id}>Open {brand.name}</OpenApp><small>Configuration is read-only until a verified live preview is connected.</small></section>
}
function EmbeddedOrbis({mode,settings,device,onApplied}:{mode:PreviewMode;settings:UiProduct;device:'desktop'|'tablet'|'mobile';onApplied:(applied:boolean)=>void}){
 const frame=useRef<HTMLIFrameElement>(null),deviceBox=useRef<HTMLDivElement>(null),[width,setWidth]=useState(0),[session,setSession]=useState(0),[nonce,setNonce]=useState<string|null>(null),[status,setStatus]=useState<Status>('connecting');
 const transport=useRef(false),pending=useRef<number|null>(null),sequence=useRef(0),nonceRef=useRef<string|null>(null),timer=useRef<ReturnType<typeof setTimeout>|null>(null),lastSent=useRef(''),latest=useRef({mode,settings}),notify=useRef(onApplied);
 const key=useMemo(()=>JSON.stringify({mode,config:mode==='draft'?settings:null}),[mode,settings]);latest.current={mode,settings};notify.current=onApplied;
 const clearTimer=()=>{if(timer.current)clearTimeout(timer.current);timer.current=null};
 const wait=()=>{clearTimer();timer.current=setTimeout(()=>{setStatus('timeout');notify.current(false)},WAIT_MS)};
 const sendLatest=()=>{const n=nonceRef.current,w=frame.current?.contentWindow;if(!n||!w||!transport.current)return;const input=latest.current,k=JSON.stringify({mode:input.mode,config:input.mode==='draft'?input.settings:null});if(lastSent.current===k&&pending.current!==null)return;
  const requestId=++sequence.current;let message;try{message=buildPreviewConfig(n,requestId,input.mode,input.settings)}catch{setStatus('timeout');notify.current(false);return}
  pending.current=requestId;lastSent.current=k;notify.current(false);setStatus('waiting');wait();w.postMessage(message,ORBIS_ORIGIN);
 };
 useEffect(()=>{
  let n:string;try{n=Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('')}catch{setStatus('timeout');notify.current(false);return}
  transport.current=false;pending.current=null;sequence.current=0;nonceRef.current=n;lastSent.current='';notify.current(false);setStatus('connecting');wait();
  function receive(event:MessageEvent){const kind=readPreviewEvent(event,frame.current?.contentWindow||null,n,pending.current);if(kind==='ready'&&!transport.current){transport.current=true;sendLatest()}else if(kind==='applied'){pending.current=null;clearTimer();const input=latest.current,currentKey=JSON.stringify({mode:input.mode,config:input.mode==='draft'?input.settings:null});if(currentKey===lastSent.current){setStatus('applied');notify.current(true)}else sendLatest()}}
  window.addEventListener('message',receive);setNonce(n);
  return()=>{window.removeEventListener('message',receive);clearTimer();transport.current=false;pending.current=null;nonceRef.current=null;notify.current(false)};
  // A fresh session is exclusively created by explicit Retry; device resizing does not reload the app.
  // eslint-disable-next-line react-hooks/exhaustive-deps
 },[session]);
 useEffect(()=>{if(!transport.current)return;if(lastSent.current===key&&pending.current===null)return;sendLatest()
  // eslint-disable-next-line react-hooks/exhaustive-deps
 },[key]);
 const virtualWidth=device==='desktop'?1280:device==='tablet'?768:390,virtualHeight=device==='desktop'?800:device==='tablet'?900:844;
 const scale=Math.min(1,(width||virtualWidth)/virtualWidth);
 useEffect(()=>{const el=deviceBox.current;if(!el)return;const measure=()=>setWidth(el.clientWidth||0);const observer=new ResizeObserver(measure);observer.observe(el);measure();return()=>observer.disconnect()},[]);
 const label=status==='applied' ?'Actual app confirmed this view':status==='waiting'?'Waiting for the app to confirm':status==='timeout'?'Preview not confirmed. Open Orbis to sign in or retry.':'Connecting to Orbis';
 return <div className="real-preview"><div className="reference-frame-address" aria-label="Preview origin"><span aria-hidden="true"><i/><i/><i/></span><div><LockKeyhole size={12}/> orbis.anithix.com/studio-preview</div></div><div className="real-preview-toolbar"><span className={'real-preview-status '+status} role="status"><span className="real-status-dot"/>{label}</span><OpenApp id="orbis">Open Orbis</OpenApp>{status==='timeout'&&<button className="brand-secondary real-retry" onClick={()=>{setNonce(null);setSession(v=>v+1)}}><RefreshCw size={15}/> Retry</button>}</div>
  <div ref={deviceBox} className={'real-device real-device-'+device} style={{'--real-viewport-width':virtualWidth+'px','--real-viewport-height':virtualHeight+'px','--real-scale':scale,'--real-scaled-height':virtualHeight*scale+'px'} as CSSProperties}>{nonce?<iframe key={nonce} ref={frame} src={previewUrl(nonce)} title="Actual Orbis application preview" sandbox="allow-scripts allow-same-origin" referrerPolicy="no-referrer" allow="camera 'none'; microphone 'none'; geolocation 'none'; payment 'none'"/>:<div className="real-connection-empty"><Monitor size={28}/><p>Connecting to real application...</p></div>}</div>
  <div className="real-preview-info"><LockKeyhole size={14}/><span>{mode==='draft'?'Draft UI settings are temporary inside this frame.':'Published view uses the actual app’s current settings.'} Sign-in and permissions remain with Orbis. <span>{virtualWidth} px viewport · {Math.round(scale*100)}% scale</span></span></div>
 </div>
}
export function RealAppPreview({id,mode,settings,device,onApplied}:{id:UiProductId;mode:PreviewMode;settings:UiProduct;device:'desktop'|'tablet'|'mobile';onApplied:(applied:boolean)=>void}){
 useEffect(()=>{onApplied(false)},[id,onApplied]);
 if(id==='orbis'&&ORBIS_EMBED_READY)return <EmbeddedOrbis mode={mode} settings={settings} device={device} onApplied={onApplied}/>;
 return <Disconnected id={id}/>;
}
