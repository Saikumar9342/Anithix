'use client';
import {Button} from '@/components/ui/button';
import {useEffect,useId,useMemo,useRef,useState,type ChangeEvent,type FormEvent} from 'react';
import {ArrowRight,Boxes,Check,ChevronRight,Code2,Download,FolderPlus,Globe2,Monitor,Plus,ShieldCheck,Smartphone,Upload,Unplug,Settings2,Link2,FileCode2,LockKeyhole} from 'lucide-react';
import {useBrand} from '@/components/brand/BrandProvider';
import {ProductIcon} from '@/components/brand/ProductVisual';
import {PRODUCT_RUNTIME} from '@/components/brand/StudioConnections';
import {isRealEmbedEnabled} from '@/components/brand/RealAppPreview';
import {PRODUCT_IDS,type UiProductId} from '@/lib/ui-contract/ui-consumer.mjs';
import {CAPABILITY_FAMILIES,createProjectDraft,validateProjectDraft,type Family,type Platform} from '@/lib/studio-platform/registry';
import {createProjectBundle,exportProjectBundle,importProjectBundle,validateProjectBundle,MAX_DRAFTS,MAX_BUNDLE_BYTES,type ProjectBundle} from '@/lib/studio-platform/project-bundle';
import ProjectIntegrations from '@/lib/studio-platform/ProjectIntegrations';
import {createProjectConfiguration,validateProjectConfiguration,type ProjectConfiguration} from '@/lib/studio-platform/integrations';
import './project-workshop.css';
import {Input} from '@/components/ui/input';
import {RadioGroup,RadioGroupItem} from '@/components/ui/radio-group';
import {StudioSelect} from '@/components/ui/studio-select';

type Props={selectedProduct:UiProductId;onOpenProduct:(id:UiProductId)=>void};
type Section='appearance'|'integration'|'connect';
const names=(s:string)=>s.replace(/([a-z])([A-Z])/g,'$1 $2').replace(/-/g,' ').replace(/^./,x=>x.toUpperCase());
const groups:{label:string;families:Family[]}[]=[
 {label:'Structure',families:['navigation','layout','density','spacing']},
 {label:'Appearance',families:['radius','typography','colorScheme','elevation','motion']},
 {label:'Components',families:['cardStyle','buttonStyle','tabStyle','inputStyle','chipStyle','modalStyle','tableStyle','loadingStyle','toastStyle','iconStyle','focusStyle']},
];
const recordedStack:Record<UiProductId,readonly string[]>={
 atom:['Flutter','Firebase'],
 orbis:['React','Firebase authentication','Supabase','FastAPI'],
 graviton:['React','Python / FastAPI'],
 lumen:['Next.js','Firebase'],
 forge:['Node.js / Express','Ollama'],
 univault:['Flutter','Firebase'],
 pulse:['Electron','Python'],
};
const platforms:{id:Platform;label:string;Icon:typeof Globe2}[]=[{id:'web',label:'Web',Icon:Globe2},{id:'mobile',label:'Mobile',Icon:Smartphone},{id:'desktop',label:'Desktop',Icon:Monitor}];
const sections:{id:Section;label:string;Icon:typeof Settings2}[]=[{id:'appearance',label:'Appearance',Icon:Settings2},{id:'integration',label:'Services',Icon:Link2},{id:'connect',label:'Connect app',Icon:ShieldCheck}];
export default function ProjectWorkshop({selectedProduct,onOpenProduct}:Props){
 const {manifest}=useBrand();
 const [drafts,setDrafts]=useState<ProjectBundle[]>([]),[active,setActive]=useState<string|null>(null),[section,setSection]=useState<Section>('appearance');
 const [builtin,setBuiltin]=useState<UiProductId>(selectedProduct),[builtinSection,setBuiltinSection]=useState<'overview'|'services'>('overview'),[builtinConfigs,setBuiltinConfigs]=useState<Partial<Record<UiProductId,ProjectConfiguration>>>({});
 useEffect(()=>{setBuiltin(selectedProduct);setBuiltinSection('overview')},[selectedProduct]);
 const builtinConfig=useMemo(()=>builtinConfigs[builtin]??createProjectConfiguration(builtin),[builtin,builtinConfigs]);
 const [creating,setCreating]=useState(false),[name,setName]=useState(''),[id,setId]=useState(''),[platform,setPlatform]=useState<Platform>('web'),[origin,setOrigin]=useState(''),[notice,setNotice]=useState('');
 const input=useRef<HTMLInputElement>(null),formId=useId();
 const draft=drafts.find(b=>b.project.id===active);
 const selected=manifest.products[builtin],runtime=PRODUCT_RUNTIME[builtin];
 function openDraft(bundle:ProjectBundle){setActive(bundle.project.id);setSection('appearance');setCreating(false);setNotice('');}
 function update(bundle:ProjectBundle){const safe=validateProjectBundle(bundle);if(!safe){setNotice('The draft is invalid; no changes saved.');return;}setDrafts(prev=>prev.map(b=>b.project.id===safe.project.id?safe:b));}
 function newProject(e:FormEvent){e.preventDefault();try{
   if(drafts.length>=MAX_DRAFTS||drafts.some(d=>d.project.id===id))throw Error();
   const b=createProjectBundle(createProjectDraft({id,name,platform,previewOrigin:platform==='web'?origin:null}));
   setDrafts(prev=>[...prev,b]);openDraft(b);setName('');setId('');setOrigin('');setNotice('Project draft created. No connection was opened.');
 }catch{setNotice('Use a unique, lowercase slug and a valid project name. Web projects need an exact HTTPS hostname; native projects do not. Maximum 20 drafts.');}}
 function suggest(family:Family,value:string){
   if(!draft)return;
   const suggested={...draft.project.suggested};
   if(value)Object.assign(suggested,{[family]:value});else delete suggested[family];
   const project=validateProjectDraft({...draft.project,suggested});
   if(project)update({...draft,project});
 }
 async function importBundle(e:ChangeEvent<HTMLInputElement>){
  const file=e.target.files?.[0];if(!file)return;
  try{
   if(file.size>MAX_BUNDLE_BYTES)throw Error();
   const bundle=importProjectBundle(await file.text());
   if(!bundle||drafts.length>=MAX_DRAFTS||drafts.some(d=>d.project.id===bundle.project.id))throw Error();
   setDrafts(prev=>[...prev,bundle]);openDraft(bundle);setNotice('Project JSON imported as a new session draft. No services or apps were connected.');
  }catch{setNotice('Import rejected: use a valid V2 metadata-only bundle with a unique project ID. Existing drafts are not overwritten.');}
  finally{if(input.current)input.current.value='';}
 }
 function download(){
   if(!draft)return;
   try{const url=URL.createObjectURL(new Blob([exportProjectBundle(draft)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download=draft.project.id+'-studio-project.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);setNotice('Complete project JSON exported. No secret values or runtime connection claims included.');}catch{setNotice('Export failed; review invalid draft fields.');}
 }
 function startCreate(){setCreating(true);setActive(null);setNotice('');}
 return <section className="pw-root" aria-label="Project workshop">
  <header className="pw-title"><div><span className="pw-kicker"><Boxes size={16}/> Anithix · development workspace</span><h1>Projects</h1><p>Design, configure and prepare real products to connect.</p></div><div className="pw-actions"><Button variant="outline" size="studio" className="pw-button" onClick={()=>input.current?.click()} type="button"><Upload size={16}/> Import project</Button><Button variant="default" size="studio" type="button" className="pw-button pw-primary" onClick={startCreate}><Plus size={18}/> New project</Button><input type="file" ref={input} className="pw-visually-hidden" accept=".json,application/json" aria-label="Import full project JSON" onChange={importBundle}/></div></header>
  <div role="status" aria-live="polite" className="pw-notice">{notice}</div>
  <div className="pw-layout">
   <aside className="pw-sidebar" aria-label="Product registry">
    <div className="pw-group-head"><span>Existing products</span><span>{PRODUCT_IDS.length}</span></div>
    <div className="pw-list">{PRODUCT_IDS.map(pid=>{
     const brand=manifest.products[pid],r=PRODUCT_RUNTIME[pid],enabled=isRealEmbedEnabled(pid);
     return <Button variant="ghost" size="studio" key={pid} type="button" className="pw-row" aria-pressed={!active&&!creating&&builtin===pid} onClick={()=>{setActive(null);setCreating(false);setNotice('');setBuiltin(pid);setBuiltinSection('overview')}}><ProductIcon id={pid} brand={brand}/><span><strong>{brand.name}</strong><small>{r.kind}</small></span><span className={'pw-dot '+(enabled?'pw-enabled':'')} title={enabled?'Preview capability enabled':'Runtime connection not enabled'} aria-label={enabled?'Preview capability enabled':'Runtime connection not enabled'}/><ChevronRight size={15}/></Button>
    })}</div>
    <div className="pw-group-head pw-draft-head"><span>Session drafts</span><span>{drafts.length}/{MAX_DRAFTS}</span></div>
    {drafts.length?<div className="pw-list">{drafts.map(bundle=>{const P=platforms.find(p=>p.id===bundle.project.platform)!.Icon;return <Button variant="ghost" size="studio" type="button" className="pw-row" aria-pressed={active===bundle.project.id} key={bundle.project.id} onClick={()=>openDraft(bundle)}><span className="pw-custom-icon"><P size={19}/></span><span><strong>{bundle.project.name}</strong><small>{bundle.project.id}</small></span><span className="pw-dot"/><ChevronRight size={15}/></Button>})}</div>:<div className="pw-empty"><FolderPlus size={20}/><p>No new project drafts yet.</p><Button variant="ghost" size="studio" type="button" onClick={startCreate}>Create your first draft <ArrowRight size={14}/></Button></div>}
    <div className="pw-private"><LockKeyhole size={16}/><span>Session only. Download a project JSON before closing Studio. No raw secrets are accepted.</span></div>
   </aside>
   <div className="pw-main">
    {creating?<div className="pw-content"><div className="pw-content-title"><span className="pw-custom-icon pw-large"><FolderPlus size={25}/></span><div><span className="pw-kicker">Step 1 · identify project</span><h2>Set up a project</h2><p>Choose the actual platform and its deployment origin.</p></div></div><form className="pw-create-form" onSubmit={newProject}>
     <label htmlFor={formId+'-name'}>Project name<Input id={formId+'-name'} maxLength={80} required value={name} onChange={e=>setName(e.target.value)} placeholder="My application"/></label>
     <label htmlFor={formId+'-id'}>Project slug<Input id={formId+'-id'} maxLength={48} required value={id} onChange={e=>setId(e.target.value)} placeholder="my-application"/><small>Lowercase letters, digits and hyphens. Cannot reuse an existing product ID.</small></label>
     <fieldset className="pw-platforms"><legend>Platform</legend><RadioGroup aria-label="Platform" value={platform} onValueChange={(v:string)=>setPlatform(v as Platform)} className="pw-platform-radio">{platforms.map(({id:pid,label,Icon})=><label key={pid} className="pw-platform" data-active={platform===pid}><RadioGroupItem aria-label={label} value={pid}/><Icon size={21}/><span>{label}</span></label>)}</RadioGroup></fieldset>
     {platform==='web'?<label htmlFor={formId+'-origin'}>Deployment origin<Input required id={formId+'-origin'} maxLength={253} type="url" value={origin} onChange={e=>setOrigin(e.target.value)} placeholder="https://app.example.com"/><small>Exact public HTTPS hostname, no path, port, credentials or private IP. Recording it does not open a connection.</small></label>:<p className="pw-inline-help"><Monitor size={17}/> Native applications use a local adapter. A website will not be substituted.</p>}
     <div className="pw-actions pw-form-actions"><Button variant="outline" size="studio" type="button" className="pw-button" onClick={()=>setCreating(false)}>Cancel</Button><Button variant="default" size="studio" className="pw-button pw-primary" type="submit">Create draft <ArrowRight size={16}/></Button></div></form></div>:draft?<div className="pw-content"><div className="pw-content-title"><span className="pw-custom-icon pw-large"><Code2 size={25}/></span><div><span className="pw-kicker">Draft workspace · {names(draft.project.platform)}</span><h2>{draft.project.name}</h2><p>{draft.project.previewOrigin??'Native runtime · no browser origin'}</p></div><Button variant="outline" size="studio" type="button" className="pw-button pw-export" onClick={download}><Download size={15}/> Export project JSON</Button></div>
     <ol className="pw-stepper" aria-label="Project preparation"><li><Check size={14}/> Identified</li><li aria-current={section==='appearance'||section==='integration'?'step':undefined}><Settings2 size={14}/> Configure</li><li aria-current={section==='connect'?'step':undefined}><Unplug size={14}/> Adapter not connected</li></ol>
     <nav className="pw-sections" aria-label="Project tools">{sections.map(({id:s,label,Icon})=><Button variant="ghost" size="studio" key={s} type="button" aria-pressed={section===s} onClick={()=>setSection(s)}><Icon size={17}/>{label}</Button>)}</nav>
     {section==='appearance'?<div className="pw-settings"><div className="pw-setting-head"><h3>Appearance proposals</h3><p>Choose any of 20 safe setting families. Values are proposals only; the actual app must declare and bind supported values. No live changes happen here.</p></div>{groups.map(g=><div key={g.label} className="pw-setting-group"><h4>{g.label}</h4>{g.families.map(family=><label key={family} className="pw-setting-row"><span>{names(family)}</span><StudioSelect label={names(family)} value={draft.project.suggested[family]??''} onValueChange={v=>suggest(family,v)} options={[{value:"",label:"App default"},...CAPABILITY_FAMILIES[family].map(value=>({value,label:names(value)}))]}/></label>)}</div>)}<div className="pw-actions"><Button variant="default" size="studio" className="pw-button pw-primary" onClick={()=>setSection('integration')} type="button">Configure services <ArrowRight size={16}/></Button></div></div>:section==='integration'?<div className="pw-integration"><p className="pw-inline-help"><FileCode2 size={16}/> For one complete portable project configuration, use Export project JSON above. The services editor also supports metadata-only import/export.</p><ProjectIntegrations key={draft.project.id} projectId={draft.project.id} configuration={draft.configuration} onChange={configuration=>update({...draft,configuration})}/><div className="pw-actions"><Button variant="default" size="studio" type="button" className="pw-button pw-primary" onClick={()=>setSection('connect')}>Connection setup <ArrowRight size={16}/></Button></div></div>:<div className="pw-connect"><div className="pw-inline-help"><ShieldCheck size={19}/><div><strong>Secure runtime connection required</strong><p>No iframe, network request, authentication or publishing is performed from this draft.</p></div></div>{draft.project.platform==='web'?<><h3>Install the web adapter in your real app</h3><ol><li><strong>Build a dedicated read-only route.</strong><p>Implement <code>/studio-preview</code> in the deployed product; enforce its own authorized session before mounting real components.</p></li><li><strong>Restrict both application origins.</strong><p>Product CSP frame-ancestors must allow only <code>https://studio.anithix.com</code> for that route; normal routes remain protected. Studio must independently approve the exact child origin <code>{draft.project.previewOrigin}</code> in its reviewable frame-src allowlist.</p></li><li><strong>Register supported options.</strong><p>Install <code>registerStudioAdapter</code> from the reviewed Studio V2 SDK. Bind only actual UI options, accept only fresh nonce/origin/source/request handshake, and acknowledge successful application.</p></li><li><strong>Test before activation.</strong><p>Verify authentication, read-only behavior, CSP, foreign messages, close/reset and responsive rendering in an authorized isolated deployment.</p></li></ol></>:<><h3>Install a native consumer</h3><ol><li><strong>Use the project JSON as a proposal.</strong><p>Import locally using the native application’s explicit supported-token validator. No browser emulation or device monitoring is provided.</p></li><li><strong>Bind supported appearance settings.</strong><p>Implement bounded local design tokens with accessibility, offline fallbacks, and reduced-motion preference.</p></li><li><strong>Verify on the actual device.</strong><p>Build, test and authenticate independently of Studio. Do not send native records, screen activity or tokens to Studio.</p></li></ol></>}<div className="pw-actions"><Button variant="outline" size="studio" type="button" className="pw-button" onClick={download}><Download size={16}/> Export project JSON</Button><span className="pw-locked"><LockKeyhole size={15}/> Activation unavailable until reviewed integration</span></div></div>}
    </div> :<div className="pw-content"><div className="pw-content-title"><ProductIcon id={builtin} brand={selected}/><div><span className="pw-kicker">Existing product</span><h2>{selected.name}</h2><p>{runtime.source}</p></div><Button variant="default" size="studio" className="pw-button pw-primary pw-export" onClick={()=>onOpenProduct(builtin)} type="button">Open Canvas <ArrowRight size={16}/></Button></div>
     <nav className="pw-sections" aria-label="Existing product tools"><Button variant="ghost" size="studio" type="button" aria-pressed={builtinSection==='overview'} onClick={()=>setBuiltinSection('overview')}><Monitor size={17}/> Overview</Button><Button variant="ghost" size="studio" type="button" aria-pressed={builtinSection==='services'} onClick={()=>setBuiltinSection('services')}><Link2 size={17}/> Services & environment</Button></nav>
     {builtinSection==='services'?<div className="pw-integration"><p className="pw-inline-help"><ShieldCheck size={16}/> Owner session metadata only. Existing V1 publication settings are independent. No service shows healthy until an authorized adapter verifies it.</p><ProjectIntegrations key={builtin} projectId={builtin} configuration={builtinConfig} onChange={configuration=>{const safe=validateProjectConfiguration(configuration,builtin);if(safe)setBuiltinConfigs(previous=>({...previous,[builtin]:safe}));}}/></div>:<div className="pw-existing"><p>{runtime.detail}</p><div className="pw-setting-row"><span>Runtime type</span><strong>{runtime.kind}</strong></div><div className="pw-setting-row"><span>Preview capability</span><strong>{isRealEmbedEnabled(builtin)?'Enabled · verify in Canvas':'Not enabled'}</strong></div><div className="pw-setting-row"><span>Appearance settings</span><strong>Existing V1 workflow</strong></div><div className="pw-setting-row"><span>Service metadata</span><strong>{builtinConfig.integrations.length} recorded · health unverified</strong></div><div className="pw-architecture"><div className="pw-architecture-title">Recorded architecture <small>Runtime health unverified</small></div><ul>{recordedStack[builtin].map(technology=><li key={technology}><span className="pw-dot"/>{technology}</li>)}</ul></div><p className="pw-inline-help"><ShieldCheck size={18}/>{runtime.next}</p><div className="pw-actions"><Button variant="outline" size="studio" className="pw-button" type="button" onClick={()=>setBuiltinSection('services')}>Configure services <ArrowRight size={16}/></Button></div></div>}</div>}
   </div>
  </div>
 </section>;
}
