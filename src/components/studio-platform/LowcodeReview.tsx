'use client';
import {useEffect,useState} from 'react';
import type {Composition} from './builder-model.mjs';
import {compileComposition,type Mapping} from '@/lib/lowcode/compile.mjs';
import {manifest,definitionHash,capabilityHash} from '@/lib/lowcode/contract.mjs';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import {StudioSelect} from '@/components/ui/studio-select';
const endpoint='http://127.0.0.1:46327';
export function LowcodeReview({doc,cloud=false,getOwnerToken}:{doc:Composition;cloud?:boolean;getOwnerToken?:()=>Promise<string>}){
 const [open,setOpen]=useState(false),[map,setMap]=useState<Record<string,Mapping>>({}),[token,setToken]=useState(''),[revision,setRevision]=useState(0),[draftVersion,setDraftVersion]=useState(0),[rollback,setRollback]=useState('1'),[message,setMessage]=useState(''),[busy,setBusy]=useState(false);
 const [reviewed,setReviewed]=useState<{definition:string;hash:string;capabilityHash:string;revision:number;draftVersion:number}|null>(null);
 const patch=(id:string,value:Mapping)=>{setMap(m=>({...m,[id]:{...m[id],...value}}));setReviewed(null)};
 const compile=()=>JSON.stringify(compileComposition(doc,map));
 useEffect(()=>{if(!cloud||getOwnerToken)return;let active=true,stop:(()=>void)|undefined;void import('@/lib/firebase-brand-client').then(x=>x.listenBrandAuth(()=>{if(active){setReviewed(null);setRevision(0);setDraftVersion(0);}})).then(fn=>{if(active)stop=fn;else fn()}).catch(()=>{});return()=>{active=false;stop?.()}},[cloud,getOwnerToken]);
 let reviewReady=false;try{reviewReady=Boolean(reviewed&&compile()===reviewed.definition&&reviewed.revision===revision&&reviewed.draftVersion===draftVersion)}catch{/* Invalid edits cannot be reviewed */}
 async function transact(operation:'save'|'publish'|'rollback'|'state'){
  if(busy)return;setBusy(true);if(operation==="state")setReviewed(null);try{
   const definition=operation==='save'?compile():undefined;
   if(operation==='publish'&&(!reviewed||compile()!==reviewed.definition||revision!==reviewed.revision||draftVersion!==reviewed.draftVersion))throw Error('Save and review the current definition first.');
   let authToken=token;
   if(getOwnerToken){authToken=await getOwnerToken();}else if(cloud){const {loadBrandSdk,verifyBrandOwner}=await import('@/lib/firebase-brand-client');const {auth}=await loadBrandSdk();const user=auth.currentUser;if(!user)throw Error('Owner sign-in required');await verifyBrandOwner(user);authToken=await user.getIdToken();if(auth.currentUser?.uid!==user.uid)throw Error('Owner session changed');}
   const request=operation==='state'?{operation}:operation==='save'?{operation,revision,draftVersion,definition}:operation==='publish'?{operation,revision,draftVersion,hash:reviewed?.hash,capabilityHash:reviewed?.capabilityHash,confirm:true}:{operation,revision,draftVersion,target:Number(rollback),confirm:true};
   const res=await fetch(cloud?'/api/lowcode/v1/review':endpoint+'/'+operation,{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+authToken},body:JSON.stringify(request),cache:'no-store',credentials:cloud?'same-origin':'omit',redirect:'error'});
   const data=await res.json();if(!res.ok)throw Error(data.error||'Review service rejected request');
   setRevision(data.revision);setDraftVersion(data.draftVersion);
   if(operation==='save'){const hash=await definitionHash(JSON.parse(definition!));if(data.hash!==hash||data.capabilityHash!==await capabilityHash()||data.revision!==revision||data.draftVersion!==draftVersion+1){setReviewed(null);throw Error('Saved draft integrity mismatch. Reload.')}setReviewed({definition:definition!,hash:data.hash,capabilityHash:data.capabilityHash,revision:data.revision,draftVersion:data.draftVersion});}else setReviewed(null);
   setMessage(operation==='publish'?(cloud?'Published private revision ':'Published local test revision ')+data.revision:operation==='rollback'?'Restored as revision '+data.revision:operation==='save'?'Draft saved. Review then publish.':'Local review state loaded');
  }catch(e){setMessage(e instanceof Error?e.message:'Local publication failed')}finally{setBusy(false)}
 }
 return <div className="vb-settings" style={{padding:12,borderBottom:'1px solid var(--border)'}}><Button type="button" variant="outline" size="studio" onClick={()=>setOpen(!open)}>{open?'Hide':'Open'} runtime mappings · {cloud?'Private review':'Local dev only'}</Button>{open&&<div><p>Compose supported components, bind registered read-only Orbis data, then review a test publication. No live deployment.</p>{doc.pages.map(p=><section key={p.id}><h3>{p.name}</h3>{p.blocks.filter(b=>['metric','table','input','button','alert'].includes(b.type)).map(b=>{const m=map[b.id]??{},query=m.query??'',cap=manifest.queries[query],fields=b.type==='metric'?cap?.metrics:cap?.fields;return <div key={b.id} style={{padding:8}}><b>{b.title} · {b.type}</b>{['metric','table','button'].includes(b.type)&&<StudioSelect label={b.title+' data source'} value={query} onValueChange={v=>patch(b.id,{query:v,fields:[]})} options={[{value:'',label:'None'},...Object.keys(manifest.queries).map(q=>({value:q,label:q}))]}/>}
 {fields&&['metric','table'].includes(b.type)&&<div>{fields.map(f=><label key={f} style={{marginRight:8}}><input type="checkbox" checked={m.fields?.includes(f)??false} onChange={e=>patch(b.id,{fields:e.target.checked?[...(m.fields??[]),f]:(m.fields??[]).filter(x=>x!==f)})}/>{f}</label>)}</div>}
 {b.type==='input'&&<label>Minimum characters<Input type="number" min={0} max={100} value={m.min??1} onChange={e=>patch(b.id,{min:Number(e.target.value)})}/></label>}
 {b.type==='alert'&&<><StudioSelect label={b.title+' condition field'} value={m.conditionField??''} onValueChange={v=>patch(b.id,{conditionField:v})} options={[{value:'',label:'Always'},...p.blocks.filter(x=>x.type==='input').map(x=>({value:x.id,label:x.title}))]}/><Input aria-label="Condition equals" value={m.conditionValue??''} onChange={e=>patch(b.id,{conditionValue:e.target.value})}/></>}</div>})}</section>)}
 {!cloud&&<label>Local review session key<Input type="password" value={token} onChange={e=>{setToken(e.target.value);setReviewed(null)}} autoComplete="off"/></label>}<p>Revision {revision}, draft version {draftVersion}</p>{reviewed&&<p>Reviewed hash: {reviewed.hash.slice(0,16)}…</p>}<Button type="button" disabled={busy||(!cloud&&!token)} onClick={()=>transact('state')}>Load review state</Button><Button type="button" disabled={busy||(!cloud&&!token)} onClick={()=>transact('save')}>Save runtime draft</Button><Button type="button" disabled={busy||!reviewReady} onClick={()=>transact('publish')}>{cloud?"Review and publish privately":"Review and publish locally"}</Button><label>Restore revision<Input type="number" min={1} value={rollback} onChange={e=>setRollback(e.target.value)}/></label><Button type="button" disabled={busy||(!cloud&&!token)} onClick={()=>transact('rollback')}>{cloud?"Confirm rollback":"Confirm local rollback"}</Button><p role="status">{message}</p><p>Protected renderer: /studio-created/{doc.pages[0].id}</p></div>}</div>
}
