'use client';
import {NativeImage} from "@/components/ui/native-image";
import dynamic from 'next/dynamic';
import {Input} from '@/components/ui/input';
import {Button} from '@/components/ui/button';
import './studio-entrance-editorial.css';
import './studio-auth-reload.css';
import {StudioSelect} from '@/components/ui/studio-select';
import {useCallback,useEffect,useLayoutEffect,useRef,useState,type CSSProperties,type MouseEvent} from 'react';
import Link from 'next/link';
import {createPortal} from 'react-dom';
import type {User} from 'firebase/auth';
import type {TotpChallenge} from '@/lib/owner-totp-contract';
import {OwnerTotpChallenge} from './OwnerTotpChallenge';
import {Monitor,Smartphone,Tablet,Search,Layers,SlidersHorizontal,History,ShieldCheck,ChevronRight,RotateCcw,Save,Send,Palette,X,LogOut,LockKeyhole,Upload,Maximize2,Minimize2,RefreshCw,Link2,Undo2,ChevronsUpDown,LayoutGrid,Box,CheckCircle2,Columns3,PanelRight,ScanLine} from 'lucide-react';
import {PREVIEW} from '@/lib/brand-manifest';
import {isCloudConfigured} from '@/lib/brand-cloud-contract';
import {useBrand} from './BrandProvider';
import {PRODUCT_IDS,UI_EXTENDED_POSITION_ENUMS,hasElementOverrides,withoutElementOverrides,hasExtendedPositionUiOptions,hasExpandedUiOptions,hasNextUiOptions,isExpandedUiOption,isNextUiOption,validateUiProduct,type UiField,type UiProductId,type UiSnapshot} from '@/lib/ui-contract/ui-consumer.mjs';
import {emptyUiProducts,validateCompleteUiProducts,UI_CLOUD_ENABLED,ORBIS_READY,EXPANDED_UI_READY,NEXT_UI_READY,UI_POSITION_READY,UI_ARRANGE_READY,UI_EXTENDED_POSITIONS_READY,UI_ELEMENT_OVERRIDES_READY,type CompleteUiProducts} from '@/lib/ui-cloud-contract';
import * as auth from '@/lib/firebase-brand-client';
import * as cloud from '@/lib/firebase-ui-client';
import './ui-console.css';
import './ui-console-polish.css';
import './ui-expanded-recipes.css';
import './studio-reference.css';
import './studio-control-center.css';
import {StudioProjectIcon} from '@/components/studio-platform/StudioProjectIcon';
import {PanelToggle,usePanelCollapsed} from '@/components/studio-platform/PanelToggle';
import {RealAppPreview,ORBIS_EMBED_READY,isRealEmbedEnabled,isNativeDesign,isMobileDesign} from './RealAppPreview';
import {HostedAtomCanvas} from './HostedAtomCanvas';
import {CanvasRuntimePanel} from '@/components/studio-platform/CanvasRuntimePanel';
const NativeConceptBuilder=dynamic(()=>import('@/components/studio-platform/VisualBuilder').then(x=>x.VisualBuilder));
import './native-workspace-canvas.css';
import {ATOM_NATIVE_SPECIMEN_APPEARANCE} from '@/lib/design-contract/atom-native-appearance';
import {NATIVE_DESIGN_CLOUD_ENABLED} from '@/lib/native-design-cloud-contract';
import {getPreviewConnection} from '@/lib/preview-contract/app-bridge.mjs';
import {StudioPresets} from './StudioPresets';
import {StudioConnections,PRODUCT_RUNTIME,isNonWebCanvas} from './StudioConnections';
import type {UiProduct} from '@/lib/ui-contract/ui-consumer.mjs';
import {VariantGallery} from './VariantGallery';
import {StudioFoldMark} from '@/components/studio-platform/StudioFoldMark';
import '@/components/studio-platform/real-layout-workspace.css';
import '@/components/studio-platform/visual-builder.css';
import {mergeImportedAppearance} from '@/lib/preview-contract/real-appearance.mjs';
import {validateElementOverrides,type ElementOverrideProperty} from '@/lib/ui-contract/element-overrides.mjs';
import '@/components/studio-platform/unified-canvas.css';
export type CanvasMode='design'|'arrange'|'compose';
export type CanvasCommandTarget='workspace'|'wide'|'focus'|'products'|'Presets'|'Structure'|'Surfaces'|'Controls'|'Feedback'|'Connection';
export type CanvasCommandRequest={sequence:number;target:CanvasCommandTarget};

const NativeGeometryPanel=dynamic(()=>import('@/components/studio-platform/NativeGeometryPanel').then(m=>m.NativeGeometryPanel),{loading:()=> <div role='status'>Loading native screen controls.</div>});
const RealLayoutWorkspace=dynamic(()=>import('@/components/studio-platform/RealLayoutWorkspace').then(m=>m.RealLayoutWorkspace),{loading:()=> <div className="real-connection-empty" role="status">Loading arrangement tools…</div>});
const GROUPS=[{label:'Structure',fields:['navigation','layout','density','sidebarToggleOffset']},{label:'Surfaces',fields:['radius','cardStyle','modalStyle']},{label:'Controls',fields:['buttonStyle','inputStyle','tabStyle','chipStyle']},{label:'Feedback',fields:['motion','tableStyle','loadingStyle']}] as const;
const FIELD_SCOPE:Partial<Record<UiField,string>>={navigation:'Eight desktop layouts. Mobile keeps its native drawer.',layout:'Dashboard and post gallery presentation only.',density:'Workspace spacing.',radius:'Card and control corners.',motion:'Real action feedback, menu, dialog, screen and media transitions. OS and brand reduction always win.',cardStyle:'Panels and content tiles.',buttonStyle:'Primary enabled actions only. Destructive and disabled states stay distinct.',inputStyle:'Workspace controls and search.',tabStyle:'Tabs and review sections. Vertical uses the Settings panel on desktop.',chipStyle:'Existing status chips.',modalStyle:'Desktop review dialog or sheet; mobile stays full screen.',tableStyle:'Record-list and calendar rows.',loadingStyle:'Existing loading placeholders.',sidebarToggleOffset:'Desktop sidebar collapse button placement, 0–48 pixels below default.'};
const FIELD_LABEL:Record<Exclude<UiField,'dashboardSectionOrder'|'dashboardActivityOrder'>,string>={navigation:'Navigation',layout:'Content layout',density:'Spacing density',radius:'Corners',motion:'Motion',cardStyle:'Cards',buttonStyle:'Buttons',inputStyle:'Inputs',tabStyle:'Tabs',chipStyle:'Status chips',modalStyle:'Modal',tableStyle:'Table rows',loadingStyle:'Loading',sidebarToggleOffset:'Sidebar collapse offset',quickFindOffset:'Quick find offset',newDraftOffset:'New draft offset',deskActionsOffset:'Desk action group offset',postsActionsOffset:'Posts action group offset',calendarToolbarOffset:'Calendar toolbar offset'};
const LABEL:Record<string,string>={'wide-gallery':'Wide gallery','two-column':'Two column','bottom-sheet':'Bottom sheet','left-sheet':'Left sheet',fullscreen:'Full screen',sidebar:'Sidebar',top:'Top menu',main:'Main menu',mega:'Mega menu',rail:'Icon rail',dock:'Bottom dock',split:'Split navigation',compact:'Compact sidebar','line-top':'Top line','split-border':'Split border','editorial-desk':'Editorial Desk','media-first':'Media first','list-first':'List first'};
const human=(value:string)=>/^\d+$/.test(value)?value+' px':LABEL[value]||value[0].toUpperCase()+value.slice(1);
function viewportDevice(): 'desktop'|'tablet'|'mobile' {if(typeof window==='undefined')return 'desktop';return window.innerWidth<=560?'mobile':window.innerWidth<=900?'tablet':'desktop';}
export function UiConsole({selectedProduct,onProductChange,onOpenIdentity,onOpenDesignSystem,onOwnerStatus,workspaceActive=true,editorMode='design',onEditorModeChange,canvasCommand,signOutHost,signOutDisabled=false}:{selectedProduct?:UiProductId;onProductChange?:(id:UiProductId)=>void;onOpenIdentity?:()=>void;onOpenDesignSystem?:()=>void;onOwnerStatus?:(ready:boolean)=>void;workspaceActive?:boolean;editorMode?:CanvasMode;onEditorModeChange?:(mode:CanvasMode)=>void;canvasCommand?:CanvasCommandRequest;signOutHost?:HTMLElement|null;signOutDisabled?:boolean}={}){
 const {manifest}=useBrand(),[id,setId]=useState<UiProductId>(selectedProduct||'orbis'),[draft,setDraft]=useState<CompleteUiProducts>(emptyUiProducts),[temporary,setTemporary]=useState<CompleteUiProducts>(emptyUiProducts),[bridgeApplied,setBridgeApplied]=useState(false),[arrangeApplied,setArrangeApplied]=useState(false),[designExtended,setDesignExtended]=useState(false),[arrangeExtended,setArrangeExtended]=useState(false),[designElements,setDesignElements]=useState(false),[arrangeElements,setArrangeElements]=useState(false),[previewEpoch,setPreviewEpoch]=useState(0),[published,setPublished]=useState<UiSnapshot|null>(null),[history,setHistory]=useState<UiSnapshot[]>([]),[totpChallenge,setTotpChallenge]=useState<TotpChallenge|null>(null),[user,setUser]=useState<User|null>(null),[verified,setVerified]=useState(false),[authPending,setAuthPending]=useState(!PREVIEW),[authFailure,setAuthFailure]=useState(false),[authStage,setAuthStage]=useState('Restoring your session…'),[busy,setBusy]=useState(!PREVIEW),[saved,setSaved]=useState(false),[confirm,setConfirm]=useState(false),[message,setMessage]=useState(PREVIEW?'Local simulation only. No cloud data is changed.':'Checking owner access…'),[device,setDevice]=useState<'desktop'|'tablet'|'mobile'>('desktop'),[view,setView]=useState<'draft'|'published'>('draft'),[query,setQuery]=useState(''),[group,setGroup]=useState<(typeof GROUPS)[number]['label']|'Presets'|'Connection'>('Structure'),[mobilePane,setMobilePane]=useState<'preview'|'properties'>('preview'),[productQuery,setProductQuery]=useState(''),[historyOpen,setHistoryOpen]=useState(false),[focusCanvas,setFocusCanvas]=useState(false),[previous,setPrevious]=useState<UiProduct|null>(null);
 const [nativeEditorOpen,setNativeEditorOpen]=useState(true);
 const [nativeCompose,setNativeCompose]=useState(false);
 const [previewTools,setPreviewTools]=useState<HTMLDivElement|null>(null),[layoutVisited,setLayoutVisited]=useState(editorMode!=='design');
 if(editorMode!=='design'&&!layoutVisited)setLayoutVisited(true);
 const [hideProducts,setHideProducts]=usePanelCollapsed("design-products-spacious",true),[hideInspector,setHideInspector]=usePanelCollapsed("design-inspector-spacious"); const draftRef=useRef(draft);const lastCanvasCommand=useRef(0);
 useLayoutEffect(()=>{draftRef.current=draft},[draft]);
 const setWorkspaceLayout=useCallback((next:'workspace'|'wide'|'focus')=>{setMobilePane('preview');setFocusCanvas(next==='focus');if(next!=='focus'){setHideProducts(next==='wide');setHideInspector(false)}},[setHideProducts,setHideInspector]);
 useEffect(()=>{
// eslint-disable-next-line react-hooks/set-state-in-effect -- Local preview has no external auth service; mark its connection state immediately.
  if(PREVIEW){setAuthPending(false);setBusy(false);return}
  if(!UI_CLOUD_ENABLED||!isCloudConfigured()){setAuthPending(false);setAuthFailure(true);setBusy(false);setMessage('Studio authentication is not configured.');return}
  let disposed=false,seq=0,unsubscribe:(()=>void)|undefined,timer:ReturnType<typeof setTimeout>|undefined;
  const active=(attempt:number)=>!disposed&&attempt===seq;
  const fail=(attempt:number,message:string)=>{if(!active(attempt))return;++seq;clearTimeout(timer);setVerified(false);setAuthPending(false);setAuthFailure(true);setBusy(false);setMessage(message)};
  const deadline=(attempt:number)=>{clearTimeout(timer);timer=setTimeout(()=>fail(attempt,'Owner access could not be verified in time. Check your connection and try again.'),20000)};
  deadline(seq);
  auth.listenBrandAuth(async u=>{
   if(disposed)return;const attempt=++seq;clearTimeout(timer);
   setUser(u);setVerified(false);setSaved(false);setConfirm(false);setPublished(null);setHistory([]);setDraft(emptyUiProducts());setTemporary(emptyUiProducts());setPrevious(null);setBridgeApplied(false);setArrangeApplied(false);setDesignExtended(false);setArrangeExtended(false);setDesignElements(false);setArrangeElements(false);setAuthFailure(false);
   if(!u){setAuthPending(false);setBusy(false);setMessage('Sign in with the provisioned owner account.');return}
   setAuthPending(true);setAuthStage('Verifying owner access…');setBusy(true);deadline(attempt);
   try{
    await auth.verifyBrandOwner(u);if(!active(attempt))return;setAuthStage('Opening your workspace…');
    const [p,d,h]=await Promise.all([cloud.currentUi(),cloud.readUiDraft(u),cloud.uiHistory(u)]);
    if(!active(attempt))return;
    setPublished(p);setHistory(h);const rev=p?.revision||0;const matches=d?.baseRevision===rev;setDraft(matches&&d?d.products:p?validateCompleteUiProducts(p.products):emptyUiProducts());setSaved(!!matches);setVerified(true);setAuthPending(false);setMessage(d&&!matches?'Newer publication found. Stale draft ignored.':p?'Loaded published UI revision '+p.revision:'No published UI configuration. Products retain their own defaults.');
   }catch{fail(attempt,'Owner access or UI storage could not be verified. No writes enabled.')}
   finally{if(active(attempt)){clearTimeout(timer);setBusy(false)}}
  },()=>fail(seq,'Studio authentication could not be initialized. Check your connection and try again.')).then(fn=>{if(disposed)fn();else unsubscribe=fn}).catch(()=>fail(seq,'Studio authentication could not be initialized. Check your connection and try again.'));
  return()=>{disposed=true;++seq;clearTimeout(timer);unsubscribe?.()}
 },[]);
 const extendedActivation=PREVIEW||UI_EXTENDED_POSITIONS_READY,extendedNegotiated=id==='orbis'&&(editorMode==='arrange'?arrangeExtended:editorMode==='design'&&designExtended),extendedReady=extendedActivation&&extendedNegotiated;
 const elementActivation=PREVIEW||UI_ELEMENT_OVERRIDES_READY,elementReady=elementActivation&&id==='orbis'&&(editorMode==='arrange'?arrangeElements:editorMode==='design'&&designElements);
 const ready=PREVIEW||verified,eligible=id==='orbis'&&ORBIS_EMBED_READY&&(PREVIEW||ORBIS_READY),connected=isRealEmbedEnabled(id),editable=eligible||id!=='orbis'&&connected,active=id==='orbis'?draft[id]:temporary[id],allCapabilities=getPreviewConnection(id)?.fields,capabilities=allCapabilities?Object.fromEntries(Object.entries(allCapabilities).filter(([field])=>!Object.hasOwn(UI_EXTENDED_POSITION_ENUMS,field)||extendedReady).map(([field,values])=>[field,id==='orbis'&&!PREVIEW&&!NEXT_UI_READY?values.filter(v=>!isNextUiOption(field,v)):values])) as typeof allCapabilities:undefined,fieldCount=connected?Object.keys(capabilities||{}).length:0,variantCount=connected?Object.values(capabilities||{}).reduce((n,v)=>n+(v?.length||0),0):0;
 const actualWrite=PREVIEW||verified&&ORBIS_READY&&!!user;
 const expandedBlocked=!PREVIEW&&((!EXPANDED_UI_READY&&hasExpandedUiOptions(draft.orbis))||(!NEXT_UI_READY&&hasNextUiOptions(draft.orbis))||(!UI_POSITION_READY&&Object.hasOwn(draft.orbis,'sidebarToggleOffset'))||(!UI_ARRANGE_READY&&(Object.hasOwn(draft.orbis,'dashboardSectionOrder')||Object.hasOwn(draft.orbis,'dashboardActivityOrder'))));
 const previewApplied=editorMode==='arrange'?arrangeApplied:editorMode==='design'&&bridgeApplied;
 const extendedNeedsConfirmation=hasExtendedPositionUiOptions(draft.orbis)||hasExtendedPositionUiOptions(published?.products.orbis??{});
 const elementNeedsConfirmation=hasElementOverrides(draft.orbis)||hasElementOverrides(published?.products.orbis??{});
 const canWrite=actualWrite&&!busy&&!expandedBlocked&&(!extendedNeedsConfirmation||extendedReady)&&(!elementNeedsConfirmation||elementReady)&&eligible&&previewApplied&&view==='draft'&&workspaceActive&&(!selectedProduct||selectedProduct===id);
 const orderNeedsReview=['dashboardSectionOrder','dashboardActivityOrder'].some(key=>draft.orbis[key as UiField]!==published?.products.orbis?.[key as UiField]);
 const base=published?.revision||0,shown=view==='published'?published?.products[id]||{}:active;
 function replaceConfig(config:UiProduct,remember=true){if(busy||view==='published'||!editable)return;const checked=validateUiProduct(config);if(id==='orbis'&&(hasExtendedPositionUiOptions(active)||hasExtendedPositionUiOptions(checked))&&!extendedReady)return;if(id==='orbis'&&(hasElementOverrides(active)||hasElementOverrides(checked))&&!elementReady)return;if(Object.entries(withoutElementOverrides(checked)).some(([k,v])=>!capabilities?.[k as UiField]?.includes(v as string)))return; if(remember)setPrevious({...active});setBridgeApplied(false);setArrangeApplied(false);(id==='orbis'?setDraft:setTemporary)(cur=>({...cur,[id]:checked}));if(id==='orbis')setSaved(false);setConfirm(false)}
 function applyImportedAppearance(config:UiProduct,fromSelectedPosition=false){
  if(!ready||busy||id!=='orbis'||!eligible||!editable||selectedProduct&&selectedProduct!==id)return false;
  try{if(hasElementOverrides(config)||hasElementOverrides(draftRef.current.orbis)&&!elementReady)return false;if(hasExtendedPositionUiOptions(config)&&(!fromSelectedPosition||editorMode!=='arrange'||!extendedReady))return false;if(!PREVIEW&&(!UI_POSITION_READY&&Object.hasOwn(config,"sidebarToggleOffset")||!UI_ARRANGE_READY&&(Object.hasOwn(config,"dashboardSectionOrder")||Object.hasOwn(config,"dashboardActivityOrder"))))return false;const checked=mergeImportedAppearance(draftRef.current.orbis,config,capabilities);if(JSON.stringify(checked)===JSON.stringify(draftRef.current.orbis))return true;setPrevious({...draftRef.current.orbis});draftRef.current={...draftRef.current,orbis:checked};setDraft(cur=>({...cur,orbis:checked}));setView('draft');setBridgeApplied(false);setArrangeApplied(false);setSaved(false);setConfirm(false);setMessage('Changes added to the shared draft. Wait for the real app to confirm, then save and review.');return true}catch{return false}
 }
 function applyElementOverride(layerKey:string,property:ElementOverrideProperty,value:string){
  if(!ready||busy||id!=='orbis'||!eligible||editorMode!=='arrange'||!elementReady||!arrangeApplied||view!=='draft'||selectedProduct&&selectedProduct!==id)return false;
  try{const current=draftRef.current.orbis;const previousMap=current.elementOverrides?.[property]??{};const propertyMap={...previousMap};if(value==='')delete propertyMap[layerKey];else propertyMap[layerKey]=value;const elements=validateElementOverrides({...current.elementOverrides,[property]:propertyMap});const checked=validateUiProduct({...withoutElementOverrides(current),...(Object.keys(elements).length?{elementOverrides:elements}:{})});if(JSON.stringify(checked)===JSON.stringify(current))return true;setPrevious({...current});draftRef.current={...draftRef.current,orbis:checked};setDraft(cur=>({...cur,orbis:checked}));setBridgeApplied(false);setArrangeApplied(false);setSaved(false);setConfirm(false);setMessage('Selected layer updated. Wait for the actual app to confirm before saving.');return true}catch{return false}
 }
 function update(field:UiField,value:string){if(!capabilities?.[field]||(value!==''&&!capabilities[field].includes(value))||(shown[field]||'')===value)return;const next={...active};if(value==='')delete next[field];else Object.assign(next,{[field]:value});replaceConfig(next)}
 function undo(){if(previous===null)return;replaceConfig(previous,false);setPrevious(null)}
 function reset(){if(!Object.keys(shown).length)return;replaceConfig({})}
 const selectProduct=useCallback((key:UiProductId,notify=true)=>{if(key===id&&view==='draft')return;setBridgeApplied(false);setArrangeApplied(false);setDesignExtended(false);setArrangeExtended(false);setDesignElements(false);setArrangeElements(false);setId(key);setView('draft');setConfirm(false);setQuery('');setPrevious(null);setGroup(isRealEmbedEnabled(key)?'Structure':'Connection');setDevice(isMobileDesign(key)?'mobile':viewportDevice());if(notify)onProductChange?.(key);},[id,view,onProductChange]);
 // Start with a legible preview on the current device; explicit device selections still take precedence.
// eslint-disable-next-line react-hooks/set-state-in-effect -- The browser viewport cannot be measured in SSR.
 useEffect(()=>{setDevice(isMobileDesign(selectedProduct??id)?'mobile':viewportDevice())},[selectedProduct,id]);
 // External product selection resets only transient canvas state, not stored drafts.
// eslint-disable-next-line react-hooks/set-state-in-effect -- External product commands must reset transient inspector state without mutating stored drafts.
 useEffect(()=>{if(selectedProduct&&selectedProduct!==id)selectProduct(selectedProduct,false)},[selectedProduct,id,selectProduct]);
 useEffect(()=>{onOwnerStatus?.(ready)},[ready,onOwnerStatus]);
// eslint-disable-next-line react-hooks/set-state-in-effect -- Consume a one-shot external Canvas command exactly once.
 useEffect(()=>{if(!ready||!workspaceActive||editorMode!=='design'||!canvasCommand||lastCanvasCommand.current===canvasCommand.sequence)return;lastCanvasCommand.current=canvasCommand.sequence;const target=canvasCommand.target;if(target==='focus'||target==='wide'||target==='workspace'){setWorkspaceLayout(target);return}setFocusCanvas(false);if(target==='products'){setHideProducts(false);setMobilePane('preview');return}setHideInspector(false);setMobilePane('properties');setGroup(target);setQuery('')},[ready,workspaceActive,editorMode,canvasCommand,setHideProducts,setHideInspector,setWorkspaceLayout]);
// eslint-disable-next-line react-hooks/set-state-in-effect -- Invalidate stale preview acknowledgments and pending confirmation on mode changes.
 useEffect(()=>{if(!workspaceActive||editorMode!=='design')setBridgeApplied(false);if(!workspaceActive||editorMode!=='arrange')setArrangeApplied(false);setConfirm(false);if(editorMode==='arrange')setView('draft')},[workspaceActive,editorMode]);
 function selectView(next:'draft'|'published'){if(next===view||next==='published'&&id!=='orbis')return;setBridgeApplied(false);setView(next);setConfirm(false)}
 async function run(fn:()=>Promise<void>){if(busy)return;setBusy(true);try{await fn()}catch{setSaved(false);setConfirm(false);setMessage('Request could not be verified. Reload before retrying.')}finally{setBusy(false)}}
 async function save(){if(!canWrite)return;await run(async()=>{if(!PREVIEW&&user)await cloud.saveUiDraft(user,base,draft);setSaved(true);setMessage(PREVIEW?'Simulation draft saved for this session.':'Private draft saved. No public UI changed.')})}
 async function publish(){if(!canWrite||!saved||!confirm)return;await run(async()=>{const result=PREVIEW?{schemaVersion:1 as const,revision:base+1,publishedAt:new Date().toISOString(),products:validateCompleteUiProducts(draft)}:await cloud.publishUi(user!,base,draft);setPublished(result);setHistory(PREVIEW?[result,...history].slice(0,8):await cloud.uiHistory(user!));setSaved(false);setConfirm(false);setMessage(PREVIEW?'Simulation revision '+result.revision+' created.':'Published revision '+result.revision+' verified from server.')})}
 const brand=manifest.products[id];
 const filtered=PRODUCT_IDS.filter(key=>manifest.products[key].name.toLowerCase().includes(productQuery.trim().toLowerCase()));
 const identityUrl='/admin/brand?product='+id;
 const openIdentity=(event:MouseEvent<HTMLAnchorElement>)=>{if(onOpenIdentity){event.preventDefault();onOpenIdentity()}};
 const isConnected=isRealEmbedEnabled;
 const connectedCount=PRODUCT_IDS.filter(isConnected).length;
 const sections=['Presets',...GROUPS.map(g=>g.label),'Connection'] as const;
 const atomLocalCandidate=id==='atom'&&!PREVIEW&&NATIVE_DESIGN_CLOUD_ENABLED&&!!user&&verified;
 const viewLabel=id==='orbis'?'Real app preview':isNativeDesign(id)?'Native runtime not connected':id==='lumen'?'Website preview only':'Temporary preview only';
 if(authPending&&!ready)return <section className="studio-reload-loader" aria-label="Opening Anithix Studio" aria-busy="true">
  <div className="studio-reload-center"><div className="studio-reload-mark" aria-hidden="true">
   <StudioFoldMark size={100} animated/>
   <span className="studio-reveal-activity"/>
  </div><div className="studio-reload-wordmark">ANITHIX <span>STUDIO</span></div><p role="status" aria-live="polite">{authStage}</p></div>
 </section>;
 if(authFailure&&!ready)return <section className="studio-reload-loader studio-reload-error" aria-label="Studio access not verified"><div className="studio-reload-center"><StudioFoldMark size={64}/><h1>Studio is locked</h1><p role="alert">{message}</p><div className="studio-reload-actions"><Button type="button" onClick={()=>window.location.reload()}>Try again</Button>{user&&<Button type="button" variant="outline" disabled={busy} onClick={()=>run(auth.signOutBrand)}>Sign out</Button>}</div></div></section>;
 if(!ready)return <section className="studio-entrance entrance-editorial" aria-label="Private Studio sign in">
  <div className="editorial-art" aria-hidden="true">
   <NativeImage src="/studio/entrance-sculpture.webp" alt="" width={1120} height={1400} fetchPriority="high" className="editorial-image"/>
   <div className="editorial-art-top"><span>ANITHIX STUDIO</span><span>01 / FORM</span></div>
   <div className="editorial-caption"><span>THE DESIGN WORKSPACE</span><strong>Bring every product<br/> into focus.</strong><p>One place to shape what you build.</p></div>
  </div>
  <div className="editorial-form-area">
   <div className="editorial-form">
    <div className="editorial-kicker"><span className="editorial-dot"/><span>PRIVATE WORKSPACE</span></div>
    <h1>Welcome back<span>.</span></h1>
    <p className="editorial-intro">Sign in to manage the design, identity and configuration of your products.</p>
    <div className="editorial-actions">
     {totpChallenge&&!user?<OwnerTotpChallenge challenge={totpChallenge} onDone={()=>setTotpChallenge(null)}/>:busy?<div className="studio-auth-loading" role="status"><span className="studio-fold-auth"><StudioFoldMark size={80} animated/><span>Verifying owner access</span></span></div>:!user?<Button type="button" className="editorial-signin" disabled={!UI_CLOUD_ENABLED||!isCloudConfigured()} onClick={()=>run(async()=>setTotpChallenge(await auth.signInBrandGoogle()))}><svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="currentColor"><path d="M21.6 12.2c0-.7-.06-1.4-.18-2H12v3.8h5.38a4.6 4.6 0 0 1-2 3.03v2.5h3.2c1.87-1.72 3.02-4.25 3.02-7.33ZM12 22c2.7 0 4.95-.9 6.6-2.47l-3.2-2.5c-.9.6-2.05.95-3.4.95-2.6 0-4.8-1.76-5.59-4.12H3.1v2.57A10 10 0 0 0 12 22Zm-5.6-8.14A6.03 6.03 0 0 1 6 12c0-.65.12-1.28.33-1.86V7.57H3.1a10 10 0 0 0 0 8.86l3.3-2.57ZM12 6c1.48 0 2.8.5 3.85 1.5l2.88-2.88A9.64 9.64 0 0 0 12 2a10 10 0 0 0-8.9 5.57l3.3 2.57C7.2 7.76 9.4 6 12 6Z"/></svg><span>Continue with Google</span><ChevronRight size={18}/></Button>:<Button type="button" variant="outline" className="editorial-signin" onClick={()=>run(auth.signOutBrand)}><LogOut size={18}/><span>Sign out</span><ChevronRight size={18}/></Button>}
     <p className="editorial-auth-status" role="status">{message}</p>
    </div>
    <div className="editorial-security"><LockKeyhole size={16}/><span>Access is restricted to the provisioned owner.</span></div>
   </div>
   <footer className="editorial-footer"><span>ANITHIX STUDIO</span><span>DESIGN · IDENTITY · SYSTEMS</span></footer>
  </div>
 </section>;
 const runtime=PRODUCT_RUNTIME[id];
 if(isNonWebCanvas(id)){
  const RuntimeIcon=runtime.kind==='Native mobile'?Smartphone:runtime.kind==='Native desktop'?Monitor:Layers;
  return <div className="native-workspace-canvas" data-product-kind={runtime.kind} data-product={id}>
   {!PREVIEW&&user&&signOutHost&&createPortal(<Button variant="ghost" size="studio" type="button" className="workspace-signout" title="Sign out" aria-label="Sign out" disabled={busy||signOutDisabled} onClick={()=>run(auth.signOutBrand)}><LogOut size={17}/><span>Sign out</span></Button>,signOutHost)}
   <header className="native-workspace-header"><RuntimeIcon size={24}/><div><span>{runtime.kind}</span><h1>{brand.name} Canvas</h1></div><div className="native-workspace-actions">
    {id==='atom'&&process.env.NODE_ENV==='development'&&process.env.NEXT_PUBLIC_ANITHIX_ATOM_RUNTIME_LOCAL==='1'&&<Button variant='outline' size='studio' aria-pressed={nativeCompose} onClick={()=>setNativeCompose(v=>!v)}>{nativeCompose?'Back to native Canvas':'Compose native screen · local'}</Button>}{id==='atom'&&<Button variant='outline' size='studio' aria-expanded={nativeEditorOpen} aria-controls='native-screen-controls' onClick={()=>setNativeEditorOpen(v=>!v)}><SlidersHorizontal size={16}/> {nativeEditorOpen?'Hide screen controls':'Screen controls'}</Button>}{runtime.kind!=='Backend prototype'&&(onOpenDesignSystem?<Button variant="outline" size="studio" onClick={onOpenDesignSystem}><Layers size={16}/> Theme &amp; tokens</Button>:<Link href={'/admin/ui?tab=design&product='+id} className="native-workspace-link"><Layers size={16}/> Theme &amp; tokens</Link>)}
    {!onProductChange&&<StudioSelect label="Select product" value={id} onValueChange={v=>selectProduct(v as UiProductId)} options={PRODUCT_IDS.map(key=>({value:key,label:manifest.products[key].name}))}/>}
    {signOutHost===undefined&&!PREVIEW&&user&&<Button variant="ghost" size="studio" aria-label="Sign out" onClick={()=>run(auth.signOutBrand)}><LogOut size={18}/></Button>}
   </div></header>
   <CanvasRuntimePanel key={id} product={id} name={brand.name} enabled={false} acknowledged={false} fieldCount={0} onExisting={id==='atom'?()=>{setNativeCompose(false);setNativeEditorOpen(true)}:undefined} onCompose={id==='atom'&&process.env.NODE_ENV==='development'&&process.env.NEXT_PUBLIC_ANITHIX_ATOM_RUNTIME_LOCAL==='1'?()=>setNativeCompose(true):undefined}/>
   {id==='atom'&&nativeCompose&&process.env.NODE_ENV==='development'&&process.env.NEXT_PUBLIC_ANITHIX_ATOM_RUNTIME_LOCAL==='1'?<><p className='native-screen-note'>Native screen concept · local export only. No private runtime publication or account access.</p><NativeConceptBuilder product='atom'/></>:<div className='native-workspace-main' data-controls-open={id==='atom'&&nativeEditorOpen}><div className='native-runtime-stage'>{atomLocalCandidate&&user?<HostedAtomCanvas user={user}/>:<div className='native-workspace-pending'><StudioConnections id={id} enabled={false} applied={false} fieldCount={0}/></div>}</div>{id==='atom'&&<aside id='native-screen-controls' className='native-screen-controls' hidden={!nativeEditorOpen} aria-label='Atom screen controls'><p className='native-screen-note'>Configure registered screens, elements and actions here. Choose synthetic QA for six local geometry controls, or the private live app to inspect actual published configuration and real account data. Local drafts never modify the real account.</p><NativeGeometryPanel appearance={ATOM_NATIVE_SPECIMEN_APPEARANCE} embedded /></aside>}</div>}
  </div>;
 }
 const unified=!!onEditorModeChange;
 const layoutPreset=focusCanvas||(hideProducts&&hideInspector)?'focus':hideProducts&&!hideInspector?'wide':!hideProducts&&!hideInspector?'workspace':'custom';

 const review=confirm?<div className="ui-review" role="alert"><strong>{PREVIEW?'Create simulation':'Publish UI'} revision {base+1}?</strong><p>Only the saved Orbis UI settings are published. Other products, identity, accounts and data stay unchanged.</p><Button variant="outline" size="studio" className="brand-secondary" onClick={()=>setConfirm(false)}>Cancel</Button><Button variant="default" size="studio" className="brand-primary" disabled={!canWrite||!saved} onClick={publish}>Confirm</Button></div>:null;
 const modes=[{id:'design' as const,label:'Design',description:'Appearance & preview',Icon:Palette},{id:'arrange' as const,label:'Arrange',description:'Real layout & placement',Icon:LayoutGrid},{id:'compose' as const,label:'Compose',description:'New screen concept',Icon:Box}];
 return <div className={unified?'unified-canvas':'standalone-canvas'} data-editor-mode={editorMode}>
 {!PREVIEW&&user&&signOutHost&&createPortal(<Button variant="ghost" size="studio" type="button" className="workspace-signout" title="Sign out" aria-label="Sign out" disabled={busy||signOutDisabled} onClick={()=>run(auth.signOutBrand)}><LogOut size={17}/><span>Sign out</span></Button>,signOutHost)}
 {unified&&<div className="uc-toolbar"><div className="uc-heading"><span>PRODUCT EDITOR</span><h1>Canvas</h1><p>{brand.name} · one workspace</p></div><div className="uc-modes" role="group" aria-label="Canvas editor mode">{modes.map(({id:mode,label,description,Icon})=><Button type="button" key={mode} variant="ghost" size="studio" aria-pressed={editorMode===mode} onClick={()=>onEditorModeChange?.(mode)}><Icon size={18}/><span><b>{label}</b><small>{description}</small></span></Button>)}{onOpenDesignSystem&&<Button type="button" variant="ghost" size="studio" onClick={onOpenDesignSystem}><Layers size={18}/><span><b>Theme &amp; tokens</b><small>Foundation styling</small></span></Button>}</div><div className="uc-stage" role="status" aria-label="Canvas progress">{editorMode==='compose'?<><span data-active="true">Concept</span><i/><span>Export JSON</span></>:editorMode==='arrange'&&!(id==='orbis'&&connected)?<span data-active="true">Arrangement unavailable</span>:<><span data-active={!saved}>{saved&&<CheckCircle2 size={14}/>} {saved?'Draft saved':'Draft'}</span><i/><span data-active={previewApplied}>Preview</span><i/><span data-active={confirm}>{eligible?'Publish':'Preview only'}</span></>}</div></div>}
 <CanvasRuntimePanel key={id} product={id} name={brand.name} enabled={connected} acknowledged={previewApplied} fieldCount={fieldCount} onExisting={unified&&id==='orbis'?()=>onEditorModeChange?.('arrange'):undefined} onCompose={unified?()=>onEditorModeChange?.('compose'):undefined}/>
 <div className="uc-design-body" hidden={editorMode!=='design'}><div className="ui-console ui-studio-v2 ui-reference-ready">
 <header className="reference-top">
   <Link className="reference-brand" href="/admin/ui" aria-label="Anithix Studio home"><span className="reference-logo"><Layers size={22}/></span><span><b>ANITHIX</b><small>STUDIO</small></span></Link>
   <div className="reference-breadcrumb"><span>Workspace</span><ChevronRight size={14}/><span>Products</span><ChevronRight size={14}/><strong>{brand.name}</strong></div>
   <div className="reference-actions">
   <span className="reference-sync" title={message}><span className="reference-dot"/>{PREVIEW?'Local review':base?'Revision v'+base:'No revision'}</span>
   {!unified&&<div className="studio-workspace-layout" role="group" aria-label="Canvas workspace layout">{([{id:'workspace',name:'Workspace',label:'Full workspace',Icon:Columns3},{id:'wide',name:'Wide',label:'Wide canvas',Icon:PanelRight},{id:'focus',name:'Focus',label:'Focus preview',Icon:ScanLine}] as const).map(({id,name,label,Icon})=><Button key={id} variant="ghost" size="studio" type="button" aria-label={label} title={label} aria-pressed={layoutPreset===id} onClick={()=>setWorkspaceLayout(id)}><Icon size={15}/><span>{name}</span></Button>)}</div>}
   <Button variant="outline" size="studio" className="brand-secondary reference-action" disabled={busy||view==='published'||!editable||!Object.keys(shown).length} onClick={reset}><RotateCcw size={15}/> Reset</Button>
   <Button variant="outline" size="studio" className="brand-secondary reference-action studio-undo" aria-label="Undo last change" disabled={!previous||busy||view==='published'||!editable} onClick={undo}><Undo2 size={15}/> Undo</Button>
   <Button variant="outline" size="studio" className="brand-secondary reference-action" onClick={()=>setHistoryOpen(v=>!v)} aria-expanded={historyOpen} aria-controls="studio-history"><History size={15}/> History</Button>
   <Button variant="outline" size="studio" className="brand-secondary reference-action" disabled={!canWrite} onClick={save}><Save size={15}/> Save draft</Button>
   <Button variant="default" size="studio" className="brand-primary reference-publish" disabled={!canWrite||!saved} onClick={()=>setConfirm(true)}><Send size={15}/> Review &amp; publish</Button>
   {!unified&&(onOpenIdentity?<Button variant="ghost" size="studio" type="button" className="reference-icon" aria-label="Identity and branding" title="Identity and branding" onClick={onOpenIdentity}><Palette size={18}/></Button>:<Link className="reference-icon" href={identityUrl} onClick={openIdentity} aria-label="Identity and branding" title="Identity and branding"><Palette size={18}/></Link>)}
   {signOutHost===undefined&&!PREVIEW&&user&&<Button variant="ghost" size="studio" className="reference-icon" title="Sign out" aria-label="Sign out" disabled={busy} onClick={()=>run(auth.signOutBrand)}><LogOut size={18}/></Button>}
   </div>
 </header>
 {editorMode==='design'&&review}
 <div className="reference-mobile-toolbar">{!unified&&<label><span>Product</span><StudioSelect label="Select product" value={id} onValueChange={v=>selectProduct(v as UiProductId)} options={PRODUCT_IDS.map(key=>({value:key,label:manifest.products[key].name}))}/></label>}<div className="ui-mobile-pane-switch" aria-label="Mobile view"><Button variant="ghost" size="studio" aria-pressed={mobilePane==='preview'} onClick={()=>setMobilePane('preview')}><Monitor size={16}/> Preview</Button><Button variant="ghost" size="studio" aria-pressed={mobilePane==='properties'} onClick={()=>setMobilePane('properties')}><SlidersHorizontal size={16}/> Inspector</Button></div></div>
 <div className="ui-workbench reference-workbench" data-mobile-pane={mobilePane} data-focus-canvas={focusCanvas} data-products-collapsed={unified||hideProducts} data-inspector-collapsed={unified?false:hideInspector} data-single-selector={unified}>
 {!unified&&<aside id="studio-design-products" className="ui-product-tree"><div className="reference-sidebar-title"><h1>Products</h1><span>{connectedCount}/{PRODUCT_IDS.length} previews</span></div>
 <label className="reference-search"><Search size={16}/><Input aria-label="Search products" placeholder="Search products" value={productQuery} onChange={e=>setProductQuery(e.target.value)}/>{productQuery&&<Button variant="ghost" size="studio" aria-label="Clear product search" onClick={()=>setProductQuery('')}><X size={14}/></Button>}</label>
 <div className="reference-legend"><span><i className="reference-dot"/> Connected</span><span><i/> Preview only</span></div>
 <div className="ui-product-picker" role="group" aria-label="Product to configure" tabIndex={0}>{filtered.map(key=><Button variant="ghost" size="studio" key={key} aria-pressed={key===id} onClick={()=>selectProduct(key)} style={{'--product-accent':manifest.products[key].theme.primary} as CSSProperties}><StudioProjectIcon id={key} brand={manifest.products[key]}/><span><b>{manifest.products[key].name}</b><small>{PRODUCT_RUNTIME[key].kind}</small></span><small className={'reference-product-badge '+(isConnected(key)?'connected':'')}>{isConnected(key)?(key==='orbis'?'LINKED':'REVIEW'):'PENDING'}</small></Button>)}</div>{!filtered.length&&<p className="reference-empty">No matching products.</p>}
 <div className="studio-connection-summary"><div><span>Enabled previews</span><b>{connectedCount} / {PRODUCT_IDS.length}</b></div><div className="studio-link-progress" role="progressbar" aria-label="Enabled preview connections" aria-valuemin={0} aria-valuemax={PRODUCT_IDS.length} aria-valuenow={connectedCount}><i style={{width:(connectedCount/PRODUCT_IDS.length*100)+'%'}}/></div><p>{ORBIS_EMBED_READY&&ORBIS_READY?1:0} live publication adapter. Others require verification.</p><Button variant="outline" size="studio" className="brand-secondary" onClick={()=>{setGroup('Connection');setMobilePane('properties');setFocusCanvas(false);setHideInspector(false)}}><Link2 size={14}/> Inspect connection</Button></div>
 <div className="reference-sidebar-foot"><LockKeyhole size={15}/><span>Private workspace<br/><small>Owner-only configuration</small></span><ShieldCheck size={17}/></div></aside>}
 <section className="ui-canvas">
 <div className="reference-canvas-toolbar">
 <div className="reference-canvas-product"><i style={{background:brand.theme.primary}}/><strong>{brand.name}</strong></div>
 <div className="ui-toggle ui-device-switch" aria-label="Preview device">{([['desktop',Monitor],['tablet',Tablet],['mobile',Smartphone]] as const).map(([key,Icon])=><Button variant="ghost" size="studio" key={key} aria-label={human(key)} title={human(key)} aria-pressed={device===key} disabled={isMobileDesign(id)&&key!=='mobile'} onClick={()=>setDevice(key)}><Icon size={15}/><span>{human(key)}</span></Button>)}</div>
 <div className="reference-versionbar"><div className="ui-toggle" aria-label="Preview version"><Button variant="ghost" size="studio" aria-pressed={view==='draft'} onClick={()=>selectView('draft')}>Draft</Button><Button variant="ghost" size="studio" aria-pressed={view==='published'} disabled={id!=='orbis'} onClick={()=>selectView('published')}>Published</Button></div><span>{id!=='orbis'?connected?'Temporary · not publishable':'Connection pending':expandedBlocked?'Expanded options preview only':saved?'Private draft saved':view==='published'?'Published settings':'Draft preview'}</span></div>
 <div className="studio-preview-tool-dock" ref={setPreviewTools}/>
 <div className="studio-canvas-actions">{!unified&&<div className="studio-panel-controls studio-design-panel-controls"><PanelToggle label="Products" side="left" compact className="studio-design-products-toggle" controls="studio-design-products" collapsed={focusCanvas||hideProducts} onToggle={()=>{if(focusCanvas){setFocusCanvas(false);setHideProducts(false);setHideInspector(true)}else setHideProducts(!hideProducts)}}/><PanelToggle label="Inspector" side="right" compact controls="studio-design-inspector" collapsed={focusCanvas||hideInspector} onToggle={()=>{if(focusCanvas){setFocusCanvas(false);setHideProducts(true);setHideInspector(false)}else setHideInspector(!hideInspector)}}/></div>}{!connected&&<span className="reference-live">PENDING</span>}<Button variant="ghost" size="studio" className="reference-icon" title="Reconnect preview" aria-label="Reconnect preview" disabled={!connected} onClick={()=>{setBridgeApplied(false);setPreviewEpoch(v=>v+1)}}><RefreshCw size={15}/></Button><Button variant="ghost" size="studio" className="reference-icon studio-expand-canvas" title={focusCanvas?'Show inspector':'Expand canvas'} aria-label={focusCanvas?'Show inspector':'Expand canvas'} aria-pressed={focusCanvas} onClick={()=>{setMobilePane('preview');setFocusCanvas(v=>!v);setHideInspector(false)}}>{focusCanvas?<Minimize2 size={16}/>:<Maximize2 size={16}/>} {unified&&<span>{focusCanvas?'Edit':'Focus'}</span>}</Button></div>
 </div>
 <div className="ui-canvas-stage">{workspaceActive&&editorMode==='design'&&<RealAppPreview key={id+previewEpoch} id={id} device={device} mode={view} settings={shown} onApplied={setBridgeApplied} onExtendedPositionsReady={setDesignExtended} onElementOverridesReady={setDesignElements} toolsHost={previewTools}/>}</div>
 </section>
 <aside id="studio-design-inspector" className="ui-inspector"><div className="reference-inspector-title"><div className="reference-eyebrow">INSPECTOR</div><h2>{brand.name} Design</h2><p>{eligible?bridgeApplied?'App confirmed · review before publishing':'Linked · awaiting app confirmation':connected?viewLabel:'Connection required'}</p><div className="studio-capability-stats"><span><b>{fieldCount}</b> controls</span><span><b>{variantCount}</b> variants</span><span><b>{Object.keys(shown).length}</b> overrides</span></div></div>
 <label className="reference-search reference-control-search"><Search size={15}/><Input placeholder="Find a control" aria-label="Search configuration controls" value={query} onChange={e=>setQuery(e.target.value)}/></label>
 <div className="ui-property-tabs" aria-label="Property category">{sections.map(label=><Button variant="ghost" size="studio" key={label} disabled={label==='Presets'&&id!=='orbis'} aria-pressed={group===label} onClick={()=>{setGroup(label);setQuery('')}}>{label}</Button>)}</div>
 {!unified&&<details className="studio-identity-disclosure"><summary><span><Palette size={15}/> Product identity</span><ChevronsUpDown size={14}/></summary><div className="reference-identity-summary"><div className="reference-identity-heading">Brand settings <Link href={identityUrl} onClick={openIdentity}>Edit <ChevronRight size={13}/></Link></div><div className="reference-icon-row"><StudioProjectIcon id={id} brand={brand}/><Link className="brand-secondary" href={identityUrl} onClick={openIdentity}><Upload size={15}/> Edit icon &amp; name</Link></div><div className="reference-identity-heading">Accent colour <code>{brand.theme.accent.toUpperCase()}</code></div><div className="reference-swatches">{(['primary','accent','background','surface','foreground','muted'] as const).map(key=><Link key={key} href={identityUrl} onClick={openIdentity} title={key+' '+brand.theme[key]} aria-label={'Edit '+key+' color'} style={{background:brand.theme[key]}}/>)}</div><div className="reference-typography"><span>DISPLAY<strong>{brand.headingFont==='system'?'System sans':'Jersey 15'}</strong></span><span>BODY<strong>System sans</strong></span></div></div></details>}
 {(!connected||group==='Connection')&&<StudioConnections id={id} enabled={connected} applied={bridgeApplied} fieldCount={fieldCount}/>}
 {id==='orbis'&&group==='Connection'&&<p className="ui-adapter-note" role="status">Extended desktop positions: {extendedReady?'5 fields confirmed; select a mounted group in Arrange.':!extendedActivation?'Activation is off for this release.':'Waiting for the connected adapter to advertise support.'} Mobile remains unchanged.</p>}
 {id==='orbis'&&group==='Connection'&&<p className="ui-adapter-note" role="status">Selected layer overrides: {elementReady?'Registered layers confirmed. Open Arrange to edit an actual mounted element.':!elementActivation?'Activation is off for this release.':'Waiting for the actual adapter to confirm this registry.'} Desktop styling only; app data, permissions and responsive defaults remain protected.</p>}
 {id!=='orbis'&&connected&&<p className="ui-adapter-note">Temporary appearance preview only. Publication stays locked until the actual adapter and central rules are verified.</p>}
 {group==='Presets'&&id==='orbis'&&!query.trim()&&<StudioPresets value={shown} disabled={busy||view==='published'||!eligible||!PREVIEW&&!EXPANDED_UI_READY} onSelect={config=>replaceConfig({...active,...config})}/>}
 {eligible&&!bridgeApplied&&<p className="ui-adapter-note">Save and publish unlock after the actual app confirms this view.</p>}
 {connected&&GROUPS.filter(g=>query.trim()||group===g.label).map(g=>{const fields=g.fields.filter(k=>!!capabilities?.[k]&&(FIELD_LABEL[k].toLowerCase().includes(query.toLowerCase())||(capabilities?.[k]||[]).some(v=>v.includes(query.toLowerCase()))));return fields.length>0&&<fieldset key={g.label} disabled={busy||view==='published'||!editable}><legend>{g.label} <small>{fields.filter(k=>shown[k]).length}/{fields.length} configured</small></legend>{fields.map(k=><VariantGallery key={id+'-'+k} field={k} label={FIELD_LABEL[k]} value={shown[k]||''} onChange={v=>update(k,v)} disabled={busy||view==='published'||!editable} options={capabilities?.[k]} expandedReady={id!=='orbis'||PREVIEW||EXPANDED_UI_READY} scope={id==='orbis'?FIELD_SCOPE[k]:undefined} format={human}/>)} </fieldset>})}
 {!unified&&connected&&group!=='Connection'&&<Button variant="outline" size="studio" className="brand-secondary studio-capability-link" onClick={()=>setGroup('Connection')}><Link2 size={14}/> Connection & capabilities <ChevronRight size={14}/></Button>}
 </aside></div>
 <footer className="reference-footer"><span className="reference-footer-status" role="status"><i className="reference-dot"/>{message}</span></footer>
 {historyOpen&&<section className="ui-history reference-history" id="studio-history" aria-label="Revision history"><div className="ui-history-title"><h2><History size={19}/> Revision history</h2><Button variant="ghost" size="studio" className="reference-icon" aria-label="Close history" onClick={()=>setHistoryOpen(false)}><X size={18}/></Button></div>{history.length===0&&<p>No published revision. Product defaults remain active.</p>}{history.map(v=><div className="ui-history-row" key={v.revision}><b>Revision {v.revision}</b><span>{new Date(v.publishedAt).toLocaleString()}</span><Button variant="outline" size="studio" className="brand-secondary" disabled={busy||!actualWrite||!eligible} onClick={()=>{setBridgeApplied(false);setPreviewEpoch(v=>v+1);setDraft(validateCompleteUiProducts(v.products));setView('draft');setSaved(false);setConfirm(false);setMessage('Revision restored as an unsaved draft. Publish as a new revision to apply.');setHistoryOpen(false)}}>Restore as draft</Button></div>)}</section>}
 </div></div>
 {unified&&(layoutVisited||editorMode!=='design')&&<RealLayoutWorkspace product={id} mode={editorMode} active={workspaceActive} styleDraft={draft.orbis} styleCapabilities={!PREVIEW&&!EXPANDED_UI_READY&&capabilities?Object.fromEntries(Object.entries(capabilities).map(([k,values])=>[k,values.filter(v=>!isExpandedUiOption(k,v))])):capabilities} onApplyAppearance={applyImportedAppearance} onApplyExtendedPosition={config=>applyImportedAppearance(config,true)} onExtendedPositionsReady={setArrangeExtended} onApplyElementOverride={applyElementOverride} onElementOverridesReady={setArrangeElements} onOpenDesign={()=>onEditorModeChange?.('design')} onPreviewReady={setArrangeApplied} orderNeedsReview={orderNeedsReview} busy={busy} canWrite={canWrite} saved={saved} onSave={save} onReview={()=>setConfirm(true)} review={editorMode==='arrange'?review:null} message={message}/>}
 </div>
}
