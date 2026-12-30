'use client';
import {Button} from '@/components/ui/button';
import {useState} from 'react';
import {ChevronDown,Check,Info,RotateCcw} from 'lucide-react';
import {isExpandedUiOption,UI_ENUMS,type UiField} from '@/lib/ui-contract/ui-consumer.mjs';
import './variant-gallery.css';

export function VariantGallery({field,label,value,onChange,disabled,expandedReady,scope,format,options}:{field:UiField;label:string;value:string;onChange:(value:string)=>void;disabled:boolean;expandedReady:boolean;scope?:string;format:(value:string)=>string;options?:readonly string[]}){
 const [open,setOpen]=useState(false);
 const id='variant-'+field,choices=options||UI_ENUMS[field];
 return <div className="variant-control" data-field={field}><div className="variant-label"><span>{label}</span>{scope&&<span className="variant-help" title={scope} aria-label={scope}><Info size={13}/></span>}</div>
  <Button variant="outline" size="studio" type="button" className="variant-trigger" aria-label={'Choose '+label} aria-expanded={open&&!disabled} aria-controls={id} disabled={disabled} onClick={()=>setOpen(v=>!v)}><span className="variant-mini" data-family={field} data-choice={value||'default'}><i/><i/><i/></span><span><b>{value?format(value):'App default'}</b><small>{choices.length} options</small></span><ChevronDown size={15}/></Button>
  {open&&!disabled&&<div className="variant-panel" id={id} role="group" aria-label={label+' options'}>{scope&&<p>{scope}</p>}<Button variant="ghost" size="studio" type="button" className="variant-default" data-option-value="" aria-pressed={!value} onClick={()=>{onChange('');setOpen(false)}}><RotateCcw size={14}/> App default {!value&&<Check size={14}/>}</Button><div className="variant-grid">{choices.map(v=><Button variant="ghost" size="studio" type="button" key={v} data-option-value={v} aria-pressed={value===v} aria-label={format(v)+(!expandedReady&&isExpandedUiOption(field,v)?' (preview only)':'')} onClick={()=>{onChange(v);setOpen(false)}}><span className="variant-mini" data-family={field} data-choice={v}><i/><i/><i/></span><span>{format(v)}{!expandedReady&&isExpandedUiOption(field,v)&&<small>Preview only</small>}</span>{value===v&&<Check size={13}/>}</Button>)}</div></div>}
 </div>
}
