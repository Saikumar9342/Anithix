'use client';
import {Button} from '@/components/ui/button';
import {OrbisSsoLinkControls,ORBIS_PREVIEW_SSO_READY} from './OrbisSsoLinkControls';
import type {User} from 'firebase/auth';
import {createPortal} from 'react-dom';
import {useEffect,useMemo,useRef,useState,type ReactNode,type CSSProperties} from 'react';
import {ArrowUpRight,Link2Off,LockKeyhole,RefreshCw} from 'lucide-react';
import {useBrand} from './BrandProvider';
import {ProductIcon} from './ProductVisual';
import {SignatureLoader} from '@/components/studio-platform/SignatureIcon';
import {readThemeCapability,themeConfig,readThemeApplied} from '@/lib/preview-contract/theme-preview.mjs';
import {validateDesignProduct,type DesignProduct} from '@/lib/design-contract/design-consumer.mjs';
import {readExtendedPositionsCapability,readElementOverridesCapability,type PreviewMode} from '@/lib/preview-contract/orbis-bridge.mjs';
import {hasExtendedPositionUiOptions,withoutExtendedPositionUiOptions,hasElementOverrides,withoutElementOverrides} from '@/lib/ui-contract/ui-consumer.mjs';
import {UI_EXTENDED_POSITIONS_READY,UI_ELEMENT_OVERRIDES_READY} from '@/lib/ui-cloud-contract';
import {PREVIEW} from '@/lib/brand-manifest';
import {buildAppPreviewConfig,appPreviewUrl,readAppPreviewEvent,getPreviewConnection,GRAVITON_STAGING_ORIGIN,LUMEN_ORIGIN} from '@/lib/preview-contract/app-bridge.mjs';
import type {UiProduct,UiProductId} from '@/lib/ui-contract/ui-consumer.mjs';
import {layoutConfig,readLayoutApplied,type DashboardLayout} from '@/lib/preview-contract/real-layout.mjs';
import "./real-app-preview.css";
import {layerSelect,readPageLayers,readLayerSelected,type PageLayerState,type LayerSelection} from "@/lib/preview-contract/page-layers.mjs";
type LayerPick={page:string;revision:number;id:string|null;offset:number;trigger:number};
type ThemeDraft={design:DesignProduct;baseRevision:number};
type AppPreviewProps={owner?:User|null;themeDraft?:ThemeDraft|null;id:UiProductId;mode:PreviewMode;settings:UiProduct;device:"desktop"|"tablet"|"mobile";onApplied:(applied:boolean)=>void;layout?:DashboardLayout;onLayoutApplied?:(applied:boolean)=>void;onPageLayers?:(value:PageLayerState|null)=>void;layerPick?:LayerPick;onLayerSelected?:(applied:boolean)=>void;onExtendedPositionsReady?:(available:boolean)=>void;onElementOverridesReady?:(available:boolean)=>void;toolsHost?:HTMLDivElement|null};

export const ORBIS_EMBED_READY=process.env.NEXT_PUBLIC_ANITHIX_ORBIS_EMBED_READY==='1';
export const GRAVITON_EMBED_READY=process.env.NEXT_PUBLIC_ANITHIX_GRAVITON_EMBED_READY==='1';
export const LUMEN_WEBSITE_READY=process.env.NEXT_PUBLIC_ANITHIX_LUMEN_WEBSITE_READY==='1';
// The audited project has no frontend. Never enable a simulated editor.
export const FORGE_EMBED_READY=false;
export const PULSE_DESIGN_READY=process.env.NEXT_PUBLIC_ANITHIX_PULSE_DESIGN_READY==='1';
// A browser-rendered Flutter build is not the owner's requested native runtime.
export const ATOM_MOBILE_READY=false;
export const UNIVAULT_MOBILE_READY=false;
export function isNativeDesign(id:UiProductId){return id==='atom'||id==='univault'||id==='pulse';}
export function isMobileDesign(id:UiProductId){return id==='atom'||id==='univault';}
export function isRealEmbedEnabled(id:UiProductId){return id==='orbis'?ORBIS_EMBED_READY:id==='graviton'?GRAVITON_EMBED_READY:id==='lumen'?LUMEN_WEBSITE_READY:id==='forge'?FORGE_EMBED_READY:id==='pulse'?PULSE_DESIGN_READY:id==='atom'?ATOM_MOBILE_READY:id==='univault'?UNIVAULT_MOBILE_READY:false;}
const APP_LINKS:Partial<Record<UiProductId,string>>={...(LUMEN_WEBSITE_READY?{lumen:LUMEN_ORIGIN}:{}),orbis:'https://orbis.anithix.com',graviton:GRAVITON_EMBED_READY?GRAVITON_STAGING_ORIGIN:'https://graviton.anithix.com'};
const DISCONNECTED_REASON:Record<UiProductId,string>={orbis:'The real Orbis preview connection is not enabled yet.',atom:'Atom is the genuine Flutter mobile app. A secure native preview connection is required; the web résumé editor is not substituted.',graviton:'Graviton is available as a separate application. Its secure embedded preview is not connected.',lumen:'The portfolio editor has not been connected to this Studio.',forge:'Forge currently has a backend only; a real editor and secure runtime are required before embedding.',univault:'UniVault is a native Flutter app; a native preview connection is required.',pulse:'Pulse is a native Electron app; a renderer preview never exposes desktop activity.'};
type Status='connecting'|'waiting'|'applied'|'timeout';
const WAIT_MS=15000;
function OpenApp({id,children,compact=false,label,onOpen}:{id:UiProductId;children:ReactNode;compact?:boolean;label?:string;onOpen?:()=>void}){const url=APP_LINKS[id];return url?<a className={"brand-secondary real-open-app"+(compact?" real-open-icon":"")} aria-label={compact?label:undefined} title={compact?label:undefined} href={url} target="_blank" rel="noopener noreferrer" onClick={onOpen}>{!compact&&children}<ArrowUpRight size={16}/></a>:null;}
function Disconnected({id}:{id:UiProductId}){
 const {manifest}=useBrand(),brand=manifest.products[id];
 return <section className="real-disconnected" aria-label="Real application not connected"><div className="real-disconnected-icon"><ProductIcon id={id} brand={brand}/><span><Link2Off size={19}/></span></div><h3>{brand.name}</h3><p>Real app preview not connected</p><p>{DISCONNECTED_REASON[id]}</p><OpenApp id={id}>Open {brand.name}</OpenApp><small>Configuration is read-only until a verified live preview is connected.</small></section>
}
function EmbeddedApp({id,mode,settings,device,onApplied,layout,onLayoutApplied,onPageLayers,layerPick,onLayerSelected,onExtendedPositionsReady,onElementOverridesReady,toolsHost,themeDraft=null,owner}:AppPreviewProps){
 const {manifest}=useBrand(),name=manifest.products[id].name,connection=getPreviewConnection(id)!,origin=connection.origin,design=connection.kind==='desktop-design',website=connection.kind==='website';
 const frame=useRef<HTMLIFrameElement>(null),deviceBox=useRef<HTMLDivElement>(null),[size,setSize]=useState({width:0,height:0}),[desktopSizing,setDesktopSizing]=useState<"live"|"tall"|"fit">("live"),[session,setSession]=useState(0),[nonce,setNonce]=useState<string|null>(null),[status,setStatus]=useState<Status>('connecting'),[extendedSupported,setExtendedSupported]=useState(false),[elementsSupported,setElementsSupported]=useState(false);
 const transport=useRef(false),pending=useRef<number|null>(null),sequence=useRef(0),nonceRef=useRef<string|null>(null),timer=useRef<ReturnType<typeof setTimeout>|null>(null),lastSent=useRef(''),latest=useRef({mode,settings}),notify=useRef(onApplied);
 const extendedNegotiated=useRef(false),elementNegotiated=useRef(false),baseApplied=useRef(false),extendedNotify=useRef(onExtendedPositionsReady),elementNotify=useRef(onElementOverridesReady);
 const key=useMemo(()=>JSON.stringify({mode,config:mode==='draft'?settings:null}),[mode,settings]);
 const [themeSupported,setThemeSupported]=useState(false),[themeStatus,setThemeStatus]=useState<'idle'|'awaiting'|'applied'|'unavailable'>('idle');
 const themeNegotiated=useRef(false),themeSequence=useRef(0),themeSent=useRef(''),themePending=useRef<{requestId:number;baseRevision:number}|null>(null),themeTimer=useRef<ReturnType<typeof setTimeout>|null>(null);
 const themeKey=useMemo(()=>JSON.stringify(themeDraft),[themeDraft]);
 const clearThemeTimer=()=>{if(themeTimer.current)clearTimeout(themeTimer.current);themeTimer.current=null};
 const away=useRef(false),lastReturn=useRef(-Infinity);
 const markOpenApp=()=>{if(id==='orbis'&&status!=='applied')away.current=true};
 useEffect(()=>{
  if(id!=='orbis'||ORBIS_PREVIEW_SSO_READY)return;
  // Secure SSO already renews in-place; tab/DevTools focus must not discard the active frame.
  const onVisibility=()=>{if(document.visibilityState==='hidden'){away.current=true;return}onReturn()};
  const onReturn=()=>{
   if(document.visibilityState!=='visible'||!away.current)return;
   away.current=false;
   if(status==='applied'||performance.now()-lastReturn.current<5_000)return;
   // A new nonce reloads only the existing read-only app preview. No credentials
   // cross origins and the actual Orbis auth/passkey gate runs again.
   lastReturn.current=performance.now();setNonce(null);setSession(v=>v+1);
  };
  window.addEventListener('focus',onReturn);document.addEventListener('visibilitychange',onVisibility);
  return()=>{window.removeEventListener('focus',onReturn);document.removeEventListener('visibilitychange',onVisibility)};
 },[id,status]);
 const layoutRequest=useRef(0),layoutPending=useRef<number|null>(null),layoutSent=useRef(''),layoutTimer=useRef<ReturnType<typeof setTimeout>|null>(null),layoutLatest=useRef({layout,onLayoutApplied});
 const layerPage=useRef<PageLayerState|null>(null),layerPending=useRef<LayerSelection|null>(null),layerSequence=useRef(0),layerLatest=useRef({onPageLayers,onLayerSelected});
 const layoutKey=useMemo(()=>JSON.stringify(layout??null),[layout]);
 useEffect(()=>{latest.current={mode,settings};notify.current=onApplied;extendedNotify.current=onExtendedPositionsReady;elementNotify.current=onElementOverridesReady;layerLatest.current={onPageLayers,onLayerSelected};layoutLatest.current={layout,onLayoutApplied}},[mode,settings,onApplied,onPageLayers,onLayerSelected,layout,onLayoutApplied,onExtendedPositionsReady,onElementOverridesReady]);
 const clearLayout=()=>{if(layoutTimer.current)clearTimeout(layoutTimer.current);layoutTimer.current=null};
 const clearTimer=()=>{if(timer.current)clearTimeout(timer.current);timer.current=null};
 const wait=()=>{clearTimer();timer.current=setTimeout(()=>{transport.current=false;pending.current=null;lastSent.current='';extendedNegotiated.current=false;elementNegotiated.current=false;baseApplied.current=false;extendedNotify.current?.(false);elementNotify.current?.(false);setExtendedSupported(false);setElementsSupported(false);setStatus('timeout');notify.current(false)},id==='orbis'&&ORBIS_PREVIEW_SSO_READY&&!baseApplied.current?75000:WAIT_MS)};
 const extendedActivated=PREVIEW||UI_EXTENDED_POSITIONS_READY,elementActivated=PREVIEW||UI_ELEMENT_OVERRIDES_READY;
 const wireInput=()=>{const input=latest.current;let filtered=input.settings;if(id==='orbis'){if(!(extendedActivated&&extendedNegotiated.current))filtered=withoutExtendedPositionUiOptions(filtered);if(!(elementActivated&&elementNegotiated.current))filtered=withoutElementOverrides(filtered);}return {mode:input.mode,settings:filtered,key:JSON.stringify({mode:input.mode,config:input.mode==='draft'?filtered:null})}};
 const exactDraftCovered=()=>latest.current.mode==='published'||((!hasExtendedPositionUiOptions(latest.current.settings)||extendedActivated&&extendedNegotiated.current)&&(!hasElementOverrides(latest.current.settings)||elementActivated&&elementNegotiated.current));
 const sendLatest=()=>{const n=nonceRef.current,w=frame.current?.contentWindow;if(!n||!w||!transport.current)return;const input=wireInput(),k=input.key;if(lastSent.current===k&&pending.current!==null)return;
  const requestId=++sequence.current;let message;try{message=buildAppPreviewConfig(id,n,requestId,input.mode,input.settings)}catch{setStatus('timeout');notify.current(false);return}
  pending.current=requestId;lastSent.current=k;notify.current(false);setStatus('waiting');wait();w.postMessage(message,origin);
 };
 useEffect(()=>{
  // eslint-disable-next-line react-hooks/set-state-in-effect -- Fail closed when secure handshake randomness is unavailable.
  let n:string;try{n=Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('')}catch{setStatus('timeout');notify.current(false);return}
  transport.current=false;pending.current=null;sequence.current=0;nonceRef.current=n;themeNegotiated.current=false;themeSequence.current=0;themeSent.current='';themePending.current=null;clearThemeTimer();setThemeSupported(false);setThemeStatus('idle');lastSent.current='';extendedNegotiated.current=false;elementNegotiated.current=false;baseApplied.current=false;extendedNotify.current?.(false);elementNotify.current?.(false);setExtendedSupported(false);setElementsSupported(false);notify.current(false);layoutRequest.current=0;layoutPending.current=null;layoutSent.current='';layoutLatest.current.onLayoutApplied?.(false);clearLayout();setStatus('connecting');layerPage.current=null;layerPending.current=null;layerSequence.current=0;layerLatest.current.onPageLayers?.(null);layerLatest.current.onLayerSelected?.(false);wait();
  function receive(event:MessageEvent){
   if(id==='orbis'&&baseApplied.current&&readThemeCapability(event,frame.current?.contentWindow||null,n)){
    if(!themeNegotiated.current){themeNegotiated.current=true;setThemeSupported(true)}return;
   }
   if(id==='orbis'&&readThemeApplied(event,frame.current?.contentWindow||null,n,themePending.current)){
    themePending.current=null;clearThemeTimer();setThemeStatus('applied');return;
   }
   if(id==='orbis'&&baseApplied.current&&readExtendedPositionsCapability(event,frame.current?.contentWindow||null,n)){
    if(!extendedNegotiated.current){extendedNegotiated.current=true;setExtendedSupported(true);extendedNotify.current?.(true);if(wireInput().key!==lastSent.current)sendLatest()}
    return;
   }
   // Capability advertisements belong to an authenticated session after its first exact APPLIED.
// A previous capability may already have queued a newer config; still accept the second capability.
// Saving requires the final current configuration's separate exact request acknowledgement.
   if(id==='orbis'&&baseApplied.current&&readElementOverridesCapability(event,frame.current?.contentWindow||null,n)){
    if(!elementNegotiated.current){elementNegotiated.current=true;setElementsSupported(true);elementNotify.current?.(true);if(wireInput().key!==lastSent.current)sendLatest()}
    return;
   }
   if(id==='orbis'&&transport.current&&layerLatest.current.onPageLayers){const page=readPageLayers(event,frame.current?.contentWindow||null,n,layerPage.current?.revision??0);if(page){layerPage.current=page;layerPending.current=null;layerLatest.current.onLayerSelected?.(false);layerLatest.current.onPageLayers(page);return}if(readLayerSelected(event,frame.current?.contentWindow||null,n,layerPending.current)){layerPending.current=null;layerLatest.current.onLayerSelected?.(true);return}}
   if(id==='orbis'&&transport.current&&layoutPending.current!==null&&readLayoutApplied(event,frame.current?.contentWindow||null,n,layoutPending.current)){
    layoutPending.current=null;clearLayout();if(JSON.stringify(layoutLatest.current.layout??null)===layoutSent.current)layoutLatest.current.onLayoutApplied?.(true);return;
   }
   const kind=readAppPreviewEvent(id,event,frame.current?.contentWindow||null,n,pending.current);if(kind==='disconnected'){themeNegotiated.current=false;themePending.current=null;themeSent.current='';clearThemeTimer();setThemeSupported(false);setThemeStatus('unavailable');transport.current=false;pending.current=null;lastSent.current='';extendedNegotiated.current=false;elementNegotiated.current=false;baseApplied.current=false;extendedNotify.current?.(false);elementNotify.current?.(false);setExtendedSupported(false);setElementsSupported(false);clearTimer();clearLayout();layoutPending.current=null;layoutSent.current='';layoutLatest.current.onLayoutApplied?.(false);setStatus('timeout');notify.current(false);layerPage.current=null;layerPending.current=null;layerLatest.current.onPageLayers?.(null);layerLatest.current.onLayerSelected?.(false);return}if(kind==='ready'&&!transport.current){transport.current=true;sendLatest()}else if(kind==='applied'){pending.current=null;clearTimer();const currentKey=wireInput().key;if(currentKey===lastSent.current){baseApplied.current=true;setStatus('applied');notify.current(exactDraftCovered())}else sendLatest()}}
  window.addEventListener('message',receive);setNonce(n);
  return()=>{window.removeEventListener('message',receive);clearTimer();clearLayout();clearThemeTimer();themeNegotiated.current=false;themePending.current=null;themeSent.current='';transport.current=false;pending.current=null;layoutPending.current=null;nonceRef.current=null;extendedNegotiated.current=false;elementNegotiated.current=false;baseApplied.current=false;extendedNotify.current?.(false);elementNotify.current?.(false);notify.current(false);layoutLatest.current.onLayoutApplied?.(false);layerLatest.current.onPageLayers?.(null);layerLatest.current.onLayerSelected?.(false)};
  // A fresh session is exclusively created by explicit Retry; device resizing does not reload the app.
  // eslint-disable-next-line react-hooks/exhaustive-deps
 },[session]);
 useEffect(()=>{
  const n=nonceRef.current,w=frame.current?.contentWindow;
  if(id!=='orbis'||!themeSupported||!n||!w||!themeNegotiated.current||!baseApplied.current)return;
  if(themeSent.current===themeKey)return;
  // No initial clear is required. A later clear restores the consuming app's published palette.
  if(!themeSent.current&&themeDraft===null){themeSent.current=themeKey;return}
  try{const requestId=++themeSequence.current,baseRevision=themeDraft?.baseRevision??0;const message=themeConfig(n,requestId,baseRevision,themeDraft?.design??null,validateDesignProduct);themeSent.current=themeKey;themePending.current={requestId,baseRevision};clearThemeTimer();queueMicrotask(()=>{if(themePending.current?.requestId===requestId)setThemeStatus('awaiting')});themeTimer.current=setTimeout(()=>{themePending.current=null;setThemeStatus('unavailable')},WAIT_MS);w.postMessage(message,origin)}catch{queueMicrotask(()=>setThemeStatus('unavailable'))}
  // eslint-disable-next-line react-hooks/exhaustive-deps -- send only when validated profile or connection changes
 },[themeKey,themeSupported,status,session]);
 useEffect(()=>{if(!transport.current)return;if(lastSent.current===wireInput().key&&pending.current===null){if(!exactDraftCovered())notify.current(false);return}sendLatest()
  // eslint-disable-next-line react-hooks/exhaustive-deps
 },[key]);
 useEffect(()=>{
  const n=nonceRef.current,w=frame.current?.contentWindow;
  if(id!=='orbis'||!layout||status!=='applied'||!n||!w||!transport.current)return;
  if(layoutSent.current===layoutKey)return;
  try{const requestId=++layoutRequest.current;const message=layoutConfig(n,requestId,layout);layoutSent.current=layoutKey;layoutPending.current=requestId;layoutLatest.current.onLayoutApplied?.(false);clearLayout();layoutTimer.current=setTimeout(()=>{layoutPending.current=null;layoutLatest.current.onLayoutApplied?.(false)},WAIT_MS);w.postMessage(message,origin)}catch{layoutLatest.current.onLayoutApplied?.(false)}
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[status,layoutKey,session]);
 useEffect(()=>{const n=nonceRef.current,w=frame.current?.contentWindow,p=layerPage.current;if(id!=='orbis'||status!=='applied'||!layerPick||!n||!w||!p||p.page!==layerPick.page||p.revision!==layerPick.revision)return;const {page,revision,offset,id:layerId}=layerPick;if(layerId!==null&&!p.layers.includes(layerId))return;try{const requestId=++layerSequence.current;layerPending.current={page,revision,id:layerId,requestId};layerLatest.current.onLayerSelected?.(false);w.postMessage(layerSelect(n,page,revision,layerId,requestId,offset),origin)}catch{layerLatest.current.onLayerSelected?.(false)}},[id,status,layerPick,origin]);
 const live=device==='desktop'&&desktopSizing!=='fit',virtualWidth=device==='desktop'?1280:device==='tablet'?768:390,virtualHeight=device==='desktop'?800:device==='tablet'?900:844;
 const scale=live?1:Math.min(1,(size.width||virtualWidth)/virtualWidth);
 useEffect(()=>{const el=deviceBox.current;if(!el)return;const measure=()=>{const width=el.clientWidth,height=el.clientHeight;setSize(old=>old.width===width&&old.height===height?old:{width,height})};const observer=new ResizeObserver(measure);observer.observe(el);measure();return()=>observer.disconnect()},[]);
 const positionsIncomplete=id==='orbis'&&mode==='draft'&&hasExtendedPositionUiOptions(settings)&&!(extendedActivated&&extendedSupported);
 const elementsIncomplete=id==='orbis'&&mode==='draft'&&hasElementOverrides(settings)&&!(elementActivated&&elementsSupported);
 const label=status==='applied' ?positionsIncomplete||elementsIncomplete?'Base styles confirmed; '+(positionsIncomplete&&elementsIncomplete?'extended desktop positions and element overrides':positionsIncomplete?'extended desktop positions':'element overrides')+' are not confirmed':design?'Actual renderer confirmed · native runtime disconnected':website?'Actual website confirmed · editor not connected':'Actual app confirmed this view':status==='waiting'?'Waiting for the app to confirm':status==='timeout'?design||website?'Preview not confirmed. Retry the actual preview connection.':id==='orbis'?'Open Orbis to sign in and verify if needed, then return here to reconnect.':'Preview not confirmed. Open '+name+' to sign in or retry.':'Connecting to '+name;
 const dimensions=live?(size.width&&size.height?size.width+" × "+size.height+" px · 100% actual size":"100% actual size"):(virtualWidth+" px viewport · "+Math.round(scale*100)+"% scale");
 const privacy=mode==='draft'?'Draft preview only. Sign-in and permissions remain with '+name+'.':'Published view uses the actual app settings. Sign-in and permissions remain with '+name+'.';
 const detail=design?'Native activity and account data are unavailable.':website?'Public website only; portfolio editor is not connected.':privacy;
 const reloadSso=useMemo(()=>()=>{setNonce(null);setSession(v=>v+1)},[]); const toolbar=<div className="real-preview-toolbar real-preview-compact-tools"><span className={'real-preview-status '+status} role="status" title={label}><span className="real-status-dot"/><span className="real-status-short" aria-hidden="true">{status==='applied'?(elementsIncomplete?'Elements pending':positionsIncomplete?'Positions pending':'Confirmed'):status==='timeout'?'Not connected':'Connecting'}</span><span className="real-a11y">{label}</span></span>{device==="desktop"&&<div className="real-preview-zoom" role="group" aria-label="Desktop preview sizing"><Button type="button" variant="ghost" size="studio" aria-pressed={desktopSizing==="live"} title="Use the full available canvas at actual size" onClick={()=>setDesktopSizing("live")}>Live size</Button><Button type="button" variant="ghost" size="studio" aria-pressed={desktopSizing==="tall"} title="Inspect a full-height 900 pixel application viewport without scaling" onClick={()=>setDesktopSizing("tall")}>Full height</Button><Button type="button" variant="ghost" size="studio" aria-pressed={desktopSizing==="fit"} title="Fit a fixed 1280 pixel desktop viewport" onClick={()=>setDesktopSizing("fit")}>Fit 1280</Button></div>}<details className="real-preview-inspect"><summary className="real-preview-scale" aria-label="Preview details" title={dimensions}><LockKeyhole size={13}/>{Math.round(scale*100)}%</summary><div className="real-preview-detail-card"><strong>{dimensions}</strong><p>{detail}</p></div></details>{id==='orbis'&&owner&&ORBIS_PREVIEW_SSO_READY&&<OrbisSsoLinkControls key={owner.uid} owner={owner} frame={frame} nonce={nonce} onReload={reloadSso}/>}<OpenApp id={id} compact label={'Open '+name} onOpen={markOpenApp}>Open {name}</OpenApp>{status==='timeout'&&<Button variant="outline" size="studio" className="brand-secondary real-retry" title={label} onClick={()=>{setNonce(null);setSession(v=>v+1)}}><RefreshCw size={15}/> Retry</Button>}</div>;
 return <div className="real-preview" data-preview-sizing={device==="desktop"?desktopSizing:"device"} data-tools-docked={!!toolsHost}>{toolsHost?createPortal(toolbar,toolsHost):toolbar}
  {id==="orbis"&&themeDraft&&<span role="status" className="real-preview-scale">{themeStatus==="applied"?"Theme draft applied (not published)":themeStatus==="unavailable"?"Theme draft not confirmed":themeSupported?"Applying theme draft…":"Waiting for theme preview capability"}</span>}
  <div ref={deviceBox} className={'real-device real-device-'+device} data-live-size={live} style={{'--real-viewport-width':virtualWidth+'px','--real-viewport-height':virtualHeight+'px','--real-scale':scale,'--real-scaled-height':virtualHeight*scale+'px'} as CSSProperties}>{nonce?<iframe key={nonce} ref={frame} src={appPreviewUrl(id,nonce)} title={"Actual "+name+(design?" desktop renderer preview":website?" website preview":" application preview")} sandbox="allow-scripts allow-same-origin" referrerPolicy="no-referrer" allow="camera 'none'; microphone 'none'; geolocation 'none'; payment 'none'"/>:<div className="real-connection-empty"><SignatureLoader id={id} reduced={manifest.products[id].theme.motion==='off'} label={'Connecting to '+name}/></div>}</div>
 </div>
}
export function RealAppPreview({id,mode,settings,device,onApplied,layout,onLayoutApplied,onPageLayers,layerPick,onLayerSelected,onExtendedPositionsReady,onElementOverridesReady,toolsHost,themeDraft=null,owner}:AppPreviewProps){
 useEffect(()=>{onApplied(false);onExtendedPositionsReady?.(false);onElementOverridesReady?.(false)},[id,onApplied,onExtendedPositionsReady,onElementOverridesReady]);
 if(isRealEmbedEnabled(id))return <EmbeddedApp key={id} id={id} mode={isNativeDesign(id)?'draft':mode} settings={settings} device={isMobileDesign(id)?'mobile':device} onApplied={onApplied} layout={layout} onLayoutApplied={onLayoutApplied} onPageLayers={onPageLayers} layerPick={layerPick} onLayerSelected={onLayerSelected} onExtendedPositionsReady={onExtendedPositionsReady} onElementOverridesReady={onElementOverridesReady} toolsHost={toolsHost} themeDraft={themeDraft} owner={owner}/>;
 return <Disconnected id={id}/>;
}
