'use client';
import {useEffect,useState} from 'react';
import {ArrowUpRight,Box,Check,ChevronRight,Layers,MonitorSmartphone,Search,Smartphone,RotateCcw,ShieldCheck,SlidersHorizontal,Square,Grid2X2,FilePenLine,PanelBottom,ScanLine,Play,Lightbulb,UserRound,Download} from 'lucide-react';
import {useBrand} from '@/components/brand/BrandProvider';
import {Button} from '@/components/ui/button';
import {PRODUCT_RUNTIME} from '@/components/brand/StudioConnections';
import {NativeCollectionSpecimen,type CollectionPreviewScreen} from './NativeCollectionSpecimen';
import {ATOM_NATIVE_SPECIMEN_APPEARANCE} from '@/lib/design-contract/atom-native-appearance';
import {NATIVE_DEFAULT_PRODUCTS,NATIVE_NAV_STYLES,NATIVE_CARD_SHAPES,NATIVE_PROJECT_MOSAIC_STYLES,NATIVE_LOGIN_STYLES,NATIVE_LOGIN_TONES,NATIVE_WORKSPACE_STYLES,NATIVE_LAUNCH_STYLES,NATIVE_TUTORIAL_STYLES,NATIVE_DOCK_STYLES,NATIVE_THUMB_SHAPES,validateNativeProduct,validateNativeSnapshot,nativeGeometryValues,type NativeDesignProduct,type NativeGeometry,type NativeTutorialId} from '@/lib/design-contract/native-consumer.mjs';
import {NATIVE_CONTROL_DEFAULTS} from '@/lib/design-contract/native-controls.mjs';
import {NATIVE_ELEMENT_DEFAULTS} from '@/lib/design-contract/native-elements.mjs';
import type {UiProductId} from '@/lib/ui-contract/ui-consumer.mjs';
import './native-component-lab.css';
import {TypographyPlayground} from './StylePlayground';
import {NATIVE_STYLE_RECIPES} from './style-recipes.mjs';

type Variation={id:string;label:string;patch:Partial<NativeDesignProduct>;geometry?:Partial<NativeGeometry>};
type Family={id:string;label:string;description:string;screen:CollectionPreviewScreen;icon:typeof Smartphone;variants:readonly Variation[];tutorial?:NativeTutorialId};
const label=(s:string)=>s.replace(/-/g,' ').replace(/^./,c=>c.toUpperCase());
const options=<T extends keyof NativeDesignProduct,V extends NonNullable<NativeDesignProduct[T]>>(key:T,values:readonly V[]):Variation[]=>values.map(v=>({id:String(v),label:label(String(v)),patch:{[key]:v}}));
const base=validateNativeProduct({...NATIVE_DEFAULT_PRODUCTS.atom,controlLayout:NATIVE_CONTROL_DEFAULTS,elementLayout:NATIVE_ELEMENT_DEFAULTS});
const families:readonly Family[]=[
 {id:'navigation',label:'Bottom navigation',description:'Native dock, selected states and accessible navigation. No desktop menus.',screen:'Workspace',icon:PanelBottom,variants:options('navStyle',NATIVE_NAV_STYLES)},
 {id:'style-recipes',label:'Complete style recipes',description:'Mix mobile shape, geometry and motion using verified native values.',screen:'Workspace',icon:Layers,variants:NATIVE_STYLE_RECIPES.map(r=>({id:r.id,label:r.label,patch:r.patch,geometry:r.geometry}))},
 {id:'surface',label:'Cards & surfaces',description:'Bounded card silhouettes, thumbnail shapes and inset geometry.',screen:'Projects',icon:Square,variants:options('cardShape',NATIVE_CARD_SHAPES)},
 {id:'gallery',label:'Project gallery',description:'Sculptural product imagery and project mosaic layouts.',screen:'Projects',icon:Grid2X2,variants:options('projectMosaicStyle',NATIVE_PROJECT_MOSAIC_STYLES)},
 {id:'fields',label:'Buttons & fields',description:'Native touch controls and safe field/button corner treatments.',screen:'Upload',icon:FilePenLine,variants:[{id:'soft',label:'Soft pill',patch:{},geometry:{buttonRadiusPx:28,fieldRadiusPx:16}},{id:'compact',label:'Compact',patch:{},geometry:{buttonRadiusPx:12,fieldRadiusPx:10}},{id:'square',label:'Squared',patch:{},geometry:{buttonRadiusPx:0,fieldRadiusPx:0}},{id:'round',label:'Fully rounded',patch:{},geometry:{buttonRadiusPx:48,fieldRadiusPx:32}},{id:'outline-corner',label:'Precise corner',patch:{},geometry:{buttonRadiusPx:6,fieldRadiusPx:8}},{id:'gentle',label:'Soft rectangle',patch:{},geometry:{buttonRadiusPx:20,fieldRadiusPx:20}}]},
 {id:'workspace',label:'Workspace cards',description:'Portfolio overview and mapped native sections.',screen:'Workspace',icon:Layers,variants:options('workspaceStyle',NATIVE_WORKSPACE_STYLES)},
 {id:'cover',label:'Product thumbnails',description:'Native artwork thumbnail silhouettes; original app icons remain separate.',screen:'Projects',icon:ScanLine,variants:options('thumbShape',NATIVE_THUMB_SHAPES)},
 {id:'login',label:'Login & identity',description:'App-first welcome and Google sign-in presentation. Authentication remains native.',screen:'Login',icon:UserRound,variants:[...options('loginStyle',NATIVE_LOGIN_STYLES),...options('loginTone',NATIVE_LOGIN_TONES)]},
 {id:'dock',label:'Dock materials',description:'Frosted and standard native navigation surfaces.',screen:'Home',icon:Box,variants:options('dockStyle',NATIVE_DOCK_STYLES)},
 {id:'launch',label:'Launch animation',description:'Precision reveal and workspace verification; no artificial sign-in delay.',screen:'Opening Atom',icon:Play,variants:options('launchStyle',NATIVE_LAUNCH_STYLES)},
 {id:'motion-rhythm',label:'Motion rhythm',description:'Try bounded native durations, including no motion.',screen:'Opening Atom',icon:Play,variants:[0,100,180,260,380].map(ms=>({id:String(ms),label:ms===0?'No motion':ms+' ms',patch:{motionDurationMs:ms}}))},
 {id:'tutorial',label:'Tutorial & feedback',description:'Native coachmarks and guidance tied to registered app anchors.',screen:'Workspace',icon:Lightbulb,tutorial:'projects',variants:options('tutorialStyle',NATIVE_TUTORIAL_STYLES)}
];
const toRecipe=(p:NativeDesignProduct,v:Variation)=>validateNativeProduct({...p,...v.patch,geometry:{...p.geometry,...v.geometry}});
function useNativeBaseline(){
 const [snapshot,setSnapshot]=useState<{product:NativeDesignProduct;revision:number|null}>({product:base,revision:null});
 useEffect(()=>{const abort=new AbortController();fetch('/api/design/native/v1',{signal:abort.signal,credentials:'omit',cache:'no-store'}).then(r=>{if(!r.ok)throw Error('Unavailable');return r.json()}).then(value=>{const s=validateNativeSnapshot(value);setSnapshot({product:s.products.atom,revision:s.revision})}).catch(()=>{});return()=>abort.abort()},[]);
 return snapshot;
}
function Pending({product,onCanvas,kind}:{product:UiProductId;onCanvas:()=>void;kind:'components'|'foundation'}){
 const {manifest}=useBrand(),runtime=PRODUCT_RUNTIME[product],name=manifest.products[product].name;
 return <section className="platform-native-lab platform-pending" data-platform={runtime.kind} aria-label={kind==='components'?'Product component library':'Native theme and tokens'}>
   <div className="pnl-header"><div><p>{runtime.kind}</p><h1>{name} {kind==='components'?'components':'theme & tokens'}</h1><span>{runtime.source}</span></div><span className="pnl-status">Not mapped</span></div>
   <div className="pnl-empty"><MonitorSmartphone size={38}/><h2>{runtime.kind==='Backend prototype'?'No visual components': 'Native registry not connected'}</h2><p>{runtime.kind==='Backend prototype'?'This project has no standalone visual interface. Backend services and source tools are available in Projects and Code.':'This product needs its own verified native component adapter. Web recipes and Atom specimens are not substituted.'}</p><Button className="pnl-action" onClick={onCanvas}>Open Canvas <ArrowUpRight size={15}/></Button></div>
 </section>;
}
export function NativeComponentLab({product,onCanvas}:{product:UiProductId;onCanvas:()=>void}){
 return product==='atom'?<AtomLab onCanvas={onCanvas}/>:<Pending product={product} onCanvas={onCanvas} kind="components"/>;
}
function AtomLab({onCanvas}:{onCanvas:()=>void}){
 const {manifest}=useBrand(),snapshot=useNativeBaseline(),[familyId,setFamilyId]=useState(families[0].id),[variationId,setVariationId]=useState<string|null>(null),[query,setQuery]=useState(''),[screen,setScreen]=useState<CollectionPreviewScreen>(families[0].screen),[guide,setGuide]=useState<NativeTutorialId|null>(null),[replay,setReplay]=useState(0),[textScale,setTextScale]=useState(1);
 const family=families.find(f=>f.id===familyId)??families[0];
 const variation=family.variants.find(v=>v.id===variationId);
 const profile=variation?toRecipe(snapshot.product,variation):snapshot.product;
 const g=nativeGeometryValues(profile);
 const filtered=families.filter(f=>(f.label+' '+f.description+' '+f.variants.map(v=>v.label).join(' ')).toLowerCase().includes(query.trim().toLowerCase()));
 const choose=(f:Family)=>{setFamilyId(f.id);setVariationId(null);setScreen(f.screen);setGuide(f.tutorial??null);setReplay(v=>v+1)};
 const download=()=>{const b=new Blob([JSON.stringify({schemaVersion:1,kind:'native-component-specimen',product:'atom',family:family.id,recipe:variation?.id??'baseline',baseRevision:snapshot.revision,profile},null,2)],{type:'application/json'});const url=URL.createObjectURL(b);const a=document.createElement('a');a.href=url;a.download='atom-'+family.id+'-specimen.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),500)};
 return <section className="platform-native-lab" data-platform="Native mobile" aria-label="Native mobile component library">
   <header className="pnl-header"><div><p><Smartphone size={14}/> {manifest.products.atom.name} · Flutter / Android</p><h1>Native components<span>.</span></h1><span>{families.length} component families · {families.reduce((n,f)=>n+f.variants.length,0)} verified-contract variants</span></div><div className="pnl-head-actions"><span className="pnl-status"><ShieldCheck size={14}/> {snapshot.revision!==null?'Geometry v'+snapshot.revision:'Approved baseline'}</span><Button className="pnl-action" onClick={onCanvas}>Edit in Canvas <ArrowUpRight size={15}/></Button></div></header>
   <div className="pnl-layout">
    <aside className="pnl-library"><h2>Mobile library</h2><label className="pnl-search"><Search size={16}/><input aria-label="Find native component" placeholder="Find a native component" value={query} onChange={e=>setQuery(e.target.value)}/></label><nav aria-label="Native component families">{filtered.map(f=>{const Icon=f.icon;return <button key={f.id} type="button" aria-pressed={family.id===f.id} onClick={()=>choose(f)}><Icon size={18}/><span>{f.label}</span><small>{f.variants.length}</small><ChevronRight size={14}/></button>})}</nav>{!filtered.length&&<p>No native components match.</p>}<small><ShieldCheck size={13}/> Native contract only. No web sidebar, mega menu or desktop recipes.</small></aside>
    <div className="pnl-detail"><div className="pnl-detail-head"><p>Native library / {family.label}</p><h2>{family.label}</h2><p>{family.description}</p></div>
    <div className="pnl-recipes"><div><h3>Mapped variants</h3><button type="button" className="pnl-text-button" onClick={()=>{setVariationId(null);setScreen(family.screen);setGuide(family.tutorial??null)}}><RotateCcw size={14}/> Reset</button></div><div className="pnl-variants"><button type="button" aria-pressed={variationId===null} onClick={()=>{setVariationId(null);setScreen(family.screen)}}>Approved baseline {variationId===null&&<Check size={14}/>}</button>{family.variants.map(v=><button key={v.id} type="button" aria-pressed={variationId===v.id} onClick={()=>{setVariationId(v.id);setScreen(family.screen);setGuide(family.tutorial??null);setReplay(x=>x+1)}}>{v.label}{variationId===v.id&&<Check size={14}/>}</button>)}</div></div>
    <div className="pnl-workspace"><div className="pnl-specimen"><div className="pnl-specimen-top"><span><Smartphone size={14}/> Mobile specimen</span><span>Local preview</span></div><NativeCollectionSpecimen product={profile} appearance={ATOM_NATIVE_SPECIMEN_APPEARANCE} textScale={textScale} screen={screen} onScreen={setScreen} replay={replay} tutorialStep={guide} onTutorialStep={setGuide}/></div>
    <div className="pnl-insights"><div><h3>Native settings</h3><p>Controls are validated through Atom’s existing Flutter adapter contract. Try variants here; publication is only in Canvas.</p><dl><div><dt>Navigation</dt><dd>{label(profile.navStyle)}</dd></div><div><dt>Card shape</dt><dd>{label(profile.cardShape)}</dd></div><div><dt>Button corners</dt><dd>{g.buttonRadiusPx}px</dd></div><div><dt>Field corners</dt><dd>{g.fieldRadiusPx}px</dd></div><div><dt>Motion</dt><dd>{profile.motionDurationMs}ms</dd></div></dl></div><div><label className="pnl-scale">Preview text scale <b>{Math.round(textScale*100)}%</b><input type="range" min={1} max={1.6} step={.05} value={textScale} onChange={e=>setTextScale(Number(e.target.value))}/></label><button className="pnl-text-button" type="button" onClick={()=>setReplay(v=>v+1)}><RotateCcw size={14}/> Replay motion</button></div><div className="pnl-footer"><Button className="pnl-action" variant="outline" onClick={download}><Download size={15}/> Recipe JSON</Button><p>Specimen only. Actual app and live native mapping are reviewed in Canvas. No user data or design is changed.</p><details className="studio-type-lab-details"><summary>Explore typography</summary><TypographyPlayground platform="native"/></details></div></div></div></div></div>
 </section>;
}
export function NativeFoundationPanel({product,onCanvas,onIdentity}:{product:UiProductId;onCanvas:()=>void;onIdentity:()=>void}){
 return product==='atom'?<AtomFoundation onCanvas={onCanvas} onIdentity={onIdentity}/>:<Pending product={product} onCanvas={onCanvas} kind="foundation"/>;
}
function AtomFoundation({onCanvas,onIdentity}:{onCanvas:()=>void;onIdentity:()=>void}){
 const {manifest}=useBrand(),{product,revision}=useNativeBaseline(),g=nativeGeometryValues(product),tokens=ATOM_NATIVE_SPECIMEN_APPEARANCE.tokens,brand=manifest.products.atom;
 return <section className="platform-native-lab pnl-foundation" data-platform="Native mobile" aria-label="Native theme and tokens"><header className="pnl-header"><div><p>Atom · Native application</p><h1>Theme & tokens<span>.</span></h1><span>Flutter native recipe · No web framework or arbitrary CSS</span></div><span className="pnl-status">{revision!==null?'Geometry v'+revision:'Approved baseline'}</span></header><TypographyPlayground platform="native"/><div className="pnl-foundation-grid"><article><h2>Published identity</h2><p>Studio brand metadata. Native palette/font consumption is version-dependent.</p><div className="pnl-swatches">{[['Primary',brand.theme.primary],['Accent',brand.theme.accent]].map(([n,v])=><div key={n}><i style={{background:v}}/><span>{n}<b>{v}</b></span></div>)}</div><p>Heading: {brand.headingFont==='system'?'System sans':'Jersey 15'}</p><Button className="pnl-action" onClick={onIdentity}>Edit identity <ArrowUpRight size={15}/></Button></article><article><h2>Approved mobile appearance</h2><p>Bundled native fallback; not an independently published web token set.</p><div className="pnl-swatches">{[['Canvas',tokens.background],['Surface',tokens.surface],['Primary',tokens.primary],['Ink',tokens.foreground],['Accent',tokens.accent],['Border',tokens.border]].map(([n,v])=><div key={n}><i style={{background:v}}/><span>{n}<b>{v}</b></span></div>)}</div></article><article><h2>Native geometry</h2><p>Verified bounded layout values. Edit and publish through the native screen inspector in Canvas.</p><dl className="pnl-geometry"><div><dt>Cards</dt><dd>{g.cardRadiusPx}px</dd></div><div><dt>Buttons</dt><dd>{g.buttonRadiusPx}px</dd></div><div><dt>Screen inset</dt><dd>{g.contentInsetPx}px</dd></div><div><dt>Dock</dt><dd>{g.navHeightPx}px</dd></div></dl><Button className="pnl-action" onClick={onCanvas}><SlidersHorizontal size={15}/> Open native inspector</Button></article></div></section>;
}
