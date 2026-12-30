'use client';
import {useEffect,useRef,useState,type ChangeEvent,type DragEvent} from 'react';
import {ArrowDown,ArrowUp,ArrowUpRight,Download,Upload,GripVertical,Layers,LayoutDashboard,Link2Off,Monitor,RotateCcw,Smartphone,Sparkles,SlidersHorizontal,Tablet} from 'lucide-react';
import {Button} from '@/components/ui/button';
import {StudioSelect} from '@/components/ui/studio-select';
import {useBrand} from '@/components/brand/BrandProvider';
import {RealAppPreview,isRealEmbedEnabled} from '@/components/brand/RealAppPreview';
import {DEFAULT_DASHBOARD_LAYOUT,EDITORIAL_DASHBOARD_LAYOUT,layoutForStyle,reorderLayout,type DashboardLayout} from '@/lib/preview-contract/real-layout.mjs';
import {editStyle,editorialStyle,parseRealLayoutFile,publishedOrbisStyles,realLayoutFile,refinedStyle} from '@/lib/preview-contract/real-appearance.mjs';
import {UI_ENUMS,type UiField,type UiProduct,type UiProductId} from '@/lib/ui-contract/ui-consumer.mjs';
import {VisualBuilder} from './VisualBuilder';
import './real-layout-workspace.css';

const EMPTY_UI:UiProduct={};
const LABELS:Record<string,{title:string;detail:string}>={launch:{title:'Create content',detail:'Actual creator actions and onboarding'},metrics:{title:'Workspace metrics',detail:'Pending, published and account totals'},content:{title:'Content and activity',detail:'Actual library and activity region'},pipeline:{title:'Content pipeline',detail:'Real post status breakdown'},accounts:{title:'Connected accounts',detail:'Actual linked accounts'},publication:{title:'Latest publication',detail:'Real publication history'},formats:{title:'Content formats',detail:'Shown when real records are available'}};
const STYLE_GROUPS:Record<string,readonly UiField[]>={Workspace:['navigation','density','layout','motion'],Surfaces:['radius','cardStyle','modalStyle'],Controls:['buttonStyle','inputStyle','tabStyle','chipStyle'],Feedback:['tableStyle','loadingStyle']};
const STYLE_LABELS:Record<UiField,string>={navigation:'Navigation',density:'Page spacing',layout:'Content layout',motion:'Motion',radius:'Corner radius',cardStyle:'Card surfaces',modalStyle:'Modal appearance',buttonStyle:'Buttons',inputStyle:'Inputs',tabStyle:'Tabs',chipStyle:'Status chips',tableStyle:'Tables',loadingStyle:'Loading states'};
const titleCase=(v:string)=>v.split('-').map(s=>s.charAt(0).toUpperCase()+s.slice(1)).join(' ');
type Group='order'|'sidebar';
const devices=[{id:'desktop' as const,Icon:Monitor},{id:'tablet' as const,Icon:Tablet},{id:'mobile' as const,Icon:Smartphone}];

function OrbisLayoutEditor({layout,setLayout,styleDraft,setStyleDraft}:{layout:DashboardLayout;setLayout:(v:DashboardLayout)=>void;styleDraft:UiProduct|null;setStyleDraft:(v:UiProduct|null)=>void}){
 const [device,setDevice]=useState<'desktop'|'tablet'|'mobile'>('desktop'),[connected,setConnected]=useState(false),[confirmed,setConfirmed]=useState(false),[epoch,setEpoch]=useState(0),[hover,setHover]=useState('');
 const [panel,setPanel]=useState<'layers'|'appearance'>('layers'),[styleGroup,setStyleGroup]=useState('Workspace'),[published,setPublished]=useState<UiProduct|null>(null);
 const drag=useRef<{group:Group;id:string}|null>(null),fileRef=useRef<HTMLInputElement>(null),[notice,setNotice]=useState('');
 const styles=styleDraft??published??EMPTY_UI,verified=confirmed&&connected;
 const initial=useRef({layout,styleDraft}),touched=useRef(false);
 useEffect(()=>{
  const controller=new AbortController();
  fetch('/api/ui/v1',{credentials:'omit',cache:'no-store',signal:controller.signal}).then(async response=>{
   if(!response.ok||!response.headers.get('content-type')?.includes('application/json'))return;
   const body=await response.text();if(body.length>16384)return;
   if(!controller.signal.aborted){const next=publishedOrbisStyles(JSON.parse(body));setPublished(next);if(!touched.current&&initial.current.styleDraft===null&&JSON.stringify(initial.current.layout)===JSON.stringify(DEFAULT_DASHBOARD_LAYOUT)&&next.layout==='media-first'){setConfirmed(false);setLayout(EDITORIAL_DASHBOARD_LAYOUT);}}
  }).catch(()=>{});
  return()=>controller.abort();
 },[setLayout]);
 function commit(next:DashboardLayout){touched.current=true;setConfirmed(false);setLayout(next)}
 function changeStyles(next:UiProduct|null,message=''){
  touched.current=true;
  if(JSON.stringify(next)!==JSON.stringify(styleDraft)){setConnected(false);setStyleDraft(next)}
  if(message)setNotice(message);
 }
 function tryEditorial(){if(JSON.stringify(layout)!==JSON.stringify(EDITORIAL_DASHBOARD_LAYOUT))commit(EDITORIAL_DASHBOARD_LAYOUT);changeStyles(editorialStyle(styles),'Creator Editorial draft selected. Real content and account data remain unchanged.');setPanel('appearance')}
 function tryRefined(){if(JSON.stringify(layout)!==JSON.stringify(DEFAULT_DASHBOARD_LAYOUT))commit(DEFAULT_DASHBOARD_LAYOUT);changeStyles(refinedStyle(styles),'Refined style draft selected. Only this real preview changes.');setPanel('appearance')}
 function move(group:Group,id:string,before?:string){const next=reorderLayout(layout,group,id,before);if(JSON.stringify(next)!==JSON.stringify(layout))commit(next)}
 function step(group:Group,id:string,delta:number){const order=layout[group] as readonly string[],i=order.indexOf(id),next=i+delta;if(next<0||next>=order.length)return;move(group,id,delta<0?order[next]:order[next+1])}
 function start(e:DragEvent,group:Group,id:string){drag.current={group,id};e.dataTransfer.setData('text/plain','anithix-real-layout');e.dataTransfer.effectAllowed='move'}
 function stop(){drag.current=null;setHover('')}
 function over(e:DragEvent,group:Group,id:string){if(drag.current?.group!==group)return;e.preventDefault();e.dataTransfer.dropEffect='move';setHover(group+':'+id)}
 function drop(e:DragEvent,group:Group,id?:string){if(drag.current?.group!==group)return;e.preventDefault();e.stopPropagation();const source=drag.current.id;stop();move(group,source,id)}
 async function importLayout(e:ChangeEvent<HTMLInputElement>){
  const f=e.target.files?.[0];e.target.value='';if(!f)return;
  try{if(f.size>8192)throw Error('File too large.');const next=parseRealLayoutFile(JSON.parse(await f.text()));if(JSON.stringify(next.layout)!==JSON.stringify(layout))commit(next.layout);changeStyles(next.styles,'Imported validated layout and appearance draft.')}
  catch(err){setNotice(err instanceof Error?err.message:'Invalid layout file.')}
 }
 function download(){const data=realLayoutFile(layout,styleDraft);const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)+'\n'],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='orbis-dashboard-layout.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
 return <section className="rl-workspace" aria-label="Real Orbis layout editor">
  <div className="rl-editor-head"><div><span className="rl-kicker">REAL APPLICATION / DASHBOARD</span><h2>Customize the actual Orbis UI.</h2><p>Arrange real components and adjust their appearance without changing account data, logic or publishing permissions.</p></div>
   <div className="rl-top-actions"><Button variant="outline" size="studio" className="rl-button" type="button" onClick={()=>{const next=layoutForStyle(styles.layout);if(JSON.stringify(layout)!==JSON.stringify(next))commit(next)}}><RotateCcw size={15}/> Reset layout</Button><Button variant="outline" size="studio" className="rl-button" type="button" onClick={()=>fileRef.current?.click()}><Upload size={15}/> Import</Button><input type="file" hidden accept=".json,application/json" ref={fileRef} onChange={importLayout}/><Button size="studio" className="rl-button rl-primary" type="button" onClick={download}><Download size={15}/> Export layout JSON</Button></div>
  </div>
  <div className="rl-grid">
   <aside className="rl-layers" aria-label="Real product editor controls"><div className="rl-panel-heading"><Layers size={17}/><b>Customize</b><span>{styleDraft?'Draft style':'Published style'}</span></div>
    <div className="rl-panel-switch" role="group" aria-label="Customize existing product"><Button type="button" variant="ghost" size="studio" aria-pressed={panel==='layers'} onClick={()=>setPanel('layers')}><Layers size={15}/> Layers</Button><Button type="button" variant="ghost" size="studio" aria-pressed={panel==='appearance'} onClick={()=>setPanel('appearance')}><SlidersHorizontal size={15}/> Appearance</Button></div>
    <div className="rl-preset"><div><b>Creator Editorial</b><small>Media-led content, lightweight activity, cleaner typography and real creator actions.</small></div><Button type="button" variant="default" size="studio" className="rl-button rl-primary" onClick={tryEditorial}><Sparkles size={15}/> Try Creator Editorial</Button></div>
    <div className="rl-preset"><div><b>Refined workspace</b><small>More breathing room, aligned navigation and softer controls.</small></div><Button type="button" variant="outline" size="studio" className="rl-button" onClick={tryRefined}><Sparkles size={15}/> Try refined style</Button></div>
    {panel==='layers'?<><div className="rl-layer-count"><b>Actual components</b><span>7 slots</span></div><p>Drag a layer or use the arrow controls. The real dashboard updates inside the preview.</p>{(['order','sidebar'] as const).map(group=><section key={group} className="rl-group"><h3>{group==='order'?'Dashboard sections':'Activity panels'}</h3>{layout[group].map((id,i)=><div className="rl-layer" key={id} data-drop={hover===group+':'+id} draggable onDragStart={e=>start(e,group,id)} onDragEnd={stop} onDragOver={e=>over(e,group,id)} onDrop={e=>drop(e,group,id)}><GripVertical size={17}/><div><b>{LABELS[id].title}</b><small>{LABELS[id].detail}</small></div><div className="rl-layer-buttons"><Button type="button" variant="ghost" size="studio" aria-label={'Move '+LABELS[id].title+' up'} disabled={i===0} onClick={()=>step(group,id,-1)}><ArrowUp size={15}/></Button><Button type="button" variant="ghost" size="studio" aria-label={'Move '+LABELS[id].title+' down'} disabled={i===layout[group].length-1} onClick={()=>step(group,id,1)}><ArrowDown size={15}/></Button></div></div>)}<div className="rl-drop-end" data-drop={hover===group+':end'} onDragOver={e=>over(e,group,'end')} onDrop={e=>drop(e,group)}>Drop here to move to end</div></section>)}</>:
    <section className="rl-appearance" aria-label="Real appearance controls"><div className="rl-layer-count"><b>Appearance controls</b><span>13 supported</span></div><p>{published?'Published styles loaded. Overrides are temporary.':'Current styles will be loaded if available; preview overrides use actual app defaults.'}</p><label>Category<StudioSelect label="Appearance category" value={styleGroup} onValueChange={setStyleGroup} options={Object.keys(STYLE_GROUPS).map(value=>({value,label:value}))}/></label>{(STYLE_GROUPS[styleGroup]??STYLE_GROUPS.Workspace).map(field=><label key={field}>{STYLE_LABELS[field]}<StudioSelect label={STYLE_LABELS[field]} value={styles[field]??''} onValueChange={value=>changeStyles(editStyle(styles,field,value))} options={[{value:'',label:'App default'},...UI_ENUMS[field].map(value=>({value,label:titleCase(value)}))]}/></label>)}<Button variant="outline" size="studio" className="rl-button" type="button" disabled={styleDraft===null} onClick={()=>changeStyles(null,'Returned to the published product styles.')}><RotateCcw size={15}/> Restore published styles</Button></section>}
    <div className="rl-note"><b>Preview only</b><p>All actual sections remain intact. The layout and appearance changes are draft-only.</p></div>
   </aside>
   <div className="rl-preview"><div className="rl-preview-toolbar"><span><i/> {verified?'Actual dashboard confirmed':connected?'Waiting for layout confirmation':'Waiting for app style confirmation'}</span><div className="rl-devices">{devices.map(({id,Icon})=><Button key={id} variant="ghost" size="studio" type="button" aria-label={id+' device'} aria-pressed={id===device} onClick={()=>setDevice(id)}><Icon size={18}/></Button>)}</div><Button variant="outline" size="studio" className="rl-button" type="button" onClick={()=>{setConfirmed(false);setConnected(false);setEpoch(v=>v+1)}}>Reconnect</Button></div>
    <RealAppPreview key={epoch} id="orbis" mode={styleDraft===null?'published':'draft'} settings={styleDraft??EMPTY_UI} device={device} onApplied={setConnected} layout={layout} onLayoutApplied={setConfirmed}/>
    <div className="rl-preview-foot" role="status">{notice&&<p>{notice}</p>}{verified?'The authorized dashboard rendered the actual layout and confirmed its current style settings.':'No product data leaves the iframe. If needed, sign in to Orbis and reconnect; changes are unconfirmed until the app replies.'}</div>
   </div>
  </div>
 </section>
}
export function RealLayoutWorkspace({product,onOpenCanvas}:{product:UiProductId;onOpenCanvas:()=>void}){
 const {manifest}=useBrand(),name=manifest.products[product].name,[mode,setMode]=useState<'real'|'compose'>('real'),[opened,setOpened]=useState(false),[,setApplied]=useState(false),[orbisLayout,setOrbisLayout]=useState<DashboardLayout>(DEFAULT_DASHBOARD_LAYOUT),[orbisStyles,setOrbisStyles]=useState<UiProduct|null>(null);
 return <div className="rl-root"><div className="rl-modebar"><div className="rl-mode-title"><LayoutDashboard size={19}/><strong>Builder</strong><span>{name}</span></div><div className="rl-modes" role="group" aria-label="Builder mode"><Button type="button" variant="ghost" size="studio" aria-pressed={mode==='real'} onClick={()=>setMode('real')}>Existing product</Button><Button type="button" variant="ghost" size="studio" aria-pressed={mode==='compose'} onClick={()=>{setOpened(true);setMode('compose')}}>Compose new screen</Button></div><Button type="button" variant="outline" size="studio" className="rl-button" onClick={onOpenCanvas}>UI styles <ArrowUpRight size={15}/></Button></div>
 {mode==='real'&&(product==='orbis'&&isRealEmbedEnabled('orbis')?<OrbisLayoutEditor layout={orbisLayout} setLayout={setOrbisLayout} styleDraft={orbisStyles} setStyleDraft={setOrbisStyles}/>:<section className="rl-unconnected" aria-label="Real layout adapter unavailable"><div className="rl-unconnected-title"><Link2Off size={25}/><h2>{name}: real layout adapter not connected</h2><p>Studio will not substitute a generic screen for this product. Use its verified Canvas where available, or connect a runtime adapter before arranging actual components.</p><Button type="button" size="studio" className="rl-button rl-primary" onClick={onOpenCanvas}>Open product Canvas <ArrowUpRight size={15}/></Button></div>{isRealEmbedEnabled(product)&&<RealAppPreview key={product} id={product} mode="published" settings={EMPTY_UI} device={product==='atom'||product==='univault'?'mobile':'desktop'} onApplied={setApplied}/>}</section>)}
 {opened&&<div hidden={mode!=='compose'}><VisualBuilder product={product}/></div>}
 </div>
}
