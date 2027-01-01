'use client';
import {isNonWebCanvas} from '@/components/brand/StudioConnections';
import dynamic from 'next/dynamic';
import {Button} from '@/components/ui/button';
import {StudioSelect} from '@/components/ui/studio-select';
import './studio-shadcn.css';
import {StudioFoldMark} from './StudioFoldMark';
import {useCallback,useEffect,useMemo,useRef,useState,type ReactNode,type CSSProperties} from 'react';
import {Layers,Monitor,Palette,Box,FolderKanban,Code2,Link2,Server,ShieldCheck,HelpCircle,Sun,Moon,LayoutGrid,PanelLeft,Columns3,Maximize2,Paintbrush,MousePointer2,Activity} from 'lucide-react';
import {PREVIEW,type ProductId} from '@/lib/brand-manifest';
import {PRODUCT_IDS,type UiProductId} from '@/lib/ui-contract/ui-consumer.mjs';
import {useBrand} from '@/components/brand/BrandProvider';
import {StudioProjectIcon} from './StudioProjectIcon';
import {UiConsole,type CanvasMode,type CanvasCommandRequest,type CanvasCommandTarget} from '@/components/brand/UiConsole';
import '@/components/brand/identity-monochrome.css';

import '@/components/brand/studio-shell.css';
import '@/components/brand/brand-console-polish.css';
import './component-lab.css';
import './component-lab-glass.css';
import './component-lab-workbench.css';
import './design-system-panel.css';
import './code-workspace.css';
import './project-workshop.css';
import './project-workspace-v2.css';
import './studio-workspace.css';
import './studio-glass.css';
import './canvas-audit.css';
import './studio-halo.css';
import './shadcn-canvas-identity-audit.css';
import './studio-projects-visual-audit.css';
import './noninput-lab-audit.css';
import '@fontsource/space-grotesk/500.css';
import '@fontsource/space-grotesk/600.css';
import '@fontsource/space-grotesk/700.css';
import './studio-typography.css';
import './studio-panel-collapse.css';
import './studio-canvas-alignment.css';
import './studio-atelier.css';
import './studio-full-size-preview.css';
import './studio-compact-canvas.css';
import './studio-rail-polish.css';
import './studio-account-placement.css';
import './studio-motion-system.css';
import './studio-scrollbars.css';
import './canvas-preview-first.css';
import './studio-eclipse.css';
import {studioIconPalette} from './studio-icon-palette.mjs';
import {PanelToggle,usePanelCollapsed} from './PanelToggle';
import {StudioCommandPalette,type StudioCommand} from './StudioCommandPalette';


const WorkspaceLoading=()=> <div className="real-connection-empty" role="status">Loading workspace…</div>;
const BrandConsole=dynamic(()=>import('@/components/brand/BrandConsole').then(m=>m.BrandConsole),{loading:WorkspaceLoading});
const CloudBrandConsole=dynamic(()=>import('@/components/brand/CloudBrandConsole').then(m=>m.CloudBrandConsole),{loading:WorkspaceLoading});
const ComponentLab=dynamic(()=>import('./ComponentLab').then(m=>m.ComponentLab),{loading:WorkspaceLoading});
const NativeComponentLab=dynamic(()=>import('./NativeComponentLab').then(m=>m.NativeComponentLab),{loading:WorkspaceLoading});
const NativeFoundationPanel=dynamic(()=>import('./NativeComponentLab').then(m=>m.NativeFoundationPanel),{loading:WorkspaceLoading});
const DesignSystemPanel=dynamic(()=>import('./DesignSystemPanel').then(m=>m.DesignSystemPanel),{loading:WorkspaceLoading});
const CodeWorkspace=dynamic(()=>import('./CodeWorkspace').then(m=>m.CodeWorkspace),{loading:WorkspaceLoading});
const ProjectWorkshop=dynamic(()=>import('./ProjectWorkshop'),{loading:WorkspaceLoading});
const baseTabs=[{id:'canvas',label:'Canvas',icon:Monitor},{id:'identity',label:'Identity',icon:Palette},{id:'components',label:'Components',icon:Box},{id:'projects',label:'Projects',icon:FolderKanban},{id:'code',label:'Code',icon:Code2}] as const;
type Tab='canvas'|'identity'|'components'|'design'|'projects'|'code'|'integrations'|'environments';
export type StudioWorkspaceProps={projects?:ReactNode;integrations?:ReactNode;environments?:ReactNode;initialTab?:Tab|'builder'};
function isProduct(value:unknown):value is UiProductId{return typeof value==='string'&&PRODUCT_IDS.includes(value as UiProductId)}
/** A single shell; each console retains its own revision, authorization and publication workflow. */
export function StudioWorkspace({projects,integrations,environments,initialTab='canvas'}:StudioWorkspaceProps){
 const {manifest}=useBrand();const [workspaceNavCollapsed,setWorkspaceNavCollapsed]=usePanelCollapsed("navigation");const [canvasNavCollapsed,setCanvasNavCollapsed]=usePanelCollapsed("canvas-navigation-compact",true);const [canvasCommand,setCanvasCommand]=useState<CanvasCommandRequest>();
 const [product,setProduct]=useState<UiProductId>('orbis'),[tab,setTab]=useState<Tab>(initialTab==='builder'||initialTab==='design'?'canvas':initialTab),[mode,setMode]=useState<CanvasMode>(initialTab==='builder'?'arrange':'design'),[foundationOpen,setFoundationOpen]=useState(initialTab==='design'),[foundationVisited,setFoundationVisited]=useState(initialTab==='design'),[ownerReady,setOwnerReady]=useState(PREVIEW),[visited,setVisited]=useState<ReadonlySet<Tab>>(()=>new Set(['canvas'])),[hydrated,setHydrated]=useState(false),[appearance,setAppearance]=useState<'dark'|'light'>('dark'),[studioMotion,setStudioMotion]=useState<'standard'|'reduced'>('standard');
 const [orbisThemeDraft,setOrbisThemeDraft]=useState<{design:import("@/lib/design-contract/design-consumer.mjs").DesignProduct;baseRevision:number}|null>(null);
 const [iconAccent,setIconAccent]=useState<Partial<Record<UiProductId,string|null>>>({});
 const recordIconAccent=useCallback((id:UiProductId,color:string|null)=>setIconAccent(old=>old[id]===color?old:{...old,[id]:color}),[]);
 const productPalette=useMemo(()=>studioIconPalette(iconAccent[product]??manifest.products[product].theme.primary,appearance),[iconAccent,manifest,product,appearance]);
 const [signOutHost,setSignOutHost]=useState<HTMLDivElement|null>(null),[identityBusy,setIdentityBusy]=useState(false),[overlayTop,setOverlayTop]=useState(80);
 const tabs=useMemo(()=>[...baseTabs,...(integrations!==undefined?[{id:'integrations' as const,label:'Integrations',icon:Link2}]:[]),...(environments!==undefined?[{id:'environments' as const,label:'Environments',icon:Server}]:[])],[integrations,environments]);
 const active:Tab=ownerReady&&tabs.some(t=>t.id===tab)?tab:'canvas';const refs=useRef<Partial<Record<Tab,HTMLButtonElement|null>>>({});const previousActive=useRef<Tab>(active);
// eslint-disable-next-line react-hooks/set-state-in-effect -- URL and local appearance settings are external browser data read after hydration.
 useEffect(()=>{const search=new URLSearchParams(window.location.search);const requested=search.get('tab'),selected=search.get('product');if(requested==='design'||(requested==='canvas'&&search.get('mode')==='foundation')){setTab('canvas');setMode('design');setFoundationOpen(true);setFoundationVisited(true)}else if(requested==='builder'){setTab('canvas');setMode('arrange')}else if(tabs.some(t=>t.id===requested)){setTab(requested as Tab);const m=search.get('mode');if(m==='design'||m==='arrange'||m==='compose')setMode(m)}if(isProduct(selected))setProduct(selected);setHydrated(true);try{const saved=window.localStorage.getItem('anithix-studio:atelier-appearance');if(saved==='light'||saved==='dark')setAppearance(saved);const motion=window.localStorage.getItem('anithix-studio:motion');if(motion==='standard'||motion==='reduced')setStudioMotion(motion)}catch{}},[tabs]);
// eslint-disable-next-line react-hooks/set-state-in-effect -- Preserve mounted workspace draft state across activated panels.
 useEffect(()=>{setVisited(previous=>previous.has(active)?previous:new Set([...previous,active]));if(previousActive.current!==active){previousActive.current=active;window.scrollTo({top:0,left:0,behavior:'auto'});}},[active]);
 useEffect(()=>{if(!hydrated)return;const url=new URL(window.location.href);url.searchParams.set('tab',tab);url.searchParams.set('product',product);if(tab==='canvas')url.searchParams.set('mode',foundationOpen?'foundation':mode);else url.searchParams.delete('mode');window.history.replaceState(window.history.state,'',url.pathname+url.search+url.hash)},[tab,product,mode,hydrated,foundationOpen]);
 // A sign-out closes authenticated views immediately; each console independently clears its own private state.
// eslint-disable-next-line react-hooks/set-state-in-effect -- Clear retained private panel state synchronously on owner access revocation.
 useEffect(()=>{if(!ownerReady&&!PREVIEW){setIdentityBusy(false);setVisited(previous=>previous.size===1&&previous.has('canvas')?previous:new Set(['canvas']))}},[ownerReady]);
 const toggleAppearance=()=>{const next=appearance==='dark'?'light':'dark';setAppearance(next);try{window.localStorage.setItem('anithix-studio:atelier-appearance',next)}catch{}};
 const changeMotion=()=>{const next=studioMotion==='standard'?'reduced':'standard';setStudioMotion(next);try{window.localStorage.setItem('anithix-studio:motion',next)}catch{}};
 const changeProduct=(id:ProductId)=>{if(isProduct(id))setProduct(id)};
 const changeTab=(id:Tab)=>{if(id==='canvas'||ownerReady)setTab(id)};

 function moveTab(current:Tab,key:string){const enabled=tabs.filter(t=>ownerReady||t.id==='canvas');const index=enabled.findIndex(t=>t.id===current);const next=key==='Home'?enabled[0]:key==='End'?enabled[enabled.length-1]:enabled[(index+(key==='ArrowRight'?1:enabled.length-1))%enabled.length];if(next){changeTab(next.id);refs.current[next.id]?.focus()}}
 const show=(id:Tab)=>active===id||visited.has(id);
 const openMode=(next:CanvasMode)=>{if(!ownerReady)return;setFoundationOpen(false);setMode(isNonWebCanvas(product)?'design':next);changeTab('canvas')};
 const openFoundation=()=>{if(!ownerReady)return;setFoundationVisited(true);setFoundationOpen(true);if(mode==='compose')setMode('design');changeTab('canvas')};
 const openCanvasControl=(target:CanvasCommandTarget)=>{if(!ownerReady)return;openMode('design');setCanvasCommand(previous=>({sequence:(previous?.sequence??0)+1,target}))};
 const navCollapsed=active==="canvas"?canvasNavCollapsed:workspaceNavCollapsed;const setNavCollapsed=active==="canvas"?setCanvasNavCollapsed:setWorkspaceNavCollapsed;
 const commands:StudioCommand[]=[
  ...tabs.map(({id,label,icon:Icon})=>({id:'workspace-'+id,group:'Workspace',label:id==='components'?'Component Lab':label,description:id==='canvas'?'Open the live visual editor':id==='identity'?'Review product logo, colors and typography':id==='components'?'Browse the real component recipes':id==='projects'?'Explore and configure products':id==='code'?'Open the local source workspace':'Open the configured workspace',keywords:id==='components'?'components shadcn controls':id==='identity'?'brand icon logo':id==='projects'?'repository project':'workspace',icon:<Icon size={17}/>,run:()=>{if(id==='canvas')openMode('design');else changeTab(id)}})),
  {id:'foundation',group:'Canvas tools',label:'Theme & tokens',description:'Edit shared appearance foundations for the selected product',keywords:'design system color palette typography spacing tokens',icon:<Layers/>,run:openFoundation},
  {id:'mode-design',group:'Canvas tools',label:'Refine',description:'Appearance and real app preview',keywords:'style preview design',icon:<Palette/>,run:()=>openMode('design')},
  {id:'mode-arrange',group:'Canvas tools',label:'Arrange mode',description:'Select and position real mapped layers',keywords:'builder layout drag layers',icon:<LayoutGrid/>,run:()=>openMode('arrange')},
  {id:'mode-compose',group:'Canvas tools',label:'Compose mode',description:'Build a private new screen concept',keywords:'builder create mockup concept',icon:<Box/>,run:()=>openMode('compose')},
  {id:'tool-workspace',group:'Canvas tools',label:'Edit with Inspector',description:'Show the real preview and its Inspector together',keywords:'layout editor show inspector',icon:<Columns3/>,run:()=>openCanvasControl('workspace')},
  {id:'tool-focus',group:'Canvas tools',label:'Expand canvas',description:'Focus on the preview without side panels',keywords:'fullscreen hide panels view',icon:<Maximize2/>,run:()=>openCanvasControl('focus')},
  ...([{target:'Presets',label:'Appearance presets',description:'Inspect available visual presets',icon:Palette,keywords:'theme style'},{target:'Structure',label:'Inspector: structure',description:'Navigation, layout and spacing',icon:LayoutGrid,keywords:'layout density sidebar'},{target:'Surfaces',label:'Inspector: surfaces',description:'Corners, cards and overlays',icon:Paintbrush,keywords:'radius modal surface'},{target:'Controls',label:'Inspector: controls',description:'Buttons, inputs, tabs and badges',icon:MousePointer2,keywords:'dropdown button input select'},{target:'Feedback',label:'Inspector: feedback',description:'Motion, loading and data display',icon:Activity,keywords:'animation table loading'},{target:'Connection',label:'Inspector: connection',description:'Review verified app capabilities',icon:Link2,keywords:'adapter connected integration'}] as const).map(({target,label,description,icon:Icon,keywords})=>({id:'inspect-'+target,group:'Inspector',label,description,keywords:'inspector '+keywords,icon:<Icon/>,run:()=>openCanvasControl(target)})),
  ...PRODUCT_IDS.map(id=>({id:'product-'+id,group:'Products',label:manifest.products[id].name,description:'Open product in Canvas',keywords:id+' product project '+(manifest.products[id].description??''),icon:<StudioProjectIcon id={id} brand={manifest.products[id]}/>,run:()=>{if(ownerReady){changeProduct(id);openMode('design')}}})),
  {id:'appearance',group:'Preferences',label:appearance==='dark'?'Switch to Champagne':'Switch to Obsidian',description:'Change Studio appearance only',keywords:'theme light dark gold black',icon:appearance==='dark'?<Sun/>:<Moon/>,run:toggleAppearance},
  {id:'studio-motion',group:'Preferences',label:studioMotion==='standard'?'Reduce Studio motion':'Enable Studio motion',description:'Adjust Studio chrome only; product motion remains in Design and Identity',keywords:'animation motion accessibility reduced calm',icon:<Activity/>,run:changeMotion},
  {id:'nav-collapse',group:'Preferences',label:navCollapsed?'Expand navigation':'Collapse navigation',description:'Adjust the desktop sidebar',keywords:'panel sidebar desktop',icon:<PanelLeft/>,run:()=>setNavCollapsed(!navCollapsed)}
 ];

 return <div className="studio-shell brand-page studio-unified studio-halo" data-studio-appearance={appearance} data-studio-motion={studioMotion} style={ownerReady?productPalette as CSSProperties:undefined} data-navigation-collapsed={ownerReady&&navCollapsed}><header className="workspace-titlebar"><div className="workspace-wordmark"><span className="workspace-mark"><StudioFoldMark/></span><b>ANITHIX<span>.</span><small>STUDIO</small></b>{ownerReady&&<PanelToggle label="Navigation" collapsed={navCollapsed} controls="studio-workspace-nav" compact className="workspace-nav-toggle" onToggle={()=>setNavCollapsed(!navCollapsed)}/>}</div><nav id="studio-workspace-nav" role="tablist" aria-label="Studio workspace" className="workspace-tabs">{tabs.map(t=>{const Icon=t.icon;return <Button variant="ghost" size="studio" type="button" key={t.id} id={'workspace-tab-'+t.id} role="tab" aria-label={t.label} title={t.label} aria-selected={active===t.id} aria-controls={'workspace-panel-'+t.id} ref={el=>{refs.current[t.id]=el}} tabIndex={active===t.id?0:-1} disabled={!ownerReady&&t.id!=='canvas'} onClick={()=>changeTab(t.id)} onKeyDown={e=>{if(['ArrowLeft','ArrowRight','Home','End'].includes(e.key)){e.preventDefault();moveTab(t.id,e.key)}}}><Icon size={17}/><span className="studio-tab-long">{t.label}</span><span aria-hidden="true" className="studio-tab-short">{t.id==='components'?'Lab':t.label}</span></Button>})}</nav>{ownerReady&&<div className="workspace-signature-art" aria-hidden="true"/>}<div className="workspace-context"><div className="workspace-product"><StudioSelect label="Workspace product" className="workspace-product-trigger" contentClassName="workspace-product-menu" triggerTitle={"Switch product: "+manifest.products[product].name} triggerContent={<><StudioProjectIcon key={product} id={product} brand={manifest.products[product]} onAccent={recordIconAccent}/><span className="workspace-product-current">{manifest.products[product].name}</span></>} value={product} onValueChange={v=>changeProduct(v as ProductId)} disabled={!ownerReady} options={PRODUCT_IDS.map(id=>({value:id,label:manifest.products[id].name,icon:<StudioProjectIcon id={id} brand={manifest.products[id]}/> }))}/></div><StudioCommandPalette commands={isNonWebCanvas(product)?commands.filter(c=>!c.id.startsWith('mode-')&&!c.id.startsWith('tool-')&&!c.id.startsWith('inspector-')):commands} context={manifest.products[product].name+' / '+(tabs.find(t=>t.id===active)?.label??'Canvas')} enabled={ownerReady}/><Button variant="ghost" size="studio" type="button" className="workspace-theme-switch" aria-label={appearance==='dark'?'Switch to light theme':'Switch to dark theme'} onClick={toggleAppearance}>{appearance==='dark'?<Sun size={17}/>:<Moon size={17}/>}<span>{appearance==='dark'?'Porcelain theme':'Eclipse theme'}</span></Button>{ownerReady&&!PREVIEW&&<div className="workspace-signout-host" ref={setSignOutHost}/>}<span className="workspace-security" title={PREVIEW?"Local review":ownerReady?"Owner verified":"Private workspace"}><ShieldCheck size={16}/>{PREVIEW?'Review':ownerReady?'Owner':'Private'}</span><details className="workspace-help"><summary aria-label="Workspace help" title="Workspace help"><HelpCircle size={19}/></summary><p><strong>Studio help</strong>Canvas contains product controls and Theme & tokens. Web Design and Arrange share one draft; native screen controls use a separate validated revision. Identity publishes independently.</p></details></div></header>
 <main className="studio-shell-main brand-main admin-main workspace-main">
 <div role="tabpanel" aria-labelledby="workspace-tab-canvas" id="workspace-panel-canvas" style={{'--canvas-overlay-top':overlayTop+'px'} as CSSProperties} hidden={active!=='canvas'}><div className="canvas-preview-first-host"><UiConsole selectedProduct={product} onProductChange={changeProduct} onOpenIdentity={()=>changeTab('identity')} onOpenDesignSystem={openFoundation} onCloseDesignSystem={()=>setFoundationOpen(false)} foundationOpen={foundationOpen} themeDraft={product==="orbis"?orbisThemeDraft:null} foundationPanel={foundationVisited&&ownerReady&&(isNonWebCanvas(product)?<NativeFoundationPanel product={product} onCanvas={()=>{setFoundationOpen(false);openMode('design')}} onIdentity={()=>changeTab('identity')}/>:<DesignSystemPanel selectedProduct={product} onOrbisThemePreview={setOrbisThemeDraft}/>)} onToolbarBounds={setOverlayTop} onOwnerStatus={setOwnerReady} workspaceActive={active==='canvas'} editorMode={mode} onEditorModeChange={setMode} canvasCommand={canvasCommand} signOutHost={signOutHost} signOutDisabled={identityBusy}/></div></div>
 <div role="tabpanel" aria-labelledby="workspace-tab-identity" id="workspace-panel-identity" className="workspace-secondary workspace-identity" hidden={active!=='identity'}>{show('identity')&&ownerReady&&(PREVIEW?<BrandConsole selectedProduct={product} onProductChange={changeProduct} onOpenCanvas={()=>{setMode('design');changeTab('canvas')}}/>:<CloudBrandConsole workspaceSignOut onBusyChange={setIdentityBusy} selectedProduct={product} onProductChange={changeProduct} onOpenCanvas={()=>{setMode('design');changeTab('canvas')}}/>)}</div>
 <div role="tabpanel" aria-labelledby="workspace-tab-components" id="workspace-panel-components" className="workspace-secondary" hidden={active!=='components'}>{show('components')&&ownerReady&&(isNonWebCanvas(product)?<NativeComponentLab key={product} product={product} onCanvas={()=>openMode('design')}/>:<ComponentLab key={product} productName={manifest.products[product].name}/>)}</div>
 <div role="tabpanel" aria-labelledby="workspace-tab-projects" id="workspace-panel-projects" className="workspace-secondary" hidden={active!=='projects'}>{show('projects')&&ownerReady&&(projects??<ProjectWorkshop selectedProduct={product} onOpenProduct={id=>{changeProduct(id);setMode('design');changeTab('canvas')}}/>)}</div>
 <div role="tabpanel" aria-labelledby="workspace-tab-code" id="workspace-panel-code" className="workspace-secondary" hidden={active!=='code'}>{show('code')&&ownerReady&&<CodeWorkspace selectedProduct={product}/>}</div>
 {integrations!==undefined&&<div role="tabpanel" aria-labelledby="workspace-tab-integrations" id="workspace-panel-integrations" className="workspace-secondary" hidden={active!=='integrations'}>{show('integrations')&&ownerReady&&integrations}</div>}
 {environments!==undefined&&<div role="tabpanel" aria-labelledby="workspace-tab-environments" id="workspace-panel-environments" className="workspace-secondary" hidden={active!=='environments'}>{show('environments')&&ownerReady&&environments}</div>}
 </main></div>
}
export default StudioWorkspace;
