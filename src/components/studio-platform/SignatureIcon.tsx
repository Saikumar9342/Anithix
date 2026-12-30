'use client';
import {Button} from '@/components/ui/button';
import {useState} from 'react';
import {Download,Sparkles} from 'lucide-react';
import {validateIconPng} from '@/lib/brand-contract/brand-consumer.mjs';
import './signature-loaders.css';
import './signature-icons.css';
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
const path=(id:Key,format:'svg'|'png')=>'/signature-icons/'+id+'.'+format;
export function SignatureLoader({id,reduced=false,label='Loading…'}:{id:string;reduced?:boolean;label?:string}){
 const key=keyOf(id);if(!key)return null;
 return <span className="anx-loader" role="status" data-loader={SIGNATURES[key].loader} data-motion={reduced?'reduced':'standard'}><span className="anx-loader__visual" aria-hidden="true"><img alt="" src={path(key,'svg')}/></span><span className="anx-loader__status">{label}</span></span>;
}
export function SignatureIcon({id,onUse,disabled=false,reduced=false}:{id:string;onUse:(png:string)=>void;disabled?:boolean;reduced?:boolean}){
 const key=keyOf(id),[working,setWorking]=useState(false),[message,setMessage]=useState(''),[loading,setLoading]=useState(false);
 if(!key||key==='anithix')return null;
 async function select(){
  if(!key||working||disabled)return;setWorking(true);setMessage('');
  try{
   const response=await fetch(path(key,'png'),{credentials:'omit',redirect:'error',cache:'force-cache'});
   if(!response.ok||response.headers.get('content-type')?.split(';')[0]!=='image/png')throw Error();
   const data=new Uint8Array(await response.arrayBuffer());if(data.length>18400)throw Error();
   const uri='data:image/png;base64,'+btoa(String.fromCharCode(...data));
   onUse(validateIconPng(uri));setMessage('Signature icon placed in draft. Review and publish to make it live.');
  }catch{setMessage('Icon could not be verified. Existing draft preserved.');}finally{setWorking(false);}
 }
 return <section className="signature-control" aria-label="Signature app icon">
  <div className="signature-heading"><span className="signature-mark"><img src={path(key,'svg')} alt={SIGNATURES[key].label+' signature icon'}/></span><div><strong>Signature icon</strong><small>Original vector mark · Anithix collection</small></div></div>
  <div className="signature-actions"><Button variant="outline" size="studio" type="button" className="brand-secondary" disabled={working||disabled} onClick={select}><Sparkles size={14}/> {working?'Checking…':'Use in draft'}</Button><a href={path(key,'svg')} download><Download size={14}/> SVG</a><Button variant="ghost" size="studio" type="button" className="signature-text" aria-pressed={loading} onClick={()=>setLoading(v=>!v)}>{loading?'Hide motion':'Preview motion'}</Button></div>
  {loading&&<div className="signature-motion"><SignatureLoader id={key} reduced={reduced} label="Loading animation preview"/></div>}
  {message&&<p className="signature-message" role="status">{message}</p>}
  <details className="signature-library"><summary>Explore the full icon family</summary><div>{(Object.keys(SIGNATURES) as Key[]).map(i=><a key={i} href={path(i,'svg')} download title={'Download '+SIGNATURES[i].label+' SVG'}><img src={path(i,'svg')} alt=""/><span>{SIGNATURES[i].label}</span></a>)}</div><small>SVG source is downloadable. App identity uses compatible, verified PNG copies. Loading effects are proposals until each runtime integrates them.</small></details>
 </section>
}
