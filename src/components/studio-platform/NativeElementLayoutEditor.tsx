'use client';
import {useState} from 'react';
import {ArrowUp,ArrowDown} from 'lucide-react';
import {Button} from '@/components/ui/button';
import {Label} from '@/components/ui/label';
import {ELEMENT_WEIGHTS,ELEMENT_HEIGHTS,NATIVE_ELEMENT_DEFAULTS,validateNativeElementLayout,type NativeElementGroupId,type NativeElementLayout} from '@/lib/design-contract/native-elements.mjs';

const titles:Record<NativeElementGroupId,string>={workspace:'Home · workspace cards',story:'Content · story chapters',work:'Content · work chapters',profile:'Profile · feature cards',metrics:'Overview · live metrics'};
const names:Record<string,string>={projects:'Projects',content:'Content',resume:'Resume & CV',appearance:'Appearance',inquiries:'Inquiries',about:'About & Socials',hero:'Hero Section',expertise:'Work Expertise',skills:'Tech Stack & Skills',domain:'Domain Settings',premium:'Upgrade to Premium',messages:'Messages',visits:'Visits'};
export function NativeElementLayoutEditor({layout,onChange,disabled}:{layout?:NativeElementLayout;onChange:(value:NativeElementLayout)=>void;disabled:boolean}){
 const data=layout??NATIVE_ELEMENT_DEFAULTS;
 const [selected,setSelected]=useState<NativeElementGroupId>('workspace');
 const groups=Object.keys(data) as NativeElementGroupId[];
 const edit=(id:NativeElementGroupId,next:NativeElementLayout[NativeElementGroupId])=>onChange(validateNativeElementLayout({...data,[id]:next}));
 return <fieldset><legend>Individual native element placements</legend>
  <p className="native-caveat">Move real, allowlisted card roles between slots. Width weights and relative row heights are bounded; narrow screens retain accessible stacking. No element removal, action remapping or permissions are supported. Other screens and buttons are not independently mapped yet.</p>
  <Button type="button" variant="outline" disabled={disabled} onClick={()=>onChange(NATIVE_ELEMENT_DEFAULTS)}>Restore approved card placements</Button>
  <div className="native-registry-meta"><span>{groups.length} mapped placements</span><span>{groups.reduce((n,id)=>n+data[id].order.length,0)} card roles</span></div>
  <div className="native-registry-browser"><div className="native-registry-groups" aria-label="Card placement groups">{groups.map(id=><button type="button" key={id} aria-pressed={selected===id} onClick={()=>setSelected(id)}><span>{titles[id]}</span><small>{data[id].order.length}</small></button>)}</div><div className="native-registry-inspector">{[selected].map(id=>{const g=data[id];return <div key={id}><h3>{titles[id]}</h3>
    <p className="native-caveat">{id==='workspace'?'First two slots: upper row; remaining three: lower row.':id==='story'?'First slot: tall left card; other two: right column.':id==='metrics'?'One row of equal-height metrics.': 'One row of two cards.'}</p>
    {g.order.map((role,i)=><div key={role} className="native-tutorial-item"><div><b>{names[role]}</b><small>Slot {i+1}</small></div><div className="native-tutorial-order">
      <Button type="button" variant="outline" size="sm" aria-label={'Move '+names[role]+' earlier in '+id} disabled={disabled||i===0} onClick={()=>{const order=[...g.order];[order[i-1],order[i]]=[order[i],order[i-1]];edit(id,{...g,order})}}><ArrowUp size={15}/></Button>
      <Button type="button" variant="outline" size="sm" aria-label={'Move '+names[role]+' later in '+id} disabled={disabled||i===g.order.length-1} onClick={()=>{const order=[...g.order];[order[i+1],order[i]]=[order[i],order[i+1]];edit(id,{...g,order})}}><ArrowDown size={15}/></Button>
    </div></div>)}
    <div className="native-selects">{g.weights.map((value,i)=><div key={'w'+i}><Label htmlFor={id+'-w-'+i}>Width weight {i+1}</Label><select id={id+'-w-'+i} value={value} disabled={disabled} onChange={e=>edit(id,{...g,weights:g.weights.map((old,k)=>k===i?Number(e.target.value):old)})}>{ELEMENT_WEIGHTS.map(v=><option key={v}>{v}</option>)}</select></div>)}
    {g.heights.map((value,i)=><div key={'h'+i}><Label htmlFor={id+'-h-'+i}>Height {i+1} (% of tile base)</Label><select id={id+'-h-'+i} value={value} disabled={disabled} onChange={e=>edit(id,{...g,heights:g.heights.map((old,k)=>k===i?Number(e.target.value):old)})}>{ELEMENT_HEIGHTS.map(v=><option key={v}>{v}</option>)}</select></div>)}</div>
  </div>})}</div></div>
 </fieldset>;
}
