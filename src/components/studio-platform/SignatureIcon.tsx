'use client';
import {NativeImage} from "@/components/ui/native-image";
import {Button} from '@/components/ui/button';
import {useState} from 'react';
import {Download,Sparkles} from 'lucide-react';
import {validateIconPng} from '@/lib/brand-contract/brand-consumer.mjs';
import './signature-loaders.css';
import './signature-icons.css';
import './orbis-aperture-motion.css';
import {OrbisApertureMotion} from './OrbisApertureMotion';
import OrbisOrbitMotion from './OrbisOrbitMotion';
import './orbis-selected-motion.css';
const SIGNATURES={
 anithix:{label:'Anithix',loader:'converge'},
 atom:{label:'Atom',loader:'orbit'},
 orbis:{label:'Orbis',loader:'sweep'},
 graviton:{label:'Graviton',loader:'well'},
 lumen:{label:'Lumen',loader:'refract'},
 forge:{label:'Forge',loader:'strike'},
 univault:{label:'UniVault',loader:'seal'},
 pulse:{label:'Pulse',loader:'scan'},
} as const;
type Key=keyof typeof SIGNATURES;
const keyOf=(id:string):Key|null=>Object.hasOwn(SIGNATURES,id)?id as Key:null;
const path=(id:Key,format:'svg'|'png',aperture=false)=>id==='atom'?(format==='png'?'/runtime-icons/atom-approved-128.png':'/runtime-icons/atom-native-mark.svg'):'/signature-icons/'+(id==='orbis'&&aperture?'orbis-aperture':id)+'.'+format;
export function SignatureLoader({id,reduced=false,label='Loading…',aperture=false}:{id:string;reduced?:boolean;label?:string;aperture?:boolean}){
 const key=keyOf(id);if(!key)return null;
 return <span className="anx-loader" role="status" data-loader={SIGNATURES[key].loader} data-motion={reduced?'reduced':'standard'}><span className="anx-loader__visual" data-aperture={key==='orbis'&&aperture} data-logo-motion={key==='orbis'} aria-hidden="true">{key==='orbis'?(aperture?<OrbisApertureMotion/>:<span className="orbis-selected-mark-motion"><NativeImage alt="" src={path(key,'png',false)}/></span>):<NativeImage alt="" src={path(key,'svg',aperture)}/>}</span><span className="anx-loader__status">{label}</span></span>;
}
export function SignatureIcon({id,onUse,disabled=false,reduced=false,currentOrbit=false}:{id:string;onUse:(png:string,modernTypography?:boolean)=>void;disabled?:boolean;reduced?:boolean;currentOrbit?:boolean}){
 const key=keyOf(id),[working,setWorking]=useState(false),[message,setMessage]=useState(''),[loading,setLoading]=useState(false),[aperture,setAperture]=useState(id==='orbis'),[showCurrent,setShowCurrent]=useState(false);
 if(!key||key==='anithix')return null;
 async function select(modernTypography=false){
  if(!key||working||disabled)return;setWorking(true);setMessage('');
  try{
   const response=await fetch(path(key,'png',aperture),{credentials:'omit',redirect:'error',cache:'force-cache'});
   if(!response.ok||response.headers.get('content-type')?.split(';')[0]!=='image/png')throw Error();
   const data=new Uint8Array(await response.arrayBuffer());if(data.length>18400)throw Error();
   const uri='data:image/png;base64,'+btoa(String.fromCharCode(...data));
   onUse(validateIconPng(uri),modernTypography&&key==='orbis'&&aperture);setMessage(modernTypography?'Aperture and modern typography placed in draft. Review before publishing.':'Signature icon placed in draft. Review and publish to make it live.');
  }catch{setMessage('Icon could not be verified. Existing draft preserved.');}finally{setWorking(false);}
 }
 return <section className="signature-control" aria-label="Signature app icon">
  <div className="signature-heading"><span className="signature-mark"><NativeImage src={path(key,'svg',aperture)} alt={SIGNATURES[key].label+' signature icon'}/></span><div><strong>{key==='atom'?'Atom native mobile mark':key==='orbis'&&aperture?'Aperture · Orbis':'Signature icon'}</strong><small>{key==='atom'?'Actual bundled native mark · catalog icon only':'Original vector mark · Anithix collection'}</small></div></div>
  {key==='orbis'&&<div className="signature-variants" role="group" aria-label="Orbis icon designs">{[true,false].map(v=><Button key={String(v)} variant="outline" size="studio" type="button" aria-pressed={aperture===v} disabled={working||disabled} onClick={()=>{setAperture(v);setMessage('')}}><NativeImage src={path(key,'svg',v)} alt=""/>{v?'Aperture':'Original orbit'}</Button>)}</div>}
  <div className="signature-actions"><Button variant="outline" size="studio" type="button" className="brand-secondary" disabled={working||disabled} onClick={()=>select(false)}><Sparkles size={14}/> {working?'Checking…':'Use in draft'}</Button>{key==='orbis'&&aperture&&<Button type="button" variant="default" size="studio" className="brand-primary" disabled={working||disabled} onClick={()=>select(true)}>Use icon + modern type</Button>}<a href={path(key,'svg',aperture)} download><Download size={14}/> SVG</a><Button variant="ghost" size="studio" type="button" className="signature-text" aria-pressed={loading} onClick={()=>setLoading(v=>!v)}>{loading?'Hide motion':'Preview motion'}</Button></div>
  {currentOrbit&&key==="orbis"&&<><Button variant="ghost" size="studio" type="button" aria-pressed={showCurrent} onClick={()=>setShowCurrent(v=>!v)}>{showCurrent?"Hide current icon motion":"Preview current orbit motion"}</Button>{showCurrent&&<div className="signature-motion" data-motion={reduced?"reduced":"standard"} role="status"><OrbisOrbitMotion/><small>Current orbit logo · real Orbis loading animation</small></div>}</>}
  {loading&&<div className="signature-motion"><SignatureLoader id={key} reduced={reduced} aperture={aperture} label={key==='atom'?'Illustrative motion only; native precision launch is separate':'Loading animation preview'}/></div>}
  {message&&<p className="signature-message" role="status">{message}</p>}
  <details className="signature-library"><summary>Explore the full icon family</summary><div>{(Object.keys(SIGNATURES) as Key[]).map(i=><a key={i} href={path(i,'svg')} download title={'Download '+SIGNATURES[i].label+' SVG'}><NativeImage src={path(i,'svg')} alt=""/><span>{SIGNATURES[i].label}</span></a>)}</div><small>SVG source is downloadable. App identity uses compatible, verified PNG copies. Loading effects are proposals until each runtime integrates them.</small></details>
 </section>
}
