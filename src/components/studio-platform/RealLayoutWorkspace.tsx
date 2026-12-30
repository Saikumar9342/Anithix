'use client';
import {useRef,useState,type ChangeEvent,type DragEvent} from 'react';
import {ArrowDown,ArrowUp,ArrowUpRight,Download,Upload,GripVertical,Layers,Link2Off,Monitor,RotateCcw,Smartphone,Tablet} from 'lucide-react';
import {Button} from '@/components/ui/button';
import {useBrand} from '@/components/brand/BrandProvider';
import {RealAppPreview,isRealEmbedEnabled} from '@/components/brand/RealAppPreview';
import {layoutForStyle,reorderLayout,type DashboardLayout} from '@/lib/preview-contract/real-layout.mjs';
import {parseRealLayoutFile,realLayoutFile} from '@/lib/preview-contract/real-appearance.mjs';
import type {UiProduct,UiProductId} from '@/lib/ui-contract/ui-consumer.mjs';
import type {CanvasMode} from '@/components/brand/UiConsole';
import {VisualBuilder} from './VisualBuilder';
import './real-layout-workspace.css';

const LABELS:Record<string,{title:string;detail:string}>={launch:{title:'Create content',detail:'Actual creator actions and onboarding'},metrics:{title:'Workspace metrics',detail:'Pending, published and account totals'},content:{title:'Content and activity',detail:'Actual library and activity region'},pipeline:{title:'Content pipeline',detail:'Real post status breakdown'},accounts:{title:'Connected accounts',detail:'Actual linked accounts'},publication:{title:'Latest publication',detail:'Real publication history'},formats:{title:'Content formats',detail:'Shown when real records are available'}};
type Group='order'|'sidebar';
const devices=[{id:'desktop' as const,Icon:Monitor},{id:'tablet' as const,Icon:Tablet},{id:'mobile' as const,Icon:Smartphone}];

function OrbisLayoutEditor({layout,setLayout,resetLayout,styleDraft,active,onApplyAppearance,onOpenDesign}:{layout:DashboardLayout;setLayout:(v:DashboardLayout)=>void;resetLayout:()=>void;styleDraft:UiProduct;active:boolean;onApplyAppearance:(v:UiProduct)=>boolean;onOpenDesign:()=>void}){
 const [device,setDevice]=useState<'desktop'|'tablet'|'mobile'>('desktop'),[connected,setConnected]=useState(false),[confirmed,setConfirmed]=useState(false),[epoch,setEpoch]=useState(0),[hover,setHover]=useState('');
 const drag=useRef<{group:Group;id:string}|null>(null),fileRef=useRef<HTMLInputElement>(null),[notice,setNotice]=useState(''),[pendingStyles,setPendingStyles]=useState<UiProduct|null>(null);
 const verified=active&&confirmed&&connected;
 // RealAppPreview resets both acknowledgements on unmount; verified also requires active mode.
 function commit(next:DashboardLayout){setConfirmed(false);setLayout(next)}
 function move(group:Group,id:string,before?:string){const next=reorderLayout(layout,group,id,before);if(JSON.stringify(next)!==JSON.stringify(layout))commit(next)}
 function step(group:Group,id:string,delta:number){const order=layout[group] as readonly string[],i=order.indexOf(id),next=i+delta;if(next<0||next>=order.length)return;move(group,id,delta<0?order[next]:order[next+1])}
 function start(e:DragEvent,group:Group,id:string){drag.current={group,id};e.dataTransfer.setData('text/plain','anithix-real-layout');e.dataTransfer.effectAllowed='move'}
 function stop(){drag.current=null;setHover('')}
 function over(e:DragEvent,group:Group,id:string){if(drag.current?.group!==group)return;e.preventDefault();e.dataTransfer.dropEffect='move';setHover(group+':'+id)}
 function drop(e:DragEvent,group:Group,id?:string){if(drag.current?.group!==group)return;e.preventDefault();e.stopPropagation();const source=drag.current.id;stop();move(group,source,id)}
 async function importLayout(e:ChangeEvent<HTMLInputElement>){
  const f=e.target.files?.[0];e.target.value='';if(!f)return;setPendingStyles(null);
  try{if(f.size>8192)throw Error('File too large.');const next=parseRealLayoutFile(JSON.parse(await f.text()));if(JSON.stringify(next.layout)!==JSON.stringify(layout))commit(next.layout);setPendingStyles(next.styles&&Object.keys(next.styles).length?next.styles:null);setNotice(next.styles&&Object.keys(next.styles).length?'Layout imported. Choose whether to merge the appearance settings into your Design draft.':'Layout imported for this private preview. Appearance unchanged.')}
  catch(err){setNotice(err instanceof Error?err.message:'Invalid layout file.')}
 }
 function applyAppearance(){if(!pendingStyles)return;if(onApplyAppearance(pendingStyles)){setPendingStyles(null);setNotice('Appearance merged into the shared Design draft. No publication occurred.');setConnected(false);setConfirmed(false)}else setNotice('These settings are not supported by the current actual app or the editor is not ready. Appearance unchanged.')}
 function download(){const data=realLayoutFile(layout,styleDraft);const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)+'\n'],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='orbis-dashboard-layout.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
 return <section className="rl-workspace" aria-label="Real Orbis layout editor">
  <div className="rl-editor-head"><div><span className="rl-kicker">ACTUAL DASHBOARD</span><h2>Arrange your dashboard.</h2><p>Reorder real components in a private preview. Appearance comes from your Design draft.</p></div>
   <div className="rl-top-actions"><Button variant="outline" size="studio" className="rl-button" type="button" onClick={()=>{setConfirmed(false);resetLayout()}}><RotateCcw size={15}/> Reset order</Button><Button variant="outline" size="studio" className="rl-button" type="button" onClick={()=>fileRef.current?.click()}><Upload size={15}/> Import JSON</Button><input type="file" hidden accept=".json,application/json" ref={fileRef} onChange={importLayout}/><Button size="studio" className="rl-button" variant="outline" type="button" onClick={download}><Download size={15}/> Export JSON</Button><Button variant="default" size="studio" className="rl-button rl-primary" type="button" onClick={onOpenDesign}>Review in Design <ArrowUpRight size={15}/></Button></div>
  </div>
  <div className="rl-grid">
   <aside className="rl-layers" aria-label="Real product layer controls"><div className="rl-panel-heading"><Layers size={17}/><b>Layers</b><span>7 slots</span></div>
    <div className="rl-note"><b>Session preview only</b><p>Custom order is not published. The Design layout preset controls the supported live arrangement. Export JSON to keep a custom order.</p></div>
    {pendingStyles&&<div className="rl-note uc-import-review"><b>Imported appearance · {Object.keys(pendingStyles).length} settings</b><p>Merge these supported fields into your current Design draft. Unlisted fields are kept.</p><Button type="button" variant="default" size="studio" onClick={applyAppearance}>Use imported appearance</Button><Button type="button" variant="ghost" size="studio" onClick={()=>{setPendingStyles(null);setNotice('Custom order kept for preview; appearance unchanged.')}}>Keep order only</Button></div>}
    <p>Drag a layer or use the arrow controls. All real sections remain intact.</p>{(['order','sidebar'] as const).map(group=><section key={group} className="rl-group"><h3>{group==='order'?'Dashboard sections':'Activity panels'}</h3>{layout[group].map((id,i)=><div className="rl-layer" key={id} data-drop={hover===group+':'+id} draggable onDragStart={e=>start(e,group,id)} onDragEnd={stop} onDragOver={e=>over(e,group,id)} onDrop={e=>drop(e,group,id)}><GripVertical size={17}/><div><b>{LABELS[id].title}</b><small>{LABELS[id].detail}</small></div><div className="rl-layer-buttons"><Button type="button" variant="ghost" size="studio" aria-label={'Move '+LABELS[id].title+' up'} disabled={i===0} onClick={()=>step(group,id,-1)}><ArrowUp size={15}/></Button><Button type="button" variant="ghost" size="studio" aria-label={'Move '+LABELS[id].title+' down'} disabled={i===layout[group].length-1} onClick={()=>step(group,id,1)}><ArrowDown size={15}/></Button></div></div>)}<div className="rl-drop-end" data-drop={hover===group+':end'} onDragOver={e=>over(e,group,'end')} onDrop={e=>drop(e,group)}>Drop here to move to end</div></section>)}
   </aside>
   <div className="rl-preview"><div className="rl-preview-toolbar"><span><i/> {verified?'Actual dashboard confirmed':connected?'Waiting for layout confirmation':'Waiting for app style confirmation'}</span><div className="rl-devices">{devices.map(({id,Icon})=><Button key={id} variant="ghost" size="studio" type="button" aria-label={id+' device'} aria-pressed={id===device} onClick={()=>setDevice(id)}><Icon size={18}/></Button>)}</div><Button variant="outline" size="studio" className="rl-button" type="button" onClick={()=>{setConfirmed(false);setConnected(false);setEpoch(v=>v+1)}}>Reconnect</Button></div>
    {active&&<RealAppPreview key={epoch} id="orbis" mode="draft" settings={styleDraft} device={device} onApplied={setConnected} layout={layout} onLayoutApplied={setConfirmed}/>}
    <div className="rl-preview-foot" role="status">{notice&&<p>{notice}</p>}{verified?'The authorized dashboard confirmed the preview. Custom order remains private.':'No product data leaves the iframe. If needed, sign in to Orbis and reconnect; changes are unconfirmed until the app replies.'}</div>
   </div>
  </div>
 </section>
}
export function RealLayoutWorkspace({product,mode,active,styleDraft,onApplyAppearance,onOpenDesign}:{product:UiProductId;mode:CanvasMode;active:boolean;styleDraft:UiProduct;onApplyAppearance:(v:UiProduct)=>boolean;onOpenDesign:()=>void}){
 const {manifest}=useBrand(),name=manifest.products[product].name,[opened,setOpened]=useState(mode==='compose'),[customLayout,setCustomLayout]=useState<DashboardLayout|null>(null);
 if(mode==='compose'&&!opened)setOpened(true);
 const layout=customLayout??layoutForStyle(styleDraft.layout);
 return <div className="rl-root" hidden={mode==='design'}>
 <div hidden={mode!=='arrange'}>{product==='orbis'&&isRealEmbedEnabled('orbis')?<OrbisLayoutEditor layout={layout} setLayout={setCustomLayout} resetLayout={()=>setCustomLayout(null)} styleDraft={styleDraft} active={active&&mode==='arrange'} onApplyAppearance={onApplyAppearance} onOpenDesign={onOpenDesign}/>:<section className="rl-unconnected" aria-label="Real layout adapter unavailable"><div className="rl-unconnected-title"><Link2Off size={25}/><h2>{name}: arrangement unavailable</h2><p>The actual layout adapter is not connected. Design shows the verified app connection where available; Studio never substitutes a mock product.</p><Button type="button" size="studio" className="rl-button rl-primary" onClick={onOpenDesign}>Open Design <ArrowUpRight size={15}/></Button></div></section>}</div>
 {(opened||mode==='compose')&&<div hidden={mode!=='compose'}><div className="uc-compose-note"><b>Screen concept · private session</b><span>Compose a new UI from reusable components. It does not update the actual application or the Design draft.</span></div><VisualBuilder product={product}/></div>}
 </div>
}