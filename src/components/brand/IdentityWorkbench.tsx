'use client';
import type {CSSProperties} from 'react';
import {CircleHelp,Image,Paintbrush,Type,ScanLine,ArrowUpRight} from 'lucide-react';
import {Button} from '@/components/ui/button';
import type {Brand,ProductId} from '@/lib/brand-manifest';
import {ProductIcon} from './ProductVisual';

export type IdentitySection='details'|'icon'|'colors'|'type';
const sections=[{id:'details',label:'Details',icon:ScanLine},{id:'icon',label:'App icon',icon:Image},{id:'colors',label:'Colors',icon:Paintbrush},{id:'type',label:'Typography',icon:Type}] as const;
export function IdentitySections({section,onChange}:{section:IdentitySection;onChange:(v:IdentitySection)=>void}){
 return <div className="identity-section-nav" role="group" aria-label="Identity sections">{sections.map(({id,label,icon:Icon})=><Button key={id} variant="ghost" size="studio" type="button" aria-pressed={section===id} onClick={()=>onChange(id)}><Icon size={16}/><span>{label}</span></Button>)}</div>
}
export function IdentityBoard({id,brand,description,local=false,onOpenCanvas}:{id:ProductId;brand:Brand;description:string;local?:boolean;onOpenCanvas?:()=>void}){
 const colors=[{label:'Primary',value:brand.theme.primary},{label:'Accent',value:brand.theme.accent},{label:'Canvas',value:brand.theme.background}];
 return <section className="identity-board" aria-label="Current identity draft">
 <header><div><span className="identity-board-index">01 / BRAND BOARD</span><h2>Identity in focus</h2></div><span className="identity-board-pill"><i/> {local?'Local draft':'Draft preview'}</span></header>
 <div className="identity-board-stage" style={{'--board-bg':brand.theme.background,'--board-ink':brand.theme.foreground,'--board-accent':brand.theme.primary} as CSSProperties}>
   <div className="identity-board-grid" aria-hidden="true"/>
   <div className="identity-board-top"><span>ANITHIX / {id.toUpperCase()}</span><span>APP IDENTITY <ArrowUpRight size={13}/></span></div>
   <div className="identity-board-lockup"><div className="identity-board-icon"><ProductIcon id={id} brand={brand}/></div><div><strong>{brand.name}</strong><p>{description}</p></div></div>
   <div className="identity-board-bottom"><span>Current draft mark</span><span>01 — 03</span></div>
 </div>
 <div className="identity-board-colors">{colors.map(({label,value})=><div key={label}><span className="identity-board-swatch" style={{backgroundColor:value}}/><span><b>{label}</b><code>{value.toUpperCase()}</code></span></div>)}</div>
 <div className="identity-board-type"><span className="identity-board-type-sample" style={{fontFamily:brand.headingFont==='system'?'system-ui':undefined}}>Aa</span><div><strong>{brand.headingFont==='system'?'System sans':'Jersey 15'}</strong><small>Heading style · {brand.theme.motion==='off'?'Reduced motion':'Standard motion'}</small></div><span>TYPE / 01</span></div>
 <div className="identity-board-footer"><p className="identity-board-note"><CircleHelp size={15}/> {local?'This local brand board uses your local draft. It does not change any published identity.':'This board reflects your current draft. Open Canvas to preview the real connected application.'}</p>{onOpenCanvas&&<Button type="button" variant="outline" size="studio" onClick={onOpenCanvas} className="identity-board-open">Open Canvas <ArrowUpRight size={14}/></Button>}</div>
 </section>
}
