'use client';
import {useId,useState} from 'react';
import {ArrowUpRight,Box,ChevronDown,Database,LayoutGrid,LockKeyhole,ShieldCheck,Workflow} from 'lucide-react';
import {Button} from '@/components/ui/button';
import {PRODUCT_RUNTIME,isNonWebCanvas} from '@/components/brand/StudioConnections';
import {NATIVE_CONTROL_DEFAULTS} from '@/lib/design-contract/native-controls.mjs';
import {NATIVE_ELEMENT_DEFAULTS} from '@/lib/design-contract/native-elements.mjs';
import {LAYER_PAGES} from '@/lib/preview-contract/page-layers.mjs';
import {manifest as runtimeManifest,manifestV2} from '@/lib/lowcode/contract.mjs';
import {atomManifest} from '@/lib/lowcode/atom-composition.mjs';
import type {UiProductId} from '@/lib/ui-contract/ui-consumer.mjs';
import './canvas-runtime-panel.css';

const nativeGroups=Object.keys(NATIVE_CONTROL_DEFAULTS.orders).length;
const nativeSlots=Object.values(NATIVE_CONTROL_DEFAULTS.orders).reduce((total,ids)=>total+ids.length,0);
const nativePlacements=Object.keys(NATIVE_ELEMENT_DEFAULTS).length;
const orbisPages=Object.values(LAYER_PAGES);
const orbisLayers=orbisPages.reduce((total,page)=>total+page.layers.length,0);
const atomLocal=process.env.NODE_ENV==='development'&&process.env.NEXT_PUBLIC_ANITHIX_ATOM_RUNTIME_LOCAL==='1';
const cloudReview=process.env.NEXT_PUBLIC_ANITHIX_LOWCODE_CLOUD==='1';
const ownerProbe=process.env.NEXT_PUBLIC_ANITHIX_LOWCODE_OWNER_PROBE==='1';
const localReview=process.env.NODE_ENV==='development'&&process.env.NEXT_PUBLIC_ANITHIX_LOWCODE_LOCAL==='1';
const localCapabilityV2=localReview&&process.env.NEXT_PUBLIC_ANITHIX_LOWCODE_CAPABILITY_V2==='1'&&!cloudReview;
const readable=(id:string)=>id.replace(/-/g,' ');

export function CanvasRuntimePanel({product,name,enabled,acknowledged,fieldCount,onExisting,onCompose,embedded=false}:{embedded?:boolean;product:UiProductId;name:string;enabled:boolean;acknowledged:boolean;fieldCount:number;onExisting?:()=>void;onCompose?:()=>void}){
 const [open,setOpen]=useState(embedded),panelId=useId();
 const [probeBusy,setProbeBusy]=useState(false),[probeStatus,setProbeStatus]=useState('');
 async function verifyRuntime(){
  if(probeBusy||!ownerProbe)return;setProbeBusy(true);setProbeStatus('');
  try{const {loadBrandSdk,verifyBrandOwner}=await import('@/lib/firebase-brand-client');const {auth}=await loadBrandSdk();const user=auth.currentUser;if(!user)throw Error('Sign in to Studio first.');await verifyBrandOwner(user);const token=await user.getIdToken();if(auth.currentUser?.uid!==user.uid)throw Error('Owner session changed.');
   const res=await fetch('/api/lowcode/v1/review',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify({operation:'state'}),cache:'no-store',credentials:'same-origin',redirect:'error'});
   if(!res.ok){setProbeStatus(res.status===401||res.status===403?'Fresh Google sign-in and authenticator verification required.':'Owner runtime verification unavailable. Publishing remains locked.');return;}
   const state=await res.json();if(auth.currentUser?.uid!==user.uid||!Number.isSafeInteger(state.revision)||!Number.isSafeInteger(state.draftVersion)||state.revision<0||state.draftVersion<0)throw Error('Invalid runtime state.');
   setProbeStatus('Verified: Studio owner and isolated configuration store. Publishing is locked.');
  }catch{setProbeStatus('Owner verification unavailable. Sign in again if needed. Publishing remains locked.');}finally{setProbeBusy(false);}
 }
 const native=product==='atom',runtime=product===runtimeManifest.product,web=!isNonWebCanvas(product);
 const displayedManifest=native&&atomLocal?atomManifest:localCapabilityV2?manifestV2:runtimeManifest;const queryEntries=Object.entries(displayedManifest.queries);
 const status=native?'Native registry':runtime?acknowledged?'Preview acknowledged':enabled?'Preview enabled':'Registry available':acknowledged?'Preview acknowledged':enabled?'Preview enabled':'Adapter pending';
 return <section className="canvas-runtime-panel" aria-label={name+' runtime capabilities'} data-runtime-product={product}>
  {!embedded&&<button className="canvas-runtime-toggle" type="button" aria-expanded={open} aria-controls={panelId} onClick={()=>setOpen(!open)}>
   <span className="canvas-runtime-icon"><Box size={17} aria-hidden="true"/></span>
   <span className="canvas-runtime-heading"><strong>Screens &amp; APIs</strong><small>{PRODUCT_RUNTIME[product].kind} · capabilities and safe authoring</small></span>
   <span className="canvas-runtime-status" data-acknowledged={acknowledged}>{status}</span><ChevronDown size={17} className="canvas-runtime-chevron" aria-hidden="true"/>
  </button>}
  <div id={panelId} className="canvas-runtime-content" hidden={!open&&!embedded}>
   <div className="canvas-runtime-intro"><div><small>PRODUCT CAPABILITIES</small><h2>{name} runtime</h2><p>See what Studio can configure now, and what still needs a product-owned adapter. Registered design metadata is not executable code.</p></div><span><ShieldCheck size={16}/> Safe registry only</span></div>
   <div className="canvas-runtime-grid">
    <article className="canvas-runtime-card"><header><LayoutGrid size={19}/><h3>Existing screens</h3><span>{native||runtime?'Registered':enabled?'Preview adapter':'Unverified'}</span></header>
     {native?<><div className="canvas-runtime-stat"><strong>{nativeGroups}</strong><span>control groups</span></div><p>{nativeSlots} bounded control slots · {nativePlacements} card placement groups. Editing keeps native actions, validation and entitlements unchanged.</p>{onExisting&&<Button size="studio" variant="outline" onClick={()=>{onExisting();setOpen(false)}}>Open screen controls <ArrowUpRight size={14}/></Button>}<small>Native registry is not device acknowledgment. Actual app application still requires renderer verification.</small></>:runtime?<><div className="canvas-runtime-stat"><strong>{orbisPages.length}</strong><span>registered screen maps</span></div><p>{orbisLayers} registered layer entries, {fieldCount} enabled appearance controls. Actual layer editing requires preview confirmation.</p><div className="canvas-runtime-list" aria-label="Registered Orbis screens">{orbisPages.map(page=><span key={page.path}>{page.title}</span>)}</div>{onExisting&&<Button size="studio" variant="outline" disabled={!enabled} onClick={()=>{onExisting();setOpen(false)}}>Open Arrange <ArrowUpRight size={14}/></Button>}</>:<><div className="canvas-runtime-empty"><LockKeyhole size={16}/> No verified screen mapping registry</div><p>Preview connection status does not establish control-level or screen-level support. An adapter must explicitly register those capabilities.</p></>}
    </article>
    <article className="canvas-runtime-card"><header><Database size={19}/><h3>Data &amp; APIs</h3><span>{runtime?'Allowlisted':native&&atomLocal?'Local proof':'Not registered'}</span></header>
     {runtime||native&&atomLocal?<><div className="canvas-runtime-stat"><strong>{queryEntries.length}</strong><span>{native?'Native proof v1':localCapabilityV2?'Staged v2':'v1'} read-only queries</span></div><div className="canvas-runtime-query-list">{queryEntries.map(([id,query])=><div key={id}><b>{readable(id)}</b><small>{query.fields.length?query.fields.join(', ')+' · ':''}{query.metrics.join(', ')||'No metrics'}</small></div>)}</div><small>{displayedManifest.actions.length} registered mutation actions. No user-supplied endpoint, credentials, scripts or database access.</small></>:<><div className="canvas-runtime-empty"><LockKeyhole size={16}/> No approved query manifest</div><p>{native?'Atom retains its existing native backend and authentication. Studio does not expose those endpoints as configurable API bindings.':'No query binding can run until this product registers a safe, authorized data adapter.'}</p></>}
    </article>
    <article className="canvas-runtime-card"><header><Workflow size={19}/><h3>New screens &amp; workflows</h3><span>{runtime?(cloudReview?'Private review':localCapabilityV2?'Local v2 authoring':localReview?'Local review':'Concept only'):native&&atomLocal?'Local export proof':web?'Concept only':'Not connected'}</span></header>
     {runtime?<><p>Compose a separate screen from supported components. Bound workflows validate inputs, refresh approved queries, navigate within the composition or display feedback.</p><div className="canvas-runtime-list" aria-label="Supported workflow actions">{['Validate','Refresh query','Navigate','Notice'].map(label=><span key={label}>{label}</span>)}</div><small>{cloudReview?'Private runtime review is enabled; owner authentication and validated draft review still apply.':localCapabilityV2?'Staged capability v2 authoring is available in local development only. The expanded query catalog is for the isolated editor, not the live application.':localReview?'The local development runtime review is enabled. It never updates the live product.':'Runtime mappings are not enabled in this release; Compose is a local concept and JSON export.'} No automatic alteration of existing product routes.</small></>:<><p>{native&&atomLocal?'Compose a native screen using supported Flutter blocks and export a validated definition for the local renderer proof. No cloud publication or live account data.':web?'Design a private concept and export JSON. There is no registered runtime compiler or workflow adapter for this product.':'New native routes, API bindings and workflows are not connected to production. Existing registered controls are separate from new-screen authoring.'}</p><small>No scripts, arbitrary API calls, credentials or live mutation.</small></>}
     {runtime&&ownerProbe&&<div><Button size="studio" variant="outline" disabled={probeBusy} onClick={()=>void verifyRuntime()}>{probeBusy?"Verifying…":"Verify private runtime"}</Button><small role="status">{probeStatus||"Read-only connection check. No draft, workflow, or product data is changed."}</small></div>}{onCompose&&(web||native&&atomLocal)&&<Button size="studio" variant="outline" onClick={()=>{onCompose();setOpen(false)}}>Open Compose <ArrowUpRight size={14}/></Button>}
    </article>
   </div>
  </div>
 </section>
}
