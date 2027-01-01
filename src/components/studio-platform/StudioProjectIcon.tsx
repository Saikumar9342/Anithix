'use client';
import {NativeImage} from "@/components/ui/native-image";
import {useState,type CSSProperties} from 'react';
import {FolderCode} from 'lucide-react';
import type {Brand} from '@/lib/brand-manifest';
import type {UiProductId} from '@/lib/ui-contract/ui-consumer.mjs';
import './studio-project-icons.css';

// Existing application artwork; Studio uploads take precedence without modifying runtime files.
const runtimeIcons:Record<UiProductId,{src?:string;fallback?:string;kind:'app'|'renderer'|'unavailable';label:string}>={
 atom:{src:'/runtime-icons/atom-approved-128.png',fallback:'/runtime-icons/atom-native-mark.svg',kind:'app',label:'Atom native mobile launcher'},
 orbis:{src:'/runtime-icons/orbis-vortex.png',kind:'app',label:'Orbis Vortex app identity'},
 graviton:{src:'/runtime-icons/graviton.webp',fallback:'/runtime-icons/graviton.png',kind:'app',label:'Graviton configured app icon'},
 lumen:{src:'/runtime-icons/lumen.webp',fallback:'/runtime-icons/lumen.png',kind:'app',label:'Portfolio website configured icon'},
 univault:{src:'/runtime-icons/univault.webp',fallback:'/runtime-icons/univault.png',kind:'app',label:'UniVault Android launcher'},
 pulse:{kind:'renderer',label:'GameSense AI renderer wordmark'},
 forge:{kind:'unavailable',label:'Forge backend only: no standalone app icon'},
};
export function StudioProjectIcon({id,brand}:{id:UiProductId;brand:Brand}){
 const entry=runtimeIcons[id];const [failed,setFailed]=useState<ReadonlySet<string>>(()=>new Set());
 const upload=brand.icon&&!failed.has(brand.icon)?brand.icon:undefined;
 const runtime=entry.src&&!failed.has(entry.src)?entry.src:entry.fallback&&!failed.has(entry.fallback)?entry.fallback:undefined;
 const src=upload||runtime;
 const kind=upload?'published':runtime?'app':entry.kind==='renderer'?'renderer':'unavailable';
 return <span className="product-mark studio-project-mark" data-icon-source={kind} data-product-id={id} title={upload?'Published Studio identity icon':entry.label} aria-hidden="true" style={{'--mark':brand.theme.primary} as CSSProperties}>
  {src?<NativeImage src={src} alt="" onError={()=>setFailed(old=>new Set([...old,src]))}/>:id==='pulse'?<span className="studio-pulse-mark">GS</span>:<FolderCode size={21}/>}
 </span>
}
