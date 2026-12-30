'use client';
import {Input} from '@/components/ui/input';
import {Button} from '@/components/ui/button';
import './studio-entrance-editorial.css';
import {StudioSelect} from '@/components/ui/studio-select';
import {useEffect,useState,type CSSProperties,type MouseEvent} from 'react';
import Link from 'next/link';
import type {User} from 'firebase/auth';
import {Monitor,Smartphone,Tablet,Search,Layers,SlidersHorizontal,History,ShieldCheck,ChevronRight,RotateCcw,Save,Send,Palette,X,LogOut,LockKeyhole,Upload,Maximize2,Minimize2,RefreshCw,Link2,Undo2,ChevronsUpDown} from 'lucide-react';
import {PREVIEW} from '@/lib/brand-manifest';
import {isCloudConfigured} from '@/lib/brand-cloud-contract';
import {useBrand} from './BrandProvider';
import {PRODUCT_IDS,UI_ENUMS,hasExpandedUiOptions,hasNextUiOptions,isNextUiOption,validateUiProduct,type UiField,type UiProductId,type UiSnapshot} from '@/lib/ui-contract/ui-consumer.mjs';
import {emptyUiProducts,validateCompleteUiProducts,UI_CLOUD_ENABLED,ORBIS_READY,EXPANDED_UI_READY,NEXT_UI_READY,type CompleteUiProducts} from '@/lib/ui-cloud-contract';
import * as auth from '@/lib/firebase-brand-client';
import * as cloud from '@/lib/firebase-ui-client';
import './ui-console.css';
import './ui-console-polish.css';
import './ui-expanded-recipes.css';
import './studio-reference.css';
import './studio-control-center.css';
import {ProductIcon} from './ProductVisual';
import {RealAppPreview,ORBIS_EMBED_READY,isRealEmbedEnabled,isNativeDesign,isMobileDesign} from './RealAppPreview';
import {getPreviewConnection} from '@/lib/preview-contract/app-bridge.mjs';
import {StudioPresets} from './StudioPresets';
import {StudioConnections,PRODUCT_RUNTIME} from './StudioConnections';
import type {UiProduct} from '@/lib/ui-contract/ui-consumer.mjs';
import {VariantGallery} from './VariantGallery';
import {SignatureLoader} from '@/components/studio-platform/SignatureIcon';

const GROUPS=[{label:'Structure',fields:['navigation','layout','density']},{label:'Surfaces',fields:['radius','cardStyle','modalStyle']},{label:'Controls',fields:['buttonStyle','inputStyle','tabStyle','chipStyle']},{label:'Feedback',fields:['motion','tableStyle','loadingStyle']}] as const;
const FIELD_SCOPE:Record<UiField,string>={navigation:'Eight desktop layouts. Mobile keeps its native drawer.',layout:'Dashboard and post gallery presentation only.',density:'Workspace spacing.',radius:'Card and control corners.',motion:'Decorative motion; OS and brand reduction always win.',cardStyle:'Panels and content tiles.',buttonStyle:'Primary enabled actions only. Destructive and disabled states stay distinct.',inputStyle:'Workspace controls and search.',tabStyle:'Tabs and review sections. Vertical uses the Settings panel on desktop.',chipStyle:'Existing status chips.',modalStyle:'Desktop review dialog or sheet; mobile stays full screen.',tableStyle:'Record-list and calendar rows.',loadingStyle:'Existing loading placeholders.'};
const FIELD_LABEL:Record<UiField,string>={navigation:'Navigation',layout:'Content layout',density:'Spacing density',radius:'Corners',motion:'Motion',cardStyle:'Cards',buttonStyle:'Buttons',inputStyle:'Inputs',tabStyle:'Tabs',chipStyle:'Status chips',modalStyle:'Modal',tableStyle:'Table rows',loadingStyle:'Loading'};
const LABEL:Record<string,string>={'wide-gallery':'Wide gallery','two-column':'Two column','bottom-sheet':'Bottom sheet','left-sheet':'Left sheet',fullscreen:'Full screen',sidebar:'Sidebar',top:'Top menu',main:'Main menu',mega:'Mega menu',rail:'Icon rail',dock:'Bottom dock',split:'Split navigation',compact:'Compact sidebar','line-top':'Top line','split-border':'Split border','media-first':'Media first','list-first':'List first'};
const human=(value:string)=>LABEL[value]||value[0].toUpperCase()+value.slice(1);
function viewportDevice(): 'desktop'|'tablet'|'mobile' {if(typeof window==='undefined')return 'desktop';return window.innerWidth<=560?'mobile':window.innerWidth<=900?'tablet':'desktop';}
export function UiConsole({selectedProduct,onProductChange,onOpenIdentity,onOwnerStatus,workspaceActive=true}:{selectedProduct?:UiProductId;onProductChange?:(id:UiProductId)=>void;onOpenIdentity?:()=>void;onOwnerStatus?:(ready:boolean)=>void;workspaceActive?:boolean}={}){
 const {manifest}=useBrand(),[id,setId]=useState<UiProductId>(selectedProduct||'orbis'),[draft,setDraft]=useState<CompleteUiProducts>(emptyUiProducts),[temporary,setTemporary]=useState<CompleteUiProducts>(emptyUiProducts),[bridgeApplied,setBridgeApplied]=useState(false),[previewEpoch,setPreviewEpoch]=useState(0),[published,setPublished]=useState<UiSnapshot|null>(null),[history,setHistory]=useState<UiSnapshot[]>([]),[user,setUser]=useState<User|null>(null),[verified,setVerified]=useState(false),[busy,setBusy]=useState(!PREVIEW),[saved,setSaved]=useState(false),[confirm,setConfirm]=useState(false),[message,setMessage]=useState(PREVIEW?'Local simulation only. No cloud data is changed.':'Checking owner access…'),[device,setDevice]=useState<'desktop'|'tablet'|'mobile'>('desktop'),[view,setView]=useState<'draft'|'published'>('draft'),[query,setQuery]=useState(''),[group,setGroup]=useState<(typeof GROUPS)[number]['label']|'Presets'|'Connection'>('Structure'),[mobilePane,setMobilePane]=useState<'preview'|'properties'>('preview'),[productQuery,setProductQuery]=useState(''),[historyOpen,setHistoryOpen]=useState(false),[focusCanvas,setFocusCanvas]=useState(false),[previous,setPrevious]=useState<UiProduct|null>(null);
 useEffect(()=>{if(PREVIEW||!UI_CLOUD_ENABLED||!isCloudConfigured()){setBusy(false);return}let disposed=false,seq=0,unsubscribe:(()=>void)|undefined;auth.listenBrandAuth(async u=>{const attempt=++seq;if(disposed)return;setUser(u);setVerified(false);setSaved(false);setConfirm(false);setPublished(null);setHistory([]);setDraft(emptyUiProducts());setTemporary(emptyUiProducts());setPrevious(null);setBridgeApplied(false);if(!u){setBusy(false);setMessage('Sign in with the provisioned owner account.');return}setBusy(true);try{await auth.verifyBrandOwner(u);const [p,d,h]=await Promise.all([cloud.currentUi(),cloud.readUiDraft(u),cloud.uiHistory(u)]);if(disposed||attempt!==seq)return;setPublished(p);setHistory(h);const rev=p?.revision||0;const matches=d?.baseRevision===rev;setDraft(matches&&d?d.products:p?validateCompleteUiProducts(p.products):emptyUiProducts());setSaved(!!matches);setVerified(true);setMessage(d&&!matches?'Newer publication found. Stale draft ignored.':p?'Loaded published UI revision '+p.revision:'No published UI configuration. Products retain their own defaults.');}catch{if(!disposed&&attempt===seq)setMessage('Owner access or UI storage unavailable. No writes enabled.')}finally{if(!disposed&&attempt===seq)setBusy(false)}}).then(fn=>{if(disposed)fn();else unsubscribe=fn}).catch(()=>{if(!disposed){setMessage('UI service could not initialize.');setBusy(false)}});return()=>{disposed=true;++seq;unsubscribe?.()}},[]);
 const ready=PREVIEW||verified,eligible=id==='orbis'&&ORBIS_EMBED_READY&&(PREVIEW||ORBIS_READY),connected=isRealEmbedEnabled(id),editable=eligible||id!=='orbis'&&connected,active=id==='orbis'?draft[id]:temporary[id],allCapabilities=getPreviewConnection(id)?.fields,capabilities=id==='orbis'&&!PREVIEW&&!NEXT_UI_READY?Object.fromEntries(Object.entries(allCapabilities||{}).map(([key,values])=>[key,values.filter(v=>!isNextUiOption(key,v))])) as typeof allCapabilities:allCapabilities,fieldCount=connected?Object.keys(capabilities||{}).length:0,variantCount=connected?Object.values(capabilities||{}).reduce((n,v)=>n+(v?.length||0),0):0;
 const actualWrite=PREVIEW||verified&&ORBIS_READY&&!!user;
 const expandedBlocked=!PREVIEW&&((!EXPANDED_UI_READY&&hasExpandedUiOptions(draft.orbis))||(!NEXT_UI_READY&&hasNextUiOptions(draft.orbis)));
 const canWrite=actualWrite&&!busy&&!expandedBlocked&&eligible&&bridgeApplied&&view==='draft'&&workspaceActive&&(!selectedProduct||selectedProduct===id);
 const base=published?.revision||0,shown=view==='published'?published?.products[id]||{}:active;
 function replaceConfig(config:UiProduct,remember=true){if(busy||view==='published'||!editable)return;const checked=validateUiProduct(config);if(Object.entries(checked).some(([k,v])=>!capabilities?.[k as UiField]?.includes(v)))return; if(remember)setPrevious({...active});setBridgeApplied(false);(id==='orbis'?setDraft:setTemporary)(cur=>({...cur,[id]:checked}));if(id==='orbis')setSaved(false);setConfirm(false)}
 function update(field:UiField,value:string){if(!capabilities?.[field]||(value!==''&&!capabilities[field].includes(value))||(shown[field]||'')===value)return;const next={...active};if(value==='')delete next[field];else Object.assign(next,{[field]:value});replaceConfig(next)}
 function undo(){if(previous===null)return;replaceConfig(previous,false);setPrevious(null)}
 function reset(){if(!Object.keys(shown).length)return;replaceConfig({})}
 function selectProduct(key:UiProductId,notify=true){if(key===id&&view==='draft')return;setBridgeApplied(false);setId(key);setView('draft');setConfirm(false);setQuery('');setPrevious(null);setGroup(isRealEmbedEnabled(key)?'Structure':'Connection');setDevice(isMobileDesign(key)?'mobile':viewportDevice());if(notify)onProductChange?.(key);}
 // Start with a legible preview on the current device; explicit device selections still take precedence.
 useEffect(()=>{setDevice(isMobileDesign(selectedProduct??id)?'mobile':viewportDevice())},[]);
 // External product selection resets only transient canvas state, not stored drafts.
 useEffect(()=>{if(selectedProduct&&selectedProduct!==id)selectProduct(selectedProduct,false)},[selectedProduct]);
 useEffect(()=>{onOwnerStatus?.(ready)},[ready,onOwnerStatus]);
 useEffect(()=>{if(!workspaceActive)setBridgeApplied(false)},[workspaceActive]);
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
 const viewLabel=id==='orbis'?'Real app preview':isNativeDesign(id)?'Native runtime not connected':id==='lumen'?'Website preview only':'Temporary preview only';
 if(!ready)return <section className="studio-entrance entrance-editorial" aria-label="Private Studio sign in">
  <div className="editorial-art" aria-hidden="true">
   <img src="/studio/entrance-sculpture.webp" alt="" width={1120} height={1400} fetchPriority="high" className="editorial-image"/>
   <div className="editorial-art-top"><span>ANITHIX STUDIO</span><span>01 / FORM</span></div>
   <div className="editorial-caption"><span>THE DESIGN WORKSPACE</span><strong>Bring every product<br/> into focus.</strong><p>One place to shape what you build.</p></div>
  </div>
  <div className="editorial-form-area">
   <div className="editorial-form">
    <div className="editorial-kicker"><span className="editorial-dot"/><span>PRIVATE WORKSPACE</span></div>
    <h1>Welcome back<span>.</span></h1>
    <p className="editorial-intro">Sign in to manage the design, identity and configuration of your products.</p>
    <div className="editorial-actions">
     {busy?<div className="studio-auth-loading" role="status"><SignatureLoader id="anithix" label="Verifying owner access"/></div>:!user?<Button type="button" className="editorial-signin" disabled={!UI_CLOUD_ENABLED||!isCloudConfigured()} onClick={()=>run(auth.signInBrandGoogle)}><svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="currentColor"><path d="M21.6 12.2c0-.7-.06-1.4-.18-2H12v3.8h5.38a4.6 4.6 0 0 1-2 3.03v2.5h3.2c1.87-1.72 3.02-4.25 3.02-7.33ZM12 22c2.7 0 4.95-.9 6.6-2.47l-3.2-2.5c-.9.6-2.05.95-3.4.95-2.6 0-4.8-1.76-5.59-4.12H3.1v2.57A10 10 0 0 0 12 22Zm-5.6-8.14A6.03 6.03 0 0 1 6 12c0-.65.12-1.28.33-1.86V7.57H3.1a10 10 0 0 0 0 8.86l3.3-2.57ZM12 6c1.48 0 2.8.5 3.85 1.5l2.88-2.88A9.64 9.64 0 0 0 12 2a10 10 0 0 0-8.9 5.57l3.3 2.57C7.2 7.76 9.4 6 12 6Z"/></svg><span>Continue with Google</span><ChevronRight size={18}/></Button>:<Button type="button" variant="outline" className="editorial-signin" onClick={()=>run(auth.signOutBrand)}><LogOut size={18}/><span>Sign out</span><ChevronRight size={18}/></Button>}
     <p className="editorial-auth-status" role="status">{message}</p>
    </div>
    <div className="editorial-security"><LockKeyhole size={16}/><span>Access is restricted to the provisioned owner.</span></div>
   </div>
   <footer className="editorial-footer"><span>ANITHIX STUDIO</span><span>DESIGN · IDENTITY · SYSTEMS</span></footer>
  </div>
 </section>;
 return <div className="ui-console ui-studio-v2 ui-reference-ready">
 <header className="reference-top">
   <Link className="reference-brand" href="/admin/ui" aria-label="Anithix Studio home"><span className="reference-logo"><Layers size={22}/></span><span><b>ANITHIX</b><small>STUDIO</small></span></Link>
   <div className="reference-breadcrumb"><span>Workspace</span><ChevronRight size={14}/><span>Products</span><ChevronRight size={14}/><strong>{brand.name}</strong></div>
   <div className="reference-actions">
   <span className="reference-sync" title={message}><span className="reference-dot"/>{PREVIEW?'Local review':base?'Revision v'+base:'No revision'}</span>
   <button className="brand-secondary reference-action" disabled={busy||view==='published'||!editable||!Object.keys(shown).length} onClick={reset}><RotateCcw size={15}/> Reset</button>
   <button className="brand-secondary reference-action studio-undo" aria-label="Undo last change" disabled={!previous||busy||view==='published'||!editable} onClick={undo}><Undo2 size={15}/> Undo</button>
   <button className="brand-secondary reference-action" onClick={()=>setHistoryOpen(v=>!v)} aria-expanded={historyOpen} aria-controls="studio-history"><History size={15}/> History</button>
   <button className="brand-secondary reference-action" disabled={!canWrite} onClick={save}><Save size={15}/> Save draft</button>
   <button className="brand-primary reference-publish" disabled={!canWrite||!saved} onClick={()=>setConfirm(true)}><Send size={15}/> Review &amp; publish</button>
   {onOpenIdentity?<button type="button" className="reference-icon" aria-label="Identity and branding" title="Identity and branding" onClick={onOpenIdentity}><Palette size={18}/></button>:<Link className="reference-icon" href={identityUrl} onClick={openIdentity} aria-label="Identity and branding" title="Identity and branding"><Palette size={18}/></Link>}
   {!PREVIEW&&user&&<button className="reference-icon" title="Sign out" aria-label="Sign out" disabled={busy} onClick={()=>run(auth.signOutBrand)}><LogOut size={18}/></button>}
   </div>
 </header>
 {confirm&&<div className="ui-review" role="alert"><strong>{PREVIEW?'Create simulation':'Publish UI'} revision {base+1}?</strong><p>Only Orbis settings enter the published catalog. Other products, identity, accounts and data stay unchanged.</p><button className="brand-secondary" onClick={()=>setConfirm(false)}>Cancel</button><button className="brand-primary" disabled={!canWrite} onClick={publish}>Confirm</button></div>}
 <div className="reference-mobile-toolbar"><label><span>Product</span><StudioSelect label="Select product" value={id} onValueChange={v=>selectProduct(v as UiProductId)} options={PRODUCT_IDS.map(key=>({value:key,label:manifest.products[key].name}))}/></label><div className="ui-mobile-pane-switch" aria-label="Mobile view"><button aria-pressed={mobilePane==='preview'} onClick={()=>setMobilePane('preview')}><Monitor size={16}/> Preview</button><button aria-pressed={mobilePane==='properties'} onClick={()=>setMobilePane('properties')}><SlidersHorizontal size={16}/> Inspector</button></div></div>
 <div className="ui-workbench reference-workbench" data-mobile-pane={mobilePane} data-focus-canvas={focusCanvas}>
 <aside className="ui-product-tree"><div className="reference-sidebar-title"><h1>Products</h1><span>{connectedCount}/{PRODUCT_IDS.length} previews</span></div>
 <label className="reference-search"><Search size={16}/><Input aria-label="Search products" placeholder="Search products" value={productQuery} onChange={e=>setProductQuery(e.target.value)}/>{productQuery&&<button aria-label="Clear product search" onClick={()=>setProductQuery('')}><X size={14}/></button>}</label>
 <div className="reference-legend"><span><i className="reference-dot"/> Connected</span><span><i/> Preview only</span></div>
 <div className="ui-product-picker" aria-label="Product to configure">{filtered.map(key=><button key={key} aria-pressed={key===id} onClick={()=>selectProduct(key)} style={{'--product-accent':manifest.products[key].theme.primary} as CSSProperties}><ProductIcon id={key} brand={manifest.products[key]}/><span><b>{manifest.products[key].name}</b><small>{PRODUCT_RUNTIME[key].kind}</small></span><small className={'reference-product-badge '+(isConnected(key)?'connected':'')}>{isConnected(key)?(key==='orbis'?'LINKED':'REVIEW'):'PENDING'}</small></button>)}</div>{!filtered.length&&<p className="reference-empty">No matching products.</p>}
 <div className="studio-connection-summary"><div><span>Enabled previews</span><b>{connectedCount} / {PRODUCT_IDS.length}</b></div><div className="studio-link-progress" role="progressbar" aria-label="Enabled preview connections" aria-valuemin={0} aria-valuemax={PRODUCT_IDS.length} aria-valuenow={connectedCount}><i style={{width:(connectedCount/PRODUCT_IDS.length*100)+'%'}}/></div><p>{ORBIS_EMBED_READY&&ORBIS_READY?1:0} live publication adapter. Others require verification.</p><button className="brand-secondary" onClick={()=>{setGroup('Connection');setMobilePane('properties');setFocusCanvas(false)}}><Link2 size={14}/> Inspect connection</button></div>
 <div className="reference-sidebar-foot"><LockKeyhole size={15}/><span>Private workspace<br/><small>Owner-only configuration</small></span><ShieldCheck size={17}/></div></aside>
 <section className="ui-canvas">
 <div className="reference-canvas-toolbar">
 <div className="reference-canvas-product"><i style={{background:brand.theme.primary}}/><strong>{brand.name}</strong><small>{base?'v'+base:'Default'}</small></div>
 <div className="ui-toggle ui-device-switch" aria-label="Preview device">{([['desktop',Monitor],['tablet',Tablet],['mobile',Smartphone]] as const).map(([key,Icon])=><button key={key} aria-label={human(key)} title={human(key)} aria-pressed={device===key} disabled={isMobileDesign(id)&&key!=='mobile'} onClick={()=>setDevice(key)}><Icon size={15}/><span>{human(key)}</span></button>)}</div>
 <div className="studio-canvas-actions"><span className={'reference-live '+(bridgeApplied?'connected':'')}>{bridgeApplied?'CONFIRMED':connected?'CONNECTING':'PENDING'}</span><button className="reference-icon" title="Reconnect preview" aria-label="Reconnect preview" disabled={!connected} onClick={()=>{setBridgeApplied(false);setPreviewEpoch(v=>v+1)}}><RefreshCw size={15}/></button><button className="reference-icon studio-expand-canvas" title={focusCanvas?'Show inspector':'Expand canvas'} aria-label={focusCanvas?'Show inspector':'Expand canvas'} aria-pressed={focusCanvas} onClick={()=>setFocusCanvas(v=>!v)}>{focusCanvas?<Minimize2 size={16}/>:<Maximize2 size={16}/>}</button></div>
 </div>
 <div className="reference-versionbar"><div className="ui-toggle" aria-label="Preview version"><button aria-pressed={view==='draft'} onClick={()=>selectView('draft')}>Draft</button><button aria-pressed={view==='published'} disabled={id!=='orbis'} onClick={()=>selectView('published')}>Published</button></div><span>{id!=='orbis'?connected?'Temporary · not publishable':'Connection pending':expandedBlocked?'Expanded options preview only':saved?'Private draft saved':view==='published'?'Published settings':'Draft preview'}</span></div>
 <div className="ui-canvas-stage">{workspaceActive&&<RealAppPreview key={id+previewEpoch} id={id} device={device} mode={view} settings={shown} onApplied={setBridgeApplied}/>}</div>
 <div className="ui-canvas-foot"><span><span className={'ui-preview-dot '+(bridgeApplied?'confirmed':'unconfirmed')}/> {bridgeApplied?(id==='orbis'?'App confirmed':'Preview confirmed'):connected?'Awaiting confirmation':'Not connected'}</span><span>No account data transferred</span></div>
 </section>
 <aside className="ui-inspector"><div className="reference-inspector-title"><div className="reference-eyebrow">INSPECTOR</div><h2>{brand.name} Design</h2><p>{eligible?bridgeApplied?'App confirmed · review before publishing':'Linked · awaiting app confirmation':connected?viewLabel:'Connection required'}</p><div className="studio-capability-stats"><span><b>{fieldCount}</b> controls</span><span><b>{variantCount}</b> variants</span><span><b>{Object.keys(shown).length}</b> overrides</span></div></div>
 <label className="reference-search reference-control-search"><Search size={15}/><Input placeholder="Find a control" aria-label="Search configuration controls" value={query} onChange={e=>setQuery(e.target.value)}/></label>
 <div className="ui-property-tabs" aria-label="Property category">{sections.map(label=><button key={label} disabled={label==='Presets'&&id!=='orbis'} aria-pressed={group===label} onClick={()=>{setGroup(label);setQuery('')}}>{label}</button>)}</div>
 <details className="studio-identity-disclosure"><summary><span><Palette size={15}/> Product identity</span><ChevronsUpDown size={14}/></summary><div className="reference-identity-summary"><div className="reference-identity-heading">Brand settings <Link href={identityUrl} onClick={openIdentity}>Edit <ChevronRight size={13}/></Link></div><div className="reference-icon-row"><ProductIcon id={id} brand={brand}/><Link className="brand-secondary" href={identityUrl} onClick={openIdentity}><Upload size={15}/> Edit icon &amp; name</Link></div><div className="reference-identity-heading">Accent colour <code>{brand.theme.accent.toUpperCase()}</code></div><div className="reference-swatches">{(['primary','accent','background','surface','foreground','muted'] as const).map(key=><Link key={key} href={identityUrl} onClick={openIdentity} title={key+' '+brand.theme[key]} aria-label={'Edit '+key+' color'} style={{background:brand.theme[key]}}/>)}</div><div className="reference-typography"><span>DISPLAY<strong>{brand.headingFont==='system'?'System sans':'Jersey 15'}</strong></span><span>BODY<strong>System sans</strong></span></div></div></details>
 {(!connected||group==='Connection')&&<StudioConnections id={id} enabled={connected} applied={bridgeApplied} fieldCount={fieldCount}/>}
 {id!=='orbis'&&connected&&<p className="ui-adapter-note">Temporary appearance preview only. Publication stays locked until the actual adapter and central rules are verified.</p>}
 {group==='Presets'&&id==='orbis'&&!query.trim()&&<StudioPresets value={shown} disabled={busy||view==='published'||!eligible||!PREVIEW&&!EXPANDED_UI_READY} onSelect={replaceConfig}/>}
 {eligible&&!bridgeApplied&&<p className="ui-adapter-note">Save and publish unlock after the actual app confirms this view.</p>}
 {connected&&GROUPS.filter(g=>query.trim()||group===g.label).map(g=>{const fields=g.fields.filter(k=>!!capabilities?.[k]&&(FIELD_LABEL[k].toLowerCase().includes(query.toLowerCase())||(capabilities?.[k]||[]).some(v=>v.includes(query.toLowerCase()))));return fields.length>0&&<fieldset key={g.label} disabled={busy||view==='published'||!editable}><legend>{g.label} <small>{fields.filter(k=>shown[k]).length}/{fields.length} configured</small></legend>{fields.map(k=><VariantGallery key={id+'-'+k} field={k} label={FIELD_LABEL[k]} value={shown[k]||''} onChange={v=>update(k,v)} disabled={busy||view==='published'||!editable} options={capabilities?.[k]} expandedReady={id!=='orbis'||PREVIEW||EXPANDED_UI_READY} scope={id==='orbis'?FIELD_SCOPE[k]:undefined} format={human}/>)} </fieldset>})}
 {connected&&group!=='Connection'&&<button className="brand-secondary studio-capability-link" onClick={()=>setGroup('Connection')}><Link2 size={14}/> Connection & capabilities <ChevronRight size={14}/></button>}
 </aside></div>
 <footer className="reference-footer"><span className="reference-footer-status" role="status"><i className="reference-dot"/>{message}</span><span>{human(device)} · {device==='desktop'?1280:device==='tablet'?768:390}px viewport</span><span>Private · {PREVIEW?'Simulation':verified?'Owner verified':'Not verified'}</span></footer>
 {historyOpen&&<section className="ui-history reference-history" id="studio-history" aria-label="Revision history"><div className="ui-history-title"><h2><History size={19}/> Revision history</h2><button className="reference-icon" aria-label="Close history" onClick={()=>setHistoryOpen(false)}><X size={18}/></button></div>{history.length===0&&<p>No published revision. Product defaults remain active.</p>}{history.map(v=><div className="ui-history-row" key={v.revision}><b>Revision {v.revision}</b><span>{new Date(v.publishedAt).toLocaleString()}</span><button className="brand-secondary" disabled={busy||!actualWrite||!eligible} onClick={()=>{setBridgeApplied(false);setPreviewEpoch(v=>v+1);setDraft(validateCompleteUiProducts(v.products));setView('draft');setSaved(false);setConfirm(false);setMessage('Revision restored as an unsaved draft. Publish as a new revision to apply.');setHistoryOpen(false)}}>Restore as draft</button></div>)}</section>}
 </div>
}
