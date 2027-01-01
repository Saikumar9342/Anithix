'use client';
import {useEffect,useRef,useState,type CSSProperties} from 'react';
import {pickAtomMirrorGeometry,type AtomMirrorGeometry} from '@/lib/preview-contract/atom-draft-mirror.mjs';
import type {User} from 'firebase/auth';
import {ArrowLeft,ArrowUpRight,Bell,Grid2X2,House,Layers,FilePenLine,RefreshCw,Search,ShieldCheck,UserRound,Download,Plus,Link2,Unlink,MoreHorizontal,Globe,Folder,MessageCircle,ChartNoAxesColumn,Palette,Monitor,Lightbulb,Code,BriefcaseBusiness,Mail,Menu,Lock,ChevronRight,FileText,type LucideIcon} from 'lucide-react';
import {Button} from '@/components/ui/button';
import {Label} from '@/components/ui/label';
import {Switch} from '@/components/ui/switch';
import {Slider} from '@/components/ui/slider';
import {Badge} from '@/components/ui/badge';
import {StudioSelect} from '@/components/ui/studio-select';
import {Dialog,DialogContent,DialogDescription,DialogFooter,DialogHeader,DialogTitle} from '@/components/ui/dialog';
import {PREVIEW} from '@/lib/brand-manifest';
import {listenBrandAuth,OWNER_TOTP_ENROLLMENT_ENABLED} from '@/lib/firebase-brand-client';
import {OwnerTotpEnrollment} from './OwnerTotpEnrollment';
import {NATIVE_DESIGN_CLOUD_ENABLED} from '@/lib/native-design-cloud-contract';
import {readNativeOwner,saveNativeDraft,publishNativeDesign} from '@/lib/firebase-native-design-client';
import {NATIVE_DEFAULT_PRODUCTS,NATIVE_GEOMETRY_RANGES,NATIVE_NAV_STYLES,NATIVE_CARD_SHAPES,NATIVE_THUMB_SHAPES,NATIVE_MOSAIC_LAYOUTS,NATIVE_COVER_POLICIES,NATIVE_DOCK_STYLES,NATIVE_LOGIN_STYLES,NATIVE_LOGIN_TONES,NATIVE_ARTWORK_STYLES,NATIVE_WORKSPACE_STYLES,NATIVE_PROJECT_MOSAIC_STYLES,NATIVE_TUTORIAL_STYLES,NATIVE_TUTORIAL_TONES,NATIVE_LAUNCH_STYLES,NATIVE_LAUNCH_TONES,NATIVE_TUTORIAL_IDS,NATIVE_TUTORIAL_CATALOG,type NativeTutorialId,nativeProfileOptions,nativeNavMetrics,nativeGalleryMetrics,nativeOverviewMetrics,nativeGeometryValues,nativeNotchPath,createNativeDesignDraft,validateNativeProducts,type NativeDesignProduct,type NativeDesignProducts,type NativeDesignSnapshot,type NativeGeometryKey} from '@/lib/design-contract/native-consumer.mjs';
import {designCssTokens, type DesignProduct} from '@/lib/design-contract/design-consumer.mjs';
import {NativeCollectionSpecimen,type CollectionPreviewScreen} from './NativeCollectionSpecimen';
import {StyleRecipePicker} from './StylePlayground';
import {applyNativeStyleRecipe} from './style-recipes.mjs';
import {NativeElementLayoutEditor} from './NativeElementLayoutEditor';
import {NativeControlLayoutEditor} from './NativeControlLayoutEditor';
import './native-geometry-panel.css';
import {NATIVE_CONTROL_DEFAULTS} from '@/lib/design-contract/native-controls.mjs';
import {NATIVE_ELEMENT_DEFAULTS} from '@/lib/design-contract/native-elements.mjs';
const APPROVED_NATIVE_DRAFT=validateNativeProducts({atom:{...NATIVE_DEFAULT_PRODUCTS.atom,elementLayout:NATIVE_ELEMENT_DEFAULTS,controlLayout:NATIVE_CONTROL_DEFAULTS}});

const labels:Record<NativeGeometryKey,string>={
 cardRadiusPx:'Card corners',nestedRadiusPx:'Nested surface corners',buttonRadiusPx:'Button corners',fieldRadiusPx:'Field corners',iconRadiusPx:'Icon shape radius',
 navHeightPx:'Dock height',navButtonDiameterPx:'Nav button diameter',navActiveWidthPx:'Selected pill width',navOutlinePx:'Rail padding / outline',navBridgePx:'Connector waist radius',navGapPx:'Nav gap',
 contentInsetPx:'Screen inset',sectionGapPx:'Section spacing',rowGapPx:'Row spacing',cardPaddingPx:'Card internal padding',cardNotchPx:'Cover action recess',mosaicGapPx:'Mosaic card gap',mosaicDotPx:'Dotted canvas dot size',mosaicGridPx:'Dotted canvas grid interval',mosaicHeroHeightPx:'Featured hero height',mosaicTileHeightPx:'Mosaic tile height',mosaicCoverScalePct:'Icon cover scale',mosaicCoverOffsetPx:'Layered cover offset',mosaicDockBlurPx:'Frosted dock blur',mosaicDetailImageHeightPx:'Detail image height',toolbarIconPx:'Toolbar icon size',tutorialSheetRadiusPx:'Tutorial sheet corners',tutorialBlurPx:'Tutorial backdrop blur',launchHeroSizePx:'Launch hero size',launchSheenPct:'Launch sheen intensity',
};
const groups:ReadonlyArray<{title:string;keys:readonly NativeGeometryKey[]}>= [
 {title:'Surfaces & controls',keys:['cardRadiusPx','nestedRadiusPx','buttonRadiusPx','fieldRadiusPx','iconRadiusPx','cardPaddingPx','cardNotchPx']},
 {title:'Navigation geometry',keys:['navHeightPx','navButtonDiameterPx','navActiveWidthPx','navOutlinePx','navBridgePx','navGapPx','toolbarIconPx']},
 {title:'Layout rhythm',keys:['contentInsetPx','sectionGapPx','rowGapPx']},
 {title:'Tutorial surface',keys:['tutorialSheetRadiusPx','tutorialBlurPx']}, {title:'Launch appearance',keys:['launchHeroSizePx','launchSheenPct']},
 {title:'Branded collection',keys:['mosaicGapPx','mosaicDotPx','mosaicGridPx','mosaicHeroHeightPx','mosaicTileHeightPx','mosaicCoverScalePct','mosaicCoverOffsetPx','mosaicDockBlurPx','mosaicDetailImageHeightPx']},
];
const options=(values:readonly string[])=>values.map(v=>({value:v,label:v==='object-gallery'?'Object gallery':v.charAt(0).toUpperCase()+v.slice(1)}));
function exportDraft(baseRevision:number,products:NativeDesignProducts){
 const blob=new Blob([JSON.stringify(createNativeDesignDraft(baseRevision,products),null,2)+'\n'],{type:'application/json'});
 const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='atom-native-geometry-draft.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
const navs=[{label:'Home',icon:House},{label:'Projects',icon:Grid2X2},{label:'Content',icon:FilePenLine},{label:'Profile',icon:UserRound}];
const coverSamples=[
 {title:'Orbis',category:'Creator workspace',art:'orbis',linked:true},
 {title:'Graviton AI command workspace',category:'AI workspace',art:'graviton',linked:true},
 {title:'Lumen',category:'Portfolio experience',art:'lumen',linked:false},
 {title:'Anithix',category:'Design system',art:'anithix',linked:true},
] as const;
type CoverSample=typeof coverSamples[number];

/** Original illustration for the synthetic specimen, never a fetched user project or app screenshot. */
function ProjectArtwork({item}:{item:CoverSample}){
 const seed=[...item.title.toLowerCase()].reduce((a,c)=>(a*31+c.charCodeAt(0))&0x7fffffff,0);
 return <div className={'native-cover-art native-cover-art-'+item.art} data-pattern={seed%3} aria-hidden="true"><svg className="native-art-pattern" viewBox="0 0 160 100" preserveAspectRatio="none">{seed%3===0?<>{[0,1,2,3,4].map(i=><circle key={i} cx="150" cy="70" r={38+i*9} fill="none" stroke="currentColor"/>)}</>:seed%3===1?<>{[0,1,2,3,4].map(i=><path key={i} d={`M ${64+i*14} 100 L ${160+i*14} 2`} stroke="currentColor"/>)}</>:<>{[0,1,2,3].map(i=><rect key={i} x={102+i*10} y={22+i*10} width="69" height="67" rx="14" fill="none" stroke="currentColor"/>)}</>}</svg><small>PROJECT</small><strong>{item.title.slice(0,2).toUpperCase()}</strong><span>{item.category}</span></div>;
}
function GalleryCard({item,product,featured=false}:{item:CoverSample;product:NativeDesignProduct;featured?:boolean}){
 const coverRef=useRef<HTMLDivElement>(null),[size,setSize]=useState({width:1,height:1});
 useEffect(()=>{const el=coverRef.current;if(!el)return;const observer=new ResizeObserver(entries=>{const rect=entries[0]?.contentRect;if(rect&&rect.width>0&&rect.height>0)setSize({width:rect.width,height:rect.height})});observer.observe(el);return()=>observer.disconnect()},[]);
 const path=nativeNotchPath(product,size.width,size.height);
 return <article className="native-gallery-card" data-featured={featured}>
  <div ref={coverRef} className="native-project-cover" data-notched={path!==null} data-notch-small={nativeGeometryValues(product).cardNotchPx<36}><div className="native-cover-clip" style={path?{clipPath:`path('${path}')`}:undefined}><ProjectArtwork item={item}/></div><span className="native-cover-menu" aria-hidden="true">{featured?<ArrowUpRight size={17}/>:<MoreHorizontal size={17}/>}</span></div>
  <div className="native-gallery-caption"><b>{item.title}</b><div className="native-gallery-meta"><small>{item.category}</small><span className="native-gallery-link" aria-label={item.linked?'Illustrative live link':'Illustrative no link'}>{item.linked?<Link2 size={15}/>:<Unlink size={15}/>}</span></div></div>
 </article>;
}
type EditorialItem={title:string;subtitle:string;icon:LucideIcon;target?:string};
const workspaceItems:readonly EditorialItem[]=[
 {title:'Projects',subtitle:'Manage portfolio work',icon:Folder,target:'Projects'},
 {title:'Content',subtitle:'Update website information',icon:FilePenLine,target:'Content'},
 {title:'Resume & CV',subtitle:'Manage documents',icon:FileText},
 {title:'Appearance',subtitle:'Design your public website',icon:Palette},
];
const contentSections:readonly {title:string;filter:string;items:readonly EditorialItem[]}[]=[
 {title:'Your story',filter:'Story',items:[{title:'Hero Section',subtitle:'Intro and hero image',icon:Monitor},{title:'About & Socials',subtitle:'Bio, profile image and links',icon:UserRound},{title:'Work Expertise',subtitle:'Services and achievements',icon:Lightbulb}]},
 {title:'Your work',filter:'Work',items:[{title:'Tech Stack & Skills',subtitle:'Organize skill categories',icon:Code},{title:'Projects Page',subtitle:'Dedicated project gallery',icon:BriefcaseBusiness}]},
 {title:'Website settings',filter:'Website',items:[{title:'Contact Details',subtitle:'Email and contact form',icon:Mail},{title:'Navigation Menu',subtitle:'Website navigation items',icon:Menu},{title:'SEO & Meta Tags',subtitle:'Search visibility and previews',icon:Globe},{title:'Multi-Language (Locked)',subtitle:'Manage portfolio translations',icon:Lock}]},
];
function EditorialSection({title,items,onSelect}:{title:string;items:readonly EditorialItem[];onSelect:(item:EditorialItem)=>void}){
 return <section className="native-editorial-section" aria-label={title}><h4>{title}</h4><div className="native-editorial-list">{items.map(({title,subtitle,icon:Icon,target})=><button type="button" className="native-editorial-row" key={title} onClick={()=>onSelect({title,subtitle,icon:Icon,target})}><span className="native-editorial-icon"><Icon size={21} aria-hidden="true"/></span><span className="native-editorial-copy"><b>{title}</b><small>{subtitle}</small></span><ChevronRight size={19} aria-hidden="true"/></button>)}</div></section>;
}
function PortfolioOverview(){
 return <section className="native-overview-section" aria-label="Portfolio overview specimen"><div className="native-section-heading"><strong>Portfolio overview</strong><span>Illustrative</span></div><div className="native-overview-panel"><div className="native-identity-strip"><div><small>Public portfolio</small><b>Your portfolio</b><span>portfolio.example.invalid</span></div><span className="native-identity-glyph" aria-hidden="true"><Globe size={26}/></span></div><div className="native-metric-band">{[{label:'Projects',value:'08',icon:Folder},{label:'Messages',value:'03',icon:MessageCircle},{label:'Visits',value:'124',icon:ChartNoAxesColumn}].map(({label,value,icon:Icon})=><div className="native-metric" key={label}><span><Icon size={15}/>{label}</span><b>{value}</b></div>)}</div></div></section>;
}
function NativeSpecimen({product,appearance,textScale,replay,initialTab='Home'}:{product:NativeDesignProduct;appearance:DesignProduct;textScale:number;replay:number;initialTab?:string}){
 const ref=useRef<HTMLDivElement>(null),[width,setWidth]=useState(390),[tab,setTab]=useState(initialTab),[filter,setFilter]=useState('All projects'),[searching,setSearching]=useState(false),[query,setQuery]=useState(''),[contentFilter,setContentFilter]=useState('All sections'),[example,setExample]=useState('');
 useEffect(()=>{const el=ref.current;if(!el)return;const observe=new ResizeObserver(entries=>{const actual=entries[0]?.contentRect.width;if(actual)setWidth(actual)});observe.observe(el);return()=>observe.disconnect()},[]);
 const g=nativeGeometryValues(product),m=nativeNavMetrics(product,width,{textScale}),gallery=nativeGalleryMetrics(product,width,{textScale}),overview=nativeOverviewMetrics(product,width,{textScale});
 const widths=navs.map(n=>n.label===tab?m.activeWidth:m.diameter),dockWidth=widths.reduce((a,b)=>a+b,0)+3*m.gap;
 const y=m.diameter/2,half=Math.min(m.bridge,y*.72),edge=y*.80;
 const lobes=widths.map((w,i)=>({x:widths.slice(0,i).reduce((sum,v)=>sum+v,0)+i*m.gap,width:w}));
 const bridges=widths.slice(0,-1).map((_,i)=>{
  const boundary=widths.slice(0,i+1).reduce((total,w)=>total+w,0)+i*m.gap;const a=boundary-y*.42,b=boundary+m.gap+y*.42,mid=(a+b)/2;
  return ['M',a,y-edge,'C',a+y*.32,y-half,mid-y*.12,y-half,mid,y-half,'C',mid+y*.12,y-half,b-y*.32,y-half,b,y-edge,'L',b,y+edge,'C',b-y*.32,y+half,mid+y*.12,y+half,mid,y+half,'C',mid-y*.12,y+half,a+y*.32,y+half,a,y+edge,'Z'].join(' ');
 });
 const duration=appearance.tokens.motion==='reduced'?0:product.motionDurationMs;
 const style={...designCssTokens(appearance),
  ...Object.fromEntries(Object.entries(g).map(([k,v])=>['--native-'+k.replace(/Px$/,'').replace(/[A-Z]/g,c=>'-'+c.toLowerCase()),v+'px'])),
  '--native-nav-fit-height':m.height+'px','--native-nav-fit-diameter':m.diameter+'px','--native-nav-fit-active-width':m.activeWidth+'px','--native-nav-fit-outline':m.outline+'px','--native-nav-fit-gap':m.gap+'px','--native-nav-fit-bridge':m.bridge+'px','--native-nav-fit-padding':m.padding+'px','--native-nav-outer-width':m.outerWidth+'px','--native-nav-rail-height':m.railHeight+'px','--native-motion':duration+'ms','--native-press-motion':Math.round(duration*.45)+'ms','--native-preview-scale':textScale,
  '--native-gallery-columns':gallery.columns,'--native-home-columns':Math.min(2,gallery.columns),'--native-gallery-aspect':gallery.aspect,'--native-featured-aspect':gallery.featuredAspect,'--native-cover-inset':gallery.coverInset+'px',
 } as CSSProperties;
 const filtered=coverSamples.filter(item=>(filter==='All projects'||(filter==='Live links'?item.linked:!item.linked))&&(`${item.title} ${item.category}`).toLowerCase().includes(query.toLowerCase()));
 const setNav=(label:string)=>{setTab(label);setSearching(false);setQuery('');setFilter('All projects');setContentFilter('All sections');setExample('')};
 const chooseEditorial=(item:EditorialItem)=>{if(item.target)setNav(item.target);else setExample(item.title)};
 return <div className="native-specimen" ref={ref} style={style} data-shape={product.cardShape} data-thumb={product.thumbShape} data-nav={product.navStyle} data-effective-nav={m.effectiveStyle} data-gallery-columns={gallery.columns} data-metric-vertical={overview.vertical} data-motion-duration={duration} data-design-font={appearance.tokens.fontFamily} aria-label="Atom native geometry specimen">
  <div className="native-status"><b>9:41</b><span>••• ▰</span></div>
  <div className="native-screen-head">{tab==='Home'?<span className="native-icon native-brand-plate"><span key={replay} className="native-brand-mark" role="img" aria-label="Atom mark"/></span>:<span className="native-icon"><ArrowLeft size={19}/></span>}<h3>{tab==='Home'?'Portfolio overview':tab}</h3>{tab==='Projects'?<><button type="button" className="native-icon native-primary-icon" aria-label="Search specimen projects" aria-pressed={searching} onClick={()=>{setSearching(v=>!v);setQuery('')}}><Search size={18}/></button><span className="native-icon"><Plus size={18}/></span></>:tab==='Home'?<span className="native-icon"><Bell size={18}/></span>:null}</div>
  <div key={tab} className="native-content native-route-motion">
   {tab==='Home'?<>
    <div className="native-intro"><small>Your creative workspace</small><h2>Your work.</h2><p>Portfolio projects, made visible.</p></div>
    <div className="native-section-heading"><strong>Featured project</strong><span>Illustrative cover</span></div><GalleryCard item={coverSamples[0]} product={product} featured/>
    <div className="native-section-heading"><strong>Recent projects</strong><button type="button" onClick={()=>setNav('Projects')}>View all <ArrowUpRight size={12}/></button></div>
    <div className="native-gallery native-home-gallery" aria-label="Recent project specimen">{coverSamples.slice(1,3).map(item=><GalleryCard key={item.title} item={item} product={product}/>)}</div>
    <PortfolioOverview/><EditorialSection title="Workspace" items={workspaceItems} onSelect={chooseEditorial}/>
    {example&&<p className="native-example-note" role="status">Illustrative only: {example}</p>}
   </>:tab==='Projects'?<>
    {searching&&<input className="native-field" aria-label="Search project specimen" placeholder="Search projects" value={query} onChange={e=>setQuery(e.target.value)}/>}
    <div className="native-filters" aria-label="Specimen project filters">{['All projects','Live links','No link'].map(label=><button key={label} type="button" aria-pressed={filter===label} onClick={()=>setFilter(label)}>{label}</button>)}</div>
    <div className="native-section-heading"><strong>Your projects</strong><span>Illustrative gallery</span></div>
    {filtered.length?<div className="native-gallery">{filtered.map(item=><GalleryCard key={item.title} item={item} product={product}/>)}</div>:<div className="native-group"><p>No sample matches</p></div>}
   </>:tab==='Content'?<>
    <div className="native-content-intro"><h2>Portfolio sections</h2><p>Edit what visitors see on your website.</p></div>
    <div className="native-filters" aria-label="Specimen content filters">{['All sections','Story','Work','Website'].map(label=><button key={label} type="button" aria-pressed={contentFilter===label} onClick={()=>{setContentFilter(label);setExample('')}}>{label}</button>)}</div>
    {contentSections.filter(section=>contentFilter==='All sections'||section.filter===contentFilter).map(section=><EditorialSection key={section.title} title={section.title} items={section.items} onSelect={chooseEditorial}/>)}
    {example&&<p className="native-example-note" role="status">Illustrative only: {example}</p>}
   </>:<>
    <section className="native-group"><header><strong>Your profile</strong><span>Specimen</span></header>
     <div className="native-row"><span className="native-thumb"><Layers size={22}/></span><span><b>Profile details</b><small>Example content</small></span><ArrowUpRight size={14}/></div>
     <div className="native-row"><span className="native-thumb"><FilePenLine size={22}/></span><span><b>Portfolio appearance</b><small>Example settings</small></span><ArrowUpRight size={14}/></div>
    </section>
    <section className="native-group"><header><strong>Settings</strong><span>Sample</span></header>
     <label className="native-field-label" htmlFor="native-example-field">Example title</label><input className="native-field" id="native-example-field" placeholder="Type a title"/><button className="native-action" type="button">Save example</button></section>
   </>}
  </div>
  <nav aria-label="Specimen navigation" className="native-nav"><div className="native-dock">{m.effectiveStyle==='connected'&&<svg className="native-bridges" width={dockWidth} height={m.diameter} viewBox={'0 0 '+dockWidth+' '+m.diameter} aria-hidden="true"><g fill="currentColor">{m.bridge>0&&bridges.map((d,i)=><path key={'neck-'+i} data-neck d={d}/>)}{lobes.map((l,i)=><rect key={'lobe-'+i} data-lobe x={l.x} y={0} width={l.width} height={m.diameter} rx={y}/>)}</g></svg>}{navs.map(({label,icon:Icon})=><button type="button" key={label} aria-label={'Specimen '+label} aria-pressed={tab===label} onClick={()=>setNav(label)}><Icon size={20} aria-hidden="true"/>{(m.fallback||tab===label&&m.showLabel)&&<span>{label}</span>}</button>)}</div></nav>
 </div>;
}

const registrySections=[{id:'style',label:'Appearance'},{id:'layout',label:'Layout'},{id:'controls',label:'Controls'},{id:'cards',label:'Cards'},{id:'navigation',label:'Navigation'},{id:'motion',label:'Motion'},{id:'history',label:'Revisions'}] as const;
type RegistrySection=typeof registrySections[number]['id'];
export function NativeGeometryPanel({appearance,embedded=false,sectionRequest,onMirrorGeometry}:{appearance:DesignProduct;embedded?:boolean;onMirrorGeometry?:(geometry:AtomMirrorGeometry)=>void;sectionRequest?:{sequence:number;section:RegistrySection}}){
 const [section,setSection]=useState<RegistrySection>('style');
 const [appliedSequence,setAppliedSequence]=useState(0);
 if(sectionRequest&&sectionRequest.sequence!==appliedSequence){setAppliedSequence(sectionRequest.sequence);setSection(sectionRequest.section)}
 const [textScale,setTextScale]=useState(100),[replay,setReplay]=useState(0),[collectionScreen,setCollectionScreen]=useState<CollectionPreviewScreen>('Home'),[guide,setGuide]=useState<NativeTutorialId|null>(null);const [draft,setDraft]=useState<NativeDesignProducts>(APPROVED_NATIVE_DRAFT),[revision,setRevision]=useState(0),[history,setHistory]=useState<NativeDesignSnapshot[]>([]),[user,setUser]=useState<User|null>(null),[ready,setReady]=useState(false),[busy,setBusy]=useState(false),[saved,setSaved]=useState(false),[review,setReview]=useState(false),[note,setNote]=useState('Native geometry draft. Publication requires verified owner and multifactor session.');
 useEffect(()=>{
  if(PREVIEW||!NATIVE_DESIGN_CLOUD_ENABLED)return;
  let stopped=false,epoch=0,unsubscribe:(()=>void)|undefined;
  listenBrandAuth(async u=>{const seq=++epoch;if(stopped)return;setUser(u);setReady(false);setSaved(false);setHistory([]);setDraft(APPROVED_NATIVE_DRAFT);setRevision(0);setBusy(!!u);if(!u){setBusy(false);return}
   try{const {published,draft:stored,versions}=await readNativeOwner(u);if(stopped||seq!==epoch)return;const base=published?.revision??0;setRevision(base);setHistory(versions);setDraft(stored?.baseRevision===base?stored.products:published?.products??APPROVED_NATIVE_DRAFT);setSaved(stored?.baseRevision===base);setReady(true);setNote('Verified owner and multifactor session. Save and review geometry before publishing.')}
   catch{if(!stopped&&seq===epoch)setNote('Native publication needs a verified multifactor owner session and deployed access rules.')}
   finally{if(!stopped&&seq===epoch)setBusy(false)}
  }).then(fn=>{if(stopped)fn();else unsubscribe=fn}).catch(()=>{if(!stopped){setBusy(false);setNote('Could not initialize native design service.')}});
  return()=>{stopped=true;++epoch;unsubscribe?.()};
 },[]);
 const product=draft.atom,geometry=nativeGeometryValues(product),policy=nativeProfileOptions(product);
 useEffect(()=>{onMirrorGeometry?.(pickAtomMirrorGeometry(nativeGeometryValues(product)))},[onMirrorGeometry,product]);
 const change=(next:NativeDesignProduct)=>{setDraft(validateNativeProducts({atom:next}));setSaved(false);setReview(false);setGuide(null)};
 const chooseGuide=(id:NativeTutorialId|null)=>{setGuide(id);if(id){const screen=NATIVE_TUTORIAL_CATALOG[id].screen;setCollectionScreen(screen==='home'?'Workspace':screen==='projects'?'Projects':'Resume')}};
 const moveGuide=(id:NativeTutorialId,delta:number)=>{const list=[...policy.tutorialSteps],i=list.indexOf(id),j=i+delta;if(j<0||j>=list.length)return;[list[i],list[j]]=[list[j],list[i]];change({...product,tutorialSteps:list})};
 const dimension=(k:NativeGeometryKey,v:number)=>change({...product,geometry:{...product.geometry,[k]:v}});
 const rollback=(snapshot:NativeDesignSnapshot)=>{setDraft(snapshot.products);setSaved(false);setReview(false);setNote('Restored revision '+snapshot.revision+' into local draft. Save and publish to create a new revision; history is immutable.')};
 async function save(){if(!user||!ready||busy)return;setBusy(true);try{await saveNativeDraft(user,revision,draft);setSaved(true);setNote('Private native draft saved. Nothing is published.')}catch{setNote('Native draft could not be saved; check owner access and reload.')}finally{setBusy(false)}}
 async function publish(){if(!user||!ready||busy||!saved||!review)return;setBusy(true);try{const result=await publishNativeDesign(user,revision,draft);setRevision(result.revision);setHistory(h=>[result,...h].slice(0,12));setSaved(false);setReview(false);setNote('Native geometry revision '+result.revision+' verified on the server. Only enabled native adapters can apply it.')}catch{setNote('Could not verify publication. Reload before retrying.')}finally{setBusy(false)}}
 return <section className="native-geometry-panel" data-embedded={embedded} aria-label="Native geometry control plane">
  <div className="design-subhead"><div><p className="design-kicker">NATIVE DESIGN REGISTRY / ATOM</p><h2>Native screen inspector</h2><p>{embedded?'Verified Atom mappings only. The cloud draft is separate from the local emulator controls.':'Mapped native geometry. Changes are validated data, not downloaded scripts.'}</p></div><Badge variant="outline">{ready?'MFA verified · v'+revision:'Local draft · not live'}</Badge></div>
  {!PREVIEW&&NATIVE_DESIGN_CLOUD_ENABLED&&OWNER_TOTP_ENROLLMENT_ENABLED&&user&&!ready&&!busy&&<OwnerTotpEnrollment key={user.uid} user={user}/>}
  <div className="native-tools"><Button variant="ghost" onClick={()=>{change(APPROVED_NATIVE_DRAFT.atom);setNote('Native geometry restored to the shared defaults.')}} disabled={busy}><RefreshCw size={16}/> Reset geometry</Button><Button variant="outline" onClick={()=>exportDraft(revision,draft)} disabled={busy}><Download size={16}/> Geometry JSON</Button><Button onClick={save} disabled={!ready||busy}>Save geometry draft</Button><Button onClick={()=>setReview(true)} disabled={!ready||busy||!saved}>Review &amp; publish geometry</Button></div>
  <p role="status" className="design-notice"><ShieldCheck size={16}/>{note}</p>
  <nav className="native-registry-tabs" aria-label="Native editing sections">{registrySections.map(item=><button key={item.id} type="button" aria-pressed={section===item.id} onClick={()=>setSection(item.id)}>{item.label}</button>)}</nav>
  <div className="native-columns">
   <div className="native-controls">
    <div hidden={section!=='style'} className="native-registry-section"><h3>Shapes &amp; artwork</h3><StyleRecipePicker platform="native" disabled={busy} onApply={id=>change(applyNativeStyleRecipe(product,id))}/><div className="native-selects"><div><Label>Navigation shape</Label><StudioSelect label="Navigation shape" value={product.navStyle} options={options(NATIVE_NAV_STYLES)} onValueChange={v=>{if(NATIVE_NAV_STYLES.includes(v as NativeDesignProduct['navStyle']))change({...product,navStyle:v as NativeDesignProduct['navStyle']})}} disabled={busy}/></div><div><Label>Card shape</Label><StudioSelect label="Card shape" value={product.cardShape} options={options(NATIVE_CARD_SHAPES)} onValueChange={v=>{if(NATIVE_CARD_SHAPES.includes(v as NativeDesignProduct['cardShape']))change({...product,cardShape:v as NativeDesignProduct['cardShape']})}} disabled={busy}/></div><div><Label>Thumbnail shape</Label><StudioSelect label="Thumbnail shape" value={product.thumbShape} options={options(NATIVE_THUMB_SHAPES)} onValueChange={v=>{if(NATIVE_THUMB_SHAPES.includes(v as NativeDesignProduct['thumbShape']))change({...product,thumbShape:v as NativeDesignProduct['thumbShape']})}} disabled={busy}/></div></div>
    <fieldset><legend>Collection &amp; login policies</legend><div className="native-selects">{([
     ['mosaicLayout','Collection layout',NATIVE_MOSAIC_LAYOUTS],['coverPolicy','Project icon policy',NATIVE_COVER_POLICIES],['dockStyle','Dock surface',NATIVE_DOCK_STYLES],['loginStyle','Login hero',NATIVE_LOGIN_STYLES],['loginTone','Login tone',NATIVE_LOGIN_TONES],['artworkStyle','Approved artwork',NATIVE_ARTWORK_STYLES],['workspaceStyle','Workspace layout',NATIVE_WORKSPACE_STYLES],['projectMosaicStyle','Project mosaic style',NATIVE_PROJECT_MOSAIC_STYLES],['launchStyle','Launch style',NATIVE_LAUNCH_STYLES],['launchTone','Launch tone',NATIVE_LAUNCH_TONES],
    ] as const).map(([key,label,values])=><div key={key}><Label>{label}</Label><StudioSelect label={label} value={policy[key]} options={options(values)} onValueChange={v=>change({...product,[key]:v})} disabled={busy}/></div>)}</div><p className="native-caveat">Icon-only generation requires verified app icon artwork. Format checks alone never approve uploads. Existing project records and images are retained.</p></fieldset>
    </div><div hidden={section!=='navigation'} className="native-registry-section"><h3>Navigation &amp; tutorial</h3><fieldset><legend>Navigation &amp; tutorial</legend><div className="native-toggle-row"><Label htmlFor="native-arrows">Decorative card arrows</Label><Switch id="native-arrows" aria-label="Decorative card arrows" checked={policy.decorativeCardArrows} onCheckedChange={v=>change({...product,decorativeCardArrows:v})} disabled={busy}/></div><div className="native-toggle-row"><Label htmlFor="native-tutorial">Tutorial enabled</Label><Switch id="native-tutorial" aria-label="Tutorial enabled" checked={policy.tutorialEnabled} onCheckedChange={v=>change({...product,tutorialEnabled:v})} disabled={busy}/></div><div className="native-selects">{([['tutorialStyle','Tutorial style',NATIVE_TUTORIAL_STYLES],['tutorialTone','Tutorial tone',NATIVE_TUTORIAL_TONES]] as const).map(([key,label,values])=><div key={key}><Label>{label}</Label><StudioSelect label={label} value={policy[key]} options={options(values)} onValueChange={v=>change({...product,[key]:v})} disabled={busy}/></div>)}</div>
    <p className="native-caveat">Tutorial uses existing safe app anchors. Select and reorder steps. Copy is fixed to the verified anchor registry; it never runs arbitrary actions.</p><div className="native-tutorial-list">{[...policy.tutorialSteps,...NATIVE_TUTORIAL_IDS.filter(id=>!policy.tutorialSteps.includes(id))].map(id=>{const enabled=policy.tutorialSteps.includes(id),index=policy.tutorialSteps.indexOf(id),step=NATIVE_TUTORIAL_CATALOG[id];return <div className="native-tutorial-item" key={id}><Switch aria-label={'Include '+step.title} checked={enabled} disabled={busy||enabled&&policy.tutorialSteps.length===1} onCheckedChange={yes=>change({...product,tutorialSteps:yes?[...policy.tutorialSteps,id]:policy.tutorialSteps.filter(x=>x!==id)})}/><div><b>{step.title}</b><small>{step.anchor} · {step.description}</small></div>{enabled&&<div className="native-tutorial-order"><Button variant="outline" size="sm" aria-label={'Move '+step.title+' earlier'} disabled={busy||index===0} onClick={()=>moveGuide(id,-1)}>↑</Button><Button variant="outline" size="sm" aria-label={'Move '+step.title+' later'} disabled={busy||index===policy.tutorialSteps.length-1} onClick={()=>moveGuide(id,1)}>↓</Button></div>}</div>})}</div>{!embedded&&<Button variant="outline" disabled={busy||!policy.tutorialEnabled||policy.mosaicLayout!=='editorial'||policy.workspaceStyle!=='object-gallery'} onClick={()=>chooseGuide(policy.tutorialSteps[0])}>Preview tutorial</Button>}</fieldset>
    </div><div hidden={section!=='controls'} className="native-registry-section"><h3>Screen controls</h3><NativeControlLayoutEditor layout={product.controlLayout} onChange={controlLayout=>change({...product,controlLayout})} disabled={busy}/>
    </div><div hidden={section!=='cards'} className="native-registry-section"><h3>Card placements</h3><NativeElementLayoutEditor layout={product.elementLayout} onChange={elementLayout=>change({...product,elementLayout})} disabled={busy}/>
    </div><div className="native-registry-section" hidden={section!=='layout'}><h3>Sizes &amp; spacing</h3>{groups.map(group=><fieldset key={group.title}><legend>{group.title}</legend>{group.keys.map(k=><div className="design-range" key={k}><Label>{labels[k]} <b>{geometry[k]}{k.endsWith('Pct')?'%':'px'}</b></Label><Slider aria-label={labels[k]} value={[geometry[k]]} min={NATIVE_GEOMETRY_RANGES[k][0]} max={NATIVE_GEOMETRY_RANGES[k][1]} step={1} onValueChange={v=>dimension(k,v[0])} disabled={busy}/></div>)}</fieldset>)}
    </div><div hidden={section!=='motion'} className="native-registry-section"><h3>Motion</h3><fieldset><legend>Motion</legend><div className="design-range"><Label>Transition duration <b>{product.motionDurationMs}ms</b></Label><Slider aria-label="Native transition duration" value={[product.motionDurationMs]} min={0} max={500} step={1} onValueChange={v=>change({...product,motionDurationMs:v[0]})} disabled={busy}/></div></fieldset>
   </div><div hidden={section!=='history'} className="native-registry-section">    <h3>Geometry history</h3>{history.length===0?<p className="native-caveat">Verified publication history will appear here when enabled.</p>:history.map(s=><div key={s.revision} className="native-history"><span>Revision {s.revision} · {s.publishedAt.slice(0,10)}</span><Button variant="outline" onClick={()=>rollback(s)} disabled={busy}>Restore to draft</Button></div>)}</div></div>
   {!embedded&&<div className="native-preview"><div className="design-subhead"><div><p className="design-kicker">RESPONSIVE SPECIMEN</p><h2>Native geometry</h2></div><Badge variant="outline">Not the real app</Badge></div><div className="design-range"><Label>Preview text scale <b>{textScale}%</b></Label><Slider aria-label="Preview text scale" value={[textScale]} min={100} max={160} step={5} onValueChange={v=>setTextScale(v[0])}/></div><div className="native-motion-demo" data-motion-duration={appearance.tokens.motion==='reduced'?0:product.motionDurationMs} style={{...designCssTokens(appearance),'--native-motion':(appearance.tokens.motion==='reduced'?0:product.motionDurationMs)+'ms','--native-icon-radius':geometry.iconRadiusPx+'px'} as CSSProperties}><span className="native-loading-mark-plate"><span key={replay} className="native-brand-mark native-loading-mark" role="img" aria-label="In-app Atom logo motion preview"/></span><div><Button variant="outline" onClick={()=>setReplay(v=>v+1)}><RefreshCw size={14}/> {collectionScreen==='Opening Atom'||collectionScreen==='Checking your workspace'?'Replay launch':'Replay Atom mark'}</Button><small>In-app logo reveal only, not an OS launcher animation. Launch preview shows appearance, not a fake wait or test of your account. Reduced motion or zero duration makes it static.</small></div></div>{policy.mosaicLayout==='editorial'?<><div className="native-selects"><div><Label>Collection preview screen</Label><StudioSelect label="Collection preview screen" value={collectionScreen} options={options(['Home','Projects','Detail','Login','Empty','Upload','Workspace','Content','Profile','Resume','Opening Atom','Checking your workspace'])} onValueChange={v=>{setCollectionScreen(v as CollectionPreviewScreen);setGuide(null)}}/></div></div>{policy.workspaceStyle==='editorial'&&(collectionScreen==='Content'||collectionScreen==='Profile')?<NativeSpecimen key={collectionScreen+replay} product={product} appearance={appearance} textScale={textScale/100} replay={replay} initialTab={collectionScreen}/>:<NativeCollectionSpecimen key={replay} product={product} appearance={appearance} textScale={textScale/100} screen={collectionScreen} onScreen={v=>{setCollectionScreen(v);setGuide(null)}} replay={replay} tutorialStep={guide} onTutorialStep={chooseGuide}/>}</>:<NativeSpecimen key={replay} product={product} appearance={appearance} textScale={textScale/100} replay={replay}/> }<p className="native-caveat">Uses the selected appearance palette and bounded shape parameters. The native adapter owns rendering, responsive fitting, and accessibility. Larger text or very narrow widths use the standard accessible bar. Preview text scale is not published. Actual app layout and motion require device verification.</p>

   </div>}
  </div>
  <Dialog open={review} onOpenChange={setReview}><DialogContent><DialogHeader><DialogTitle>Publish native geometry revision {revision+1}?</DialogTitle><DialogDescription>Only mapped, validated Atom shape and motion metadata is published. The existing app code, business data, Orbis styling, and design revision stay unchanged. A rollback creates a new revision.</DialogDescription></DialogHeader><DialogFooter><Button variant="outline" onClick={()=>setReview(false)} disabled={busy}>Cancel</Button><Button onClick={publish} disabled={!ready||!saved||busy}>Publish geometry revision</Button></DialogFooter></DialogContent></Dialog>
 </section>;
}
