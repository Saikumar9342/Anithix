'use client';
import dynamic from 'next/dynamic';
import {Fragment,useCallback,useEffect,useMemo,useRef,useState,type ChangeEvent,type DragEvent,type ReactNode} from 'react';
import {ArrowDown,ArrowUp,ArrowUpRight,Download,Upload,GripVertical,Layers,Link2Off,Monitor,RotateCcw,Smartphone,Tablet,Scan,SlidersHorizontal,Save,Send,CheckCircle2} from 'lucide-react';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import {StudioSelect} from '@/components/ui/studio-select';
import {layerStyleRecipes,layerStylePatch} from '@/lib/preview-contract/layer-style-recipes.mjs';
import {useBrand} from '@/components/brand/BrandProvider';
import {UI_POSITION_READY,UI_ARRANGE_READY,UI_EXTENDED_POSITIONS_READY} from '@/lib/ui-cloud-contract';
import {PREVIEW} from '@/lib/brand-manifest';
import {RealAppPreview,isRealEmbedEnabled} from '@/components/brand/RealAppPreview';
import {layoutForStyle,layoutForConfig,layoutPatch,reorderLayout,type DashboardLayout} from '@/lib/preview-contract/real-layout.mjs';
import {parseRealLayoutFile,realLayoutFile} from '@/lib/preview-contract/real-appearance.mjs';
import {LAYER_PAGES,type PageLayerState,type LayerInfo} from '@/lib/preview-contract/page-layers.mjs';
import {hasExtendedPositionUiOptions,type UiField,type UiProduct,type UiProductId} from '@/lib/ui-contract/ui-consumer.mjs';
import {extendedPositionForLayer} from '@/lib/preview-contract/extended-positions.mjs';
import type {CanvasMode} from '@/components/brand/UiConsole';
import './visual-builder.css';
import './real-layout-workspace.css';
import {PanelToggle,usePanelCollapsed} from './PanelToggle';

const VisualBuilder=dynamic(()=>import('./VisualBuilder').then(m=>m.VisualBuilder),{loading:()=> <div className="real-connection-empty" role="status">Loading composition tools…</div>});
type Group='order'|'sidebar';
type StyleCapabilities=Partial<Record<UiField,readonly string[]>>;
type PublishControls={onPreviewReady:(ready:boolean)=>void;orderNeedsReview:boolean;busy:boolean;canWrite:boolean;saved:boolean;onSave:()=>void;onReview:()=>void;review:ReactNode;message:string;previewOnlyEdits:boolean};

const devices=[{id:'desktop' as const,Icon:Monitor},{id:'tablet' as const,Icon:Tablet},{id:'mobile' as const,Icon:Smartphone}];
function OrbisLayoutEditor({layout,setLayout,resetLayout,styleDraft,styleCapabilities,active,onApplyAppearance,onApplyExtendedPosition,onExtendedPositionsReady,collapseOffset,setCollapseOffset,onPreviewReady,orderNeedsReview,busy,canWrite,saved,onSave,onReview,review,message,previewOnlyEdits}:{layout:DashboardLayout;setLayout:(v:DashboardLayout)=>void;resetLayout:()=>void;styleDraft:UiProduct;styleCapabilities?:StyleCapabilities;active:boolean;onApplyAppearance:(v:UiProduct)=>boolean;onApplyExtendedPosition:(v:UiProduct)=>boolean;onExtendedPositionsReady:(available:boolean)=>void;onOpenDesign:()=>void;collapseOffset:number;setCollapseOffset:(value:number)=>void}&PublishControls){
 const [previewTools,setPreviewTools]=useState<HTMLDivElement|null>(null),[extendedSupported,setExtendedSupported]=useState(false);
 const reportExtended=useCallback((available:boolean)=>{setExtendedSupported(available);onExtendedPositionsReady(available)},[onExtendedPositionsReady]);
 const [hideLayers,setHideLayers]=usePanelCollapsed('arrange-layers'); const [device,setDevice]=useState<'desktop'|'tablet'|'mobile'>('desktop'),[connected,setConnected]=useState(false),[confirmed,setConfirmed]=useState(false),[epoch,setEpoch]=useState(0),[hover,setHover]=useState('');
 const [drag,setDrag]=useState<{group:Group;id:string}|null>(null),fileRef=useRef<HTMLInputElement>(null),[notice,setNotice]=useState(''),[pendingStyles,setPendingStyles]=useState<UiProduct|null>(null);
 const [controlSearch,setControlSearch]=useState('');
 const [page,setPage]=useState<PageLayerState|null>(null),[selected,setSelected]=useState<string|null>(null),[selectionConfirmed,setSelectionConfirmed]=useState(false),[trigger,setTrigger]=useState(0);
 const previousPage=useRef<PageLayerState|null>(null);
 const receivePage=(value:PageLayerState|null)=>{
  const same=!!value&&previousPage.current?.page===value.page;
  previousPage.current=value;setPage(value);if(!same)setControlSearch('');
  setSelected(old=>same&&old&&value?.layers.includes(old)?old:null);setSelectionConfirmed(false)
 };
 const visible=page&&active?LAYER_PAGES[page.page]:null;
 const liveLayers=visible?.layers.filter(l=>page?.layers.includes(l.id))??[];
 const dashboard=page?.page==='dashboard'&&!!visible;
 const verified=active&&connected&&!!page&&(!dashboard||confirmed);
 const positionMeta=page&&selected&&page.layers.includes(selected)?extendedPositionForLayer(page.page,selected):null;
 const extendedActivation=PREVIEW||UI_EXTENDED_POSITIONS_READY,extendedReady=extendedActivation&&extendedSupported;
 const positionEditable=!!positionMeta&&extendedReady&&verified&&selectionConfirmed&&!busy&&device==='desktop';
 const positionValue=positionMeta?Number(styleDraft[positionMeta.field]??'0'):0;
 function changeExtendedPosition(value:number){if(!positionEditable||!positionMeta||!Number.isInteger(value)||value<0||value>positionMeta.max||value%2!==0||value===positionValue)return;const patch={[positionMeta.field]:String(value)} as UiProduct;if(onApplyExtendedPosition(patch))setNotice('Position applied to the shared draft. Wait for the actual app to confirm, then save and review.');else setNotice('The selected desktop position is not available. Draft unchanged.');}
 const publishablePreview=verified&&!previewOnlyEdits&&!pendingStyles&&(!orderNeedsReview||dashboard&&confirmed);
 useEffect(()=>{onPreviewReady(publishablePreview);return()=>onPreviewReady(false)},[publishablePreview,onPreviewReady]);
 const layerPick=useMemo(()=>page?{page:page.page,revision:page.revision,id:selected,offset:collapseOffset,trigger}:undefined,[page,selected,collapseOffset,trigger]);
 function pick(id:string|null){setSelected(id);setSelectionConfirmed(false);setTrigger(v=>v+1)}
 function commit(next:DashboardLayout){if(busy)return;setConfirmed(false);setLayout(next)}
 function move(group:Group,id:string,before?:string){const next=reorderLayout(layout,group,id,before);if(JSON.stringify(next)!==JSON.stringify(layout))commit(next)}
 function step(group:Group,id:string,delta:number){const order=layout[group] as readonly string[],visibleOrder=order.filter(k=>page?.layers.includes(k)),i=visibleOrder.indexOf(id),next=i+delta;if(next<0||next>=visibleOrder.length)return;move(group,id,delta<0?visibleOrder[next]:order[order.indexOf(visibleOrder[next])+1])}
 function start(e:DragEvent,group:Group,id:string){setDrag({group,id});e.dataTransfer.setData('text/plain','anithix-real-layout');e.dataTransfer.effectAllowed='move'}
 function stop(){setDrag(null);setHover('')}
 function over(e:DragEvent,group:Group,id:string){if(drag?.group!==group)return;e.preventDefault();e.dataTransfer.dropEffect='move';setHover(group+':'+id)}
 function drop(e:DragEvent,group:Group,id?:string){if(drag?.group!==group)return;e.preventDefault();e.stopPropagation();const source=drag.id;stop();move(group,source,id)}
 async function importLayout(e:ChangeEvent<HTMLInputElement>){
  const f=e.target.files?.[0];e.target.value='';if(!f||busy)return;setPendingStyles(null);
  try{if(f.size>8192)throw Error('File too large.');const next=parseRealLayoutFile(JSON.parse(await f.text()));if(JSON.stringify(next.layout)!==JSON.stringify(layout))commit(next.layout);if(next.collapseOffset!==undefined)setCollapseOffset(next.collapseOffset);const styles=next.styles?{...next.styles}:null;if(styles){delete styles.dashboardSectionOrder;delete styles.dashboardActivityOrder;if(next.collapseOffset!==undefined)delete styles.sidebarToggleOffset}setPendingStyles(styles&&Object.keys(styles).length?styles:null);setNotice(next.styles&&Object.keys(next.styles).length?'Draft imported. Choose whether to merge appearance into the shared draft.':'Layout imported. Review the actual preview before saving.')}
  catch(err){setNotice(err instanceof Error?err.message:'Invalid layout file.')}
 }
 function applyAppearance(){if(!pendingStyles)return;if(hasExtendedPositionUiOptions(pendingStyles)){setNotice('This file includes layer-specific positions. Select and highlight each mapped group in Arrange to set those positions explicitly; imported appearance unchanged.');return}if(onApplyAppearance(pendingStyles)){setPendingStyles(null);setNotice('Appearance merged into the shared Design draft. No publication occurred.')}else setNotice('These settings are not supported by the current actual app or the editor is not ready. Appearance unchanged.')}
 function download(){const data=realLayoutFile(layout,styleDraft,collapseOffset);const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)+'\n'],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='orbis-layout-draft.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
 const labelFor=(id:string)=>liveLayers.find(l=>l.id===id);
 const selectedRecipes=page&&selected&&page.layers.includes(selected)?layerStyleRecipes(page.page,selected).filter(recipe=>!!styleCapabilities?.[recipe.field]?.length):[];
 const changeLayerStyle=(field:UiField,value:string)=>{if(!page||!selected||busy||!verified||!selectionConfirmed)return;const patch=layerStylePatch(page.page,selected,field,value,styleCapabilities);if(!patch)return;if(onApplyAppearance(patch))setNotice('Shared style updated. Wait for the real preview to confirm, then save and review.');else setNotice('This style is not available for the current real app. Draft unchanged.');};
 const grouped=dashboard?[...(layout.order as readonly string[]),...(layout.sidebar as readonly string[])]:[];
 const shared=liveLayers.filter(l=>l.id.startsWith('shell-'));
 const pageParts=liveLayers.filter(l=>!l.id.startsWith('shell-')&&!l.id.startsWith('control-')&&!grouped.includes(l.id));
 const controlParts=liveLayers.filter(l=>l.id.startsWith('control-'));
 const filteredControls=controlParts.filter(l=>(l.title+' '+l.detail+' '+l.id).toLowerCase().includes(controlSearch.trim().toLowerCase()));
 function layerRow(l:LayerInfo,group?:Group,i=0,total=0){return <Fragment key={l.id}><div className="rl-layer" data-selected={selected===l.id} data-drop={!!group&&hover===group+':'+l.id} draggable={!!group&&!busy} onDragStart={group?e=>start(e,group,l.id):undefined} onDragEnd={stop} onDragOver={group?e=>over(e,group,l.id):undefined} onDrop={group?e=>drop(e,group,l.id):undefined}>
   {group?<GripVertical size={16}/>:<Scan size={15}/>}<Button type="button" variant="ghost" size="studio" className="rl-layer-pick" aria-pressed={selected===l.id} aria-label={'Select '+l.title} onClick={()=>pick(l.id)}><span><b>{l.title}</b><small>{l.detail}</small></span></Button>
   {group&&<div className="rl-layer-buttons"><Button type="button" variant="ghost" size="studio" aria-label={'Move '+l.title+' up'} disabled={busy||i===0} onClick={()=>step(group,l.id,-1)}><ArrowUp size={15}/></Button><Button type="button" variant="ghost" size="studio" aria-label={'Move '+l.title+' down'} disabled={busy||i===total-1} onClick={()=>step(group,l.id,1)}><ArrowDown size={15}/></Button></div>}
  </div>
  {selected===l.id&&selectedRecipes.length>0&&<section className="rl-linked-style" aria-label="Linked appearance controls">
      <div className="rl-linked-title"><SlidersHorizontal size={15}/><div><b>Linked appearance</b><small>{labelFor(selected)?.title??'Selected layer'}</small></div><span>{selectionConfirmed?'Highlighted':'Locating'}</span></div>
      <p>Change shared recipes directly here. These apply across the real app, not only this individual layer.</p>
      {selectedRecipes.map(recipe=><label className="rl-linked-field" key={recipe.field}>{recipe.label}<StudioSelect label={recipe.label} value={styleDraft[recipe.field]??''} disabled={busy||!verified||!selectionConfirmed} onValueChange={v=>changeLayerStyle(recipe.field,v)} options={[{value:'',label:'App default',disabled:true},...(styleCapabilities?.[recipe.field]??[]).map(value=>({value,label:value[0].toUpperCase()+value.slice(1).replaceAll('-',' ')}))]}/><small>{recipe.scope}</small></label>)}
    </section>}
 </Fragment>}
 return <section className="rl-workspace" aria-label="Real Orbis layout editor">
  <div className="rl-editor-head"><div><span className="rl-kicker">ACTUAL APPLICATION / {visible?.title.toUpperCase()??'CONNECTING'}</span><h2>{visible?'Arrange '+visible.title+'.':'Arrange the actual application.'}</h2><p className="rl-editor-description">Choose a layer to highlight it; reorder dashboard sections.</p></div>
   <div className="rl-top-actions"><PanelToggle label="Layers" controls="studio-arrange-layers" collapsed={hideLayers} onToggle={()=>setHideLayers(!hideLayers)}/><Button variant="outline" size="studio" className="rl-button" type="button" disabled={busy||!dashboard} onClick={()=>{if(JSON.stringify(layout)!==JSON.stringify(layoutForStyle(styleDraft.layout))){setConfirmed(false);resetLayout()}}}><RotateCcw size={15}/> Reset order</Button><Button variant="outline" size="studio" className="rl-button" type="button" disabled={busy} onClick={()=>fileRef.current?.click()}><Upload size={15}/> Import JSON</Button><input type="file" hidden accept=".json,application/json" ref={fileRef} onChange={importLayout}/><Button size="studio" className="rl-button" variant="outline" type="button" onClick={download}><Download size={15}/> Export draft JSON</Button><Button variant="outline" size="studio" className="rl-button" type="button" onClick={onSave} disabled={!canWrite}><Save size={15}/> Save draft</Button><Button variant="default" size="studio" className="rl-button rl-primary" type="button" disabled={!canWrite||!saved} onClick={onReview}><Send size={15}/> Review &amp; publish</Button></div>
  </div>
  <div className="rl-publication-state" role="status"><span>{saved?<><CheckCircle2 size={15}/> Private draft saved</>:<>Shared design draft</>}</span><p>{busy?'Saving or publishing…':previewOnlyEdits?'This custom change is preview-only until its server rule is enabled.':pendingStyles?'Resolve imported appearance settings before saving.':orderNeedsReview&&!dashboard?'Return to Dashboard to confirm the new order.':!verified?'Waiting for the real application to confirm.':message}</p></div>
  {review}
  <div className="rl-grid" data-layers-collapsed={hideLayers}>
   <aside id="studio-arrange-layers" className="rl-layers" aria-label="Real product layer controls"><div className="rl-panel-heading"><Layers size={17}/><b>Layers</b><span>{visible?liveLayers.length+' mapped':'Connecting'}</span></div>
    <div className="rl-page-chip"><span>Current screen</span><strong>{visible?.title??'Waiting for Orbis'}</strong>{selected&&<Button variant="ghost" size="studio" type="button" onClick={()=>pick(null)}>Clear selection</Button>}</div>
    <details className="rl-note rl-howto"><summary>Layout help</summary><p>Click a layer to highlight it. Supported changes update the shared draft; Save and Review &amp; publish are right here. {PREVIEW||UI_ARRANGE_READY?"Dashboard order is publishable.":"Custom dashboard order is preview-only until activation."}</p></details>
    {pendingStyles&&<div className="rl-note uc-import-review"><b>Imported appearance · {Object.keys(pendingStyles).length} settings</b><p>Merge supported fields into the Design draft.</p><Button type="button" variant="default" size="studio" onClick={applyAppearance}>Use imported appearance</Button><Button type="button" variant="ghost" size="studio" onClick={()=>{setPendingStyles(null);setNotice('Custom order kept for preview; appearance unchanged.')}}>Keep order only</Button></div>}
    {selected==='shell-collapse'&&liveLayers.some(l=>l.id===selected)&&<section className="rl-position" aria-label="Collapse button placement"><div><SlidersHorizontal size={15}/><b>Position</b><output>{collapseOffset} px below default</output></div><label htmlFor="collapse-position">Vertical offset</label><input id="collapse-position" type="range" min={0} max={48} step={2} value={collapseOffset} disabled={busy} onChange={e=>setCollapseOffset(Number(e.currentTarget.value))}/><Button variant="ghost" size="studio" type="button" disabled={busy} onClick={()=>setCollapseOffset(0)}>Reset position</Button><small>{PREVIEW||UI_POSITION_READY?"Position changes are included in this shared draft automatically. Save and review above.":"Position is preview-only until the reviewed server rules are activated."}</small></section>}
    {positionMeta&&<section className="rl-position" aria-label={positionMeta.label+' placement'}><div><SlidersHorizontal size={15}/><b>Desktop position</b><output>{positionValue} px extra</output></div><label htmlFor="extended-position">{positionMeta.axis==='inline'?'Extra inline-start gap':'Extra block-start spacing'}</label><input id="extended-position" type="range" min={0} max={positionMeta.max} step={2} value={positionValue} disabled={!positionEditable} onChange={e=>changeExtendedPosition(Number(e.currentTarget.value))}/><Button variant="ghost" size="studio" type="button" disabled={!positionEditable||positionValue===0} onClick={()=>changeExtendedPosition(0)}>Reset position</Button><small>{positionMeta.scope}. Applies at actual desktop widths of 1024 px and above; narrower views retain zero extra spacing. {!extendedActivation?'Activation is off for this release.':!extendedSupported?'Waiting for the actual adapter to confirm extended positions.':!selectionConfirmed?'Wait for the selected group to be highlighted.':device!=='desktop'?'Switch to the desktop preview to position this group.':'Changes affect the named group, then require preview confirmation before saving.'}</small></section>}
    {!visible?<p>Open a screen in the real app. Its mounted layers appear here after connection.</p>:<>
     {pageParts.length>0&&<section className="rl-group"><h3>{visible.title} elements</h3>{pageParts.map(l=>layerRow(l))}</section>}
     {dashboard&&(['order','sidebar'] as const).map(group=>{const list=layout[group].filter(id=>page?.layers.includes(id));return <section key={group} className="rl-group"><h3>{group==='order'?'Dashboard sections':'Activity panels'}</h3>{list.map((id,i)=>{const l=labelFor(id);return l?layerRow(l,group,i,list.length):null})}<div className="rl-drop-end" data-drop={hover===group+':end'} onDragOver={e=>over(e,group,'end')} onDrop={e=>drop(e,group)}>Drop here to move to end</div></section>})}
     {shared.length>0&&<section className="rl-group"><h3>Shared application chrome</h3>{shared.map(l=>layerRow(l))}</section>}
     {controlParts.length>0&&<section className="rl-group rl-control-inventory"><h3>Real UI controls · {controlParts.length}</h3><Input value={controlSearch} onChange={e=>setControlSearch(e.currentTarget.value)} placeholder="Find a real control" aria-label="Search mapped UI controls"/><p className="rl-control-caption">Mounted controls use the shared design recipes. Select any to highlight it; repeated list controls are grouped by declaration.</p>{filteredControls.map(l=>layerRow(l))}{filteredControls.length===0&&<p>No matching controls on this screen.</p>}</section>}
    </>}
   </aside>
   <div className="rl-preview"><div className="rl-preview-toolbar"><span><i/> {verified?'Actual '+visible?.title+' confirmed':connected?'Waiting for real page layers':'Waiting for app confirmation'}</span><div className="rl-devices">{devices.map(({id,Icon})=><Button key={id} variant="ghost" size="studio" type="button" aria-label={id+' device'} aria-pressed={id===device} onClick={()=>setDevice(id)}><Icon size={18}/></Button>)}</div><div className="studio-preview-tool-dock" ref={setPreviewTools}/><Button variant="outline" size="studio" className="rl-button" type="button" onClick={()=>{setConfirmed(false);setConnected(false);reportExtended(false);receivePage(null);setEpoch(v=>v+1)}}>Reconnect</Button></div>
    {selected&&<div className="rl-selection-status" role="status">{selectionConfirmed?'Highlighted: ':'Locating: '}{labelFor(selected)?.title??'Layer'}</div>}
    <div className="rl-preview-stage">{active&&<RealAppPreview key={epoch} id="orbis" mode="draft" settings={styleDraft} device={device} onApplied={setConnected} layout={layout} onLayoutApplied={setConfirmed} onPageLayers={receivePage} layerPick={layerPick} onLayerSelected={setSelectionConfirmed} onExtendedPositionsReady={reportExtended} toolsHost={previewTools}/>}</div>
    {notice&&<div className="rl-preview-foot" role="status">{notice}</div>}
   </div>
  </div>
 </section>
}
export function RealLayoutWorkspace({product,mode,active,styleDraft,styleCapabilities,onApplyAppearance,onApplyExtendedPosition,onExtendedPositionsReady,onOpenDesign,...publication}:{product:UiProductId;mode:CanvasMode;active:boolean;styleDraft:UiProduct;styleCapabilities?:StyleCapabilities;onApplyAppearance:(v:UiProduct)=>boolean;onApplyExtendedPosition:(v:UiProduct)=>boolean;onExtendedPositionsReady:(available:boolean)=>void;onOpenDesign:()=>void}&Omit<PublishControls,"previewOnlyEdits">){
 const {manifest}=useBrand(),name=manifest.products[product].name,[opened,setOpened]=useState(mode==='compose'),[customLayout,setCustomLayout]=useState<DashboardLayout|null>(null),[positionDraft,setPositionDraft]=useState<number|null>(null);
 const orderReady=PREVIEW||UI_ARRANGE_READY,positionReady=PREVIEW||UI_POSITION_READY;
 const collapseOffset=positionReady?Number(styleDraft.sidebarToggleOffset??"0"):positionDraft??Number(styleDraft.sidebarToggleOffset??"0");
 const setCollapseOffset=(value:number)=>{if(publication.busy)return;if(positionReady){if(value!==collapseOffset)onApplyAppearance({sidebarToggleOffset:String(value) as NonNullable<UiProduct["sidebarToggleOffset"]>})}else setPositionDraft(value)};
 const setLayout=(value:DashboardLayout)=>{if(publication.busy)return;if(orderReady)onApplyAppearance(layoutPatch(value));else setCustomLayout(value)};
 const resetLayout=()=>{if(orderReady)setLayout(layoutForStyle(styleDraft.layout));else setCustomLayout(null)};

 if(mode==='compose'&&!opened)setOpened(true);
 const layout=orderReady?layoutForConfig(styleDraft):customLayout??layoutForConfig(styleDraft);
 const previewOnlyEdits=(!orderReady&&customLayout!==null&&JSON.stringify(customLayout)!==JSON.stringify(layoutForConfig(styleDraft)))||(!positionReady&&positionDraft!==null&&positionDraft!==Number(styleDraft.sidebarToggleOffset??"0"));
 return <div className="rl-root" hidden={mode==='design'}>
 <div hidden={mode!=='arrange'}>{product==='orbis'&&isRealEmbedEnabled('orbis')?<OrbisLayoutEditor layout={layout} setLayout={setLayout} resetLayout={resetLayout} styleDraft={styleDraft} styleCapabilities={styleCapabilities} active={active&&mode==='arrange'} onApplyAppearance={onApplyAppearance} onApplyExtendedPosition={onApplyExtendedPosition} onExtendedPositionsReady={onExtendedPositionsReady} onOpenDesign={onOpenDesign} collapseOffset={collapseOffset} setCollapseOffset={setCollapseOffset} {...publication} previewOnlyEdits={previewOnlyEdits}/>:<section className="rl-unconnected" aria-label="Real layout adapter unavailable"><div className="rl-unconnected-title"><Link2Off size={25}/><h2>{name}: arrangement unavailable</h2><p>The actual layout adapter is not connected. Design shows the verified app connection where available; Studio never substitutes a mock product.</p><Button type="button" size="studio" className="rl-button rl-primary" onClick={onOpenDesign}>Open Design <ArrowUpRight size={15}/></Button></div></section>}</div>
 {(opened||mode==='compose')&&<div hidden={mode!=='compose'}><div className="uc-compose-note"><b>Private screen concept</b><span>Compose a UI without changing the real application or shared draft.</span></div><VisualBuilder product={product}/></div>}
 </div>
}
