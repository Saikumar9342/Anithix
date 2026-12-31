'use client';
import {useState} from 'react';
import type {Composition} from './builder-model.mjs';
import {compileComposition,type Mapping} from '@/lib/lowcode/compile.mjs';
import {manifest} from '@/lib/lowcode/contract.mjs';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import {StudioSelect} from '@/components/ui/studio-select';
const endpoint='http://127.0.0.1:46327';
export function LowcodeReview({doc}:{doc:Composition}){
 const [open,setOpen]=useState(false),[map,setMap]=useState<Record<string,Mapping>>({}),[token,setToken]=useState(''),[revision,setRevision]=useState(0),[draftVersion,setDraftVersion]=useState(0),[rollback,setRollback]=useState('1'),[message,setMessage]=useState(''),[busy,setBusy]=useState(false);
 const [reviewed,setReviewed]=useState('');
 const patch=(id:string,value:Mapping)=>{setMap(m=>({...m,[id]:{...m[id],...value}}));setReviewed('')};
 const compile=()=>JSON.stringify(compileComposition(doc,map));
 async function transact(operation:'save'|'publish'|'rollback'|'state'){
  if(busy)return;setBusy(true);try{
   const definition=operation==='save'?compile():undefined;
   if(operation==='publish'&&(!reviewed||compile()!==reviewed))throw Error('Save and review the current definition first.');
   const res=await fetch(endpoint+'/'+operation,{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+token},body:JSON.stringify({revision,draftVersion,definition,target:Number(rollback),confirm:operation==='publish'||operation==='rollback'}),cache:'no-store',credentials:'omit',redirect:'error'});
   const data=await res.json();if(!res.ok)throw Error(data.error||'Review service rejected request');
   setRevision(data.revision);setDraftVersion(data.draftVersion);
   if(operation==='save')setReviewed(definition!);else if(operation!=='state')setReviewed('');
   setMessage(operation==='publish'?'Published local test revision '+data.revision:operation==='rollback'?'Restored as revision '+data.revision:operation==='save'?'Draft saved. Review then publish.':'Local review state loaded');
  }catch(e){setMessage(e instanceof Error?e.message:'Local publication failed')}finally{setBusy(false)}
 }
 return <div className="vb-settings" style={{padding:12,borderBottom:'1px solid var(--border)'}}><Button type="button" variant="outline" size="studio" onClick={()=>setOpen(!open)}>{open?'Hide':'Open'} runtime mappings · Local dev only</Button>{open&&<div><p>Compose supported components, bind registered read-only Orbis data, then review a test publication. No live deployment.</p>{doc.pages.map(p=><section key={p.id}><h3>{p.name}</h3>{p.blocks.filter(b=>['metric','table','input','button','alert'].includes(b.type)).map(b=>{const m=map[b.id]??{},query=m.query??'',cap=manifest.queries[query],fields=b.type==='metric'?cap?.metrics:cap?.fields;return <div key={b.id} style={{padding:8}}><b>{b.title} · {b.type}</b>{['metric','table','button'].includes(b.type)&&<StudioSelect label={b.title+' data source'} value={query} onValueChange={v=>patch(b.id,{query:v,fields:[]})} options={[{value:'',label:'None'},...Object.keys(manifest.queries).map(q=>({value:q,label:q}))]}/>}
 {fields&&['metric','table'].includes(b.type)&&<div>{fields.map(f=><label key={f} style={{marginRight:8}}><input type="checkbox" checked={m.fields?.includes(f)??false} onChange={e=>patch(b.id,{fields:e.target.checked?[...(m.fields??[]),f]:(m.fields??[]).filter(x=>x!==f)})}/>{f}</label>)}</div>}
 {b.type==='input'&&<label>Minimum characters<Input type="number" min={0} max={100} value={m.min??1} onChange={e=>patch(b.id,{min:Number(e.target.value)})}/></label>}
 {b.type==='alert'&&<><StudioSelect label={b.title+' condition field'} value={m.conditionField??''} onValueChange={v=>patch(b.id,{conditionField:v})} options={[{value:'',label:'Always'},...p.blocks.filter(x=>x.type==='input').map(x=>({value:x.id,label:x.title}))]}/><Input aria-label="Condition equals" value={m.conditionValue??''} onChange={e=>patch(b.id,{conditionValue:e.target.value})}/></>}</div>})}</section>)}
 <label>Local review session key<Input type="password" value={token} onChange={e=>setToken(e.target.value)} autoComplete="off"/></label><p>Revision {revision}, draft version {draftVersion}</p><Button type="button" disabled={busy||!token} onClick={()=>transact('state')}>Load review state</Button><Button type="button" disabled={busy||!token} onClick={()=>transact('save')}>Save runtime draft</Button><Button type="button" disabled={busy||!reviewed} onClick={()=>transact('publish')}>Review and publish locally</Button><label>Restore revision<Input type="number" min={1} value={rollback} onChange={e=>setRollback(e.target.value)}/></label><Button type="button" disabled={busy||!token} onClick={()=>transact('rollback')}>Confirm local rollback</Button><p role="status">{message}</p><p>Protected renderer: /studio-created/{doc.pages[0].id}</p></div>}</div>
}
