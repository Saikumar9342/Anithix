'use client';
import {useEffect,useState} from 'react';
import type {Composition} from './builder-model.mjs';
import {compileComposition,type Mapping} from '@/lib/lowcode/compile.mjs';
import {capabilityManifest,definitionHash,capabilityHash} from '@/lib/lowcode/contract.mjs';
import {atomManifest,compileAtomComposition,exportAtomComposition} from '@/lib/lowcode/atom-composition.mjs';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import './runtime-review.css';
import {StudioSelect} from '@/components/ui/studio-select';
const endpoint='http://127.0.0.1:46327';
export function LowcodeReview({doc,cloud=false}:{doc:Composition;cloud?:boolean}){
 const [open,setOpen]=useState(false),[map,setMap]=useState<Record<string,Mapping>>({}),[token,setToken]=useState(''),[revision,setRevision]=useState(0),[draftVersion,setDraftVersion]=useState(0),[rollback,setRollback]=useState('1'),[message,setMessage]=useState(''),[busy,setBusy]=useState(false);
 const atom=doc.product==='atom';const [version,setVersion]=useState(1);const allowV2=!atom&&(!cloud||process.env.NEXT_PUBLIC_ANITHIX_LOWCODE_CAPABILITY_V2==='1');const selectedVersion=allowV2?version:1,manifest=atom?atomManifest:capabilityManifest(selectedVersion);
 const [reviewed,setReviewed]=useState<{definition:string;hash:string;capabilityHash:string;revision:number;draftVersion:number}|null>(null);
 const patch=(id:string,value:Mapping)=>{setMap(m=>({...m,[id]:{...m[id],...value}}));setReviewed(null)};
 const compile=()=>JSON.stringify(atom?compileAtomComposition(doc,map):compileComposition(doc,map,selectedVersion));
 function exportNative(){try{const json=exportAtomComposition(doc,map);const url=URL.createObjectURL(new Blob([json],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='atom-runtime-composition-v1.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);setMessage('Validated Atom composition exported. No live app changes.')}catch(e){setMessage(e instanceof Error?e.message:'Invalid native definition')}}
 useEffect(()=>{if(!cloud)return;let active=true,stop:(()=>void)|undefined;void import('@/lib/firebase-brand-client').then(x=>x.listenBrandAuth(()=>{if(active){setReviewed(null);setRevision(0);setDraftVersion(0);}})).then(fn=>{if(active)stop=fn;else fn()}).catch(()=>{});return()=>{active=false;stop?.()}},[cloud]);
 let reviewReady=false;try{reviewReady=Boolean(reviewed&&compile()===reviewed.definition&&reviewed.revision===revision&&reviewed.draftVersion===draftVersion)}catch{/* Invalid edits cannot be reviewed */}
 async function transact(operation:'save'|'publish'|'rollback'|'state'){
  if(busy||atom)return;setBusy(true);if(operation==="state")setReviewed(null);try{
   const definition=operation==='save'?compile():undefined;
   if(operation==='publish'&&(!reviewed||compile()!==reviewed.definition||revision!==reviewed.revision||draftVersion!==reviewed.draftVersion))throw Error('Save and review the current definition first.');
   let authToken=token;
   if(cloud){const {loadBrandSdk,verifyBrandOwner}=await import('@/lib/firebase-brand-client');const {auth}=await loadBrandSdk();const user=auth.currentUser;if(!user)throw Error('Owner sign-in required');await verifyBrandOwner(user);authToken=await user.getIdToken();if(auth.currentUser?.uid!==user.uid)throw Error('Owner session changed');}
   const request=operation==='state'?{operation}:operation==='save'?{operation,revision,draftVersion,definition}:operation==='publish'?{operation,revision,draftVersion,hash:reviewed?.hash,capabilityHash:reviewed?.capabilityHash,confirm:true}:{operation,revision,draftVersion,target:Number(rollback),confirm:true};
   const res=await fetch(cloud?'/api/lowcode/v1/review':endpoint+'/'+operation,{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+authToken},body:JSON.stringify(request),cache:'no-store',credentials:cloud?'same-origin':'omit',redirect:'error'});
   const data=await res.json();if(!res.ok)throw Error(data.error||'Review service rejected request');
   setRevision(data.revision);setDraftVersion(data.draftVersion);
   if(operation==='save'){const hash=await definitionHash(JSON.parse(definition!));if(data.hash!==hash||data.capabilityHash!==await capabilityHash(selectedVersion)||data.revision!==revision||data.draftVersion!==draftVersion+1){setReviewed(null);throw Error('Saved draft integrity mismatch. Reload.')}setReviewed({definition:definition!,hash:data.hash,capabilityHash:data.capabilityHash,revision:data.revision,draftVersion:data.draftVersion});}else setReviewed(null);
   setMessage(operation==='publish'?(cloud?'Published private revision ':'Published local test revision ')+data.revision:operation==='rollback'?'Restored as revision '+data.revision:operation==='save'?'Draft saved. Review then publish.':'Local review state loaded');
  }catch(e){setMessage(e instanceof Error?e.message:'Local publication failed')}finally{setBusy(false)}
 }
 return <section className="runtime-review" aria-label="Runtime mappings">
  <div className="runtime-review-heading">
   <div><strong>Runtime mappings</strong><small>{atom?'Native proof · export only':cloud?'Private review only':'Local development only'} · No production changes until approved publication.</small></div>
   <Button type="button" variant="outline" size="studio" aria-expanded={open} onClick={()=>setOpen(!open)}>{open?'Hide':'Open'} runtime mappings · {atom?'Atom native export':cloud?'Private review':'Local dev only'}</Button>
  </div>
  {open&&<div className="runtime-review-content">
   <div className="runtime-summary">
    {atom?<strong>Atom native capability · version 1</strong>:<label>Runtime capability version<StudioSelect label="Runtime capability version" value={String(selectedVersion)} onValueChange={v=>{setVersion(Number(v));setReviewed(null)}} options={[{value:"1",label:"Version 1 · existing contract"},...(allowV2?[{value:"2",label:"Version 2 · read-only APIs and navigation"}]:[])]}/></label>}
    <div className="runtime-stats"><span>{Object.keys(manifest.queries).length} API operations</span><span>{manifest.screens?.length??0} existing screen destinations</span><span>Read-only</span></div>
    <p>Map supported components to registered data sources and validated actions. No arbitrary endpoints, executable code or credentials are stored in a definition.</p>
   </div>
   {doc.pages.map(p=><section key={p.id} className="runtime-screen"><h3>{p.name}</h3>
    {p.blocks.filter(b=>['metric','table','input','button','alert'].includes(b.type)).map(b=>{
     const m=map[b.id]??{},query=m.query??'',cap=manifest.queries[query],fields=b.type==='metric'?cap?.metrics:cap?.fields;
     return <div key={b.id} className="runtime-block">
      <div className="runtime-block-title"><b>{b.title}</b><span>{b.type}</span></div>
      <div className="runtime-field-grid">
       {(['metric','table'].includes(b.type)||(b.type==='button'&&b.action==='none'))&&<label>Registered API operation<StudioSelect label={b.title+' data source'} value={query} onValueChange={v=>patch(b.id,{query:v,fields:[],screen:""})} options={[{value:'',label:'None'},...Object.keys(manifest.queries).map(q=>({value:q,label:q}))]}/></label>}
       {selectedVersion===2&&b.type==='button'&&b.action==='none'&&<label>Existing screen destination<StudioSelect label={b.title+' existing screen destination'} value={m.screen??''} onValueChange={v=>patch(b.id,{screen:v,query:"",fields:[]})} options={[{value:"",label:"None"},...(manifest.screens??[]).map(s=>({value:s,label:s}))]}/></label>}
       {fields&&['metric','table'].includes(b.type)&&<fieldset className="runtime-checks"><legend>Projected fields</legend>{fields.map(f=><label key={f}><input type="checkbox" checked={m.fields?.includes(f)??false} onChange={e=>patch(b.id,{fields:e.target.checked?[...(m.fields??[]),f]:(m.fields??[]).filter(x=>x!==f)})}/>{f}</label>)}</fieldset>}
       {b.type==='input'&&<><label className="runtime-check"><input type="checkbox" checked={m.required??true} onChange={e=>patch(b.id,{required:e.target.checked})}/> Required</label><label>Minimum characters<Input type="number" min={0} max={100} value={m.min??1} onChange={e=>patch(b.id,{min:Number(e.target.value)})}/></label><label>Maximum characters<Input type="number" min={0} max={100} value={m.max??100} onChange={e=>patch(b.id,{max:Number(e.target.value)})}/></label></>}
       {b.type==='alert'&&<><label>Condition field<StudioSelect label={b.title+' condition field'} value={m.conditionField??''} onValueChange={v=>patch(b.id,{conditionField:v})} options={[{value:'',label:'Always'},...p.blocks.filter(x=>x.type==='input').map(x=>({value:x.id,label:x.title}))]}/></label><label>Equals<Input aria-label="Condition equals" value={m.conditionValue??''} onChange={e=>patch(b.id,{conditionValue:e.target.value})}/></label></>}
      </div>
     </div>
    })}
   </section>)}
   <section className="runtime-review-footer">
    {atom?<><p>Export a validated native definition for the local Flutter proof. Publishing and authenticated data binding are not connected.</p><div className="runtime-actions"><Button type="button" onClick={exportNative}>Validate &amp; export Atom JSON</Button></div><p role="status">{message}</p></>:<>
    {!cloud&&<label>Local review session key<Input type="password" value={token} onChange={e=>{setToken(e.target.value);setReviewed(null)}} autoComplete="off"/></label>}
    <div className="runtime-stats"><span>Revision {revision}</span><span>Draft {draftVersion}</span>{reviewed&&<span>Reviewed hash: {reviewed.hash.slice(0,16)}</span>}</div>
    <div className="runtime-actions"><Button type="button" variant="outline" disabled={busy||(!cloud&&!token)} onClick={()=>transact('state')}>Load review state</Button><Button type="button" disabled={busy||(!cloud&&!token)} onClick={()=>transact('save')}>Save runtime draft</Button><Button type="button" disabled={busy||!reviewReady} onClick={()=>transact('publish')}>{cloud?"Review and publish privately":"Review and publish locally"}</Button></div>
    <div className="runtime-actions"><label>Restore revision<Input type="number" min={1} value={rollback} onChange={e=>setRollback(e.target.value)}/></label><Button type="button" variant="outline" disabled={busy||(!cloud&&!token)} onClick={()=>transact('rollback')}>{cloud?"Confirm rollback":"Confirm local rollback"}</Button></div>
    <p role="status">{message}</p><p>Protected renderer: /studio-created/{doc.pages[0].id}</p></>}
   </section>
  </div>}
 </section>
}
