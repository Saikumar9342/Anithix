'use client';
import {useState,type CSSProperties} from 'react';
import {Button} from '@/components/ui/button';
import {StudioSelect} from '@/components/ui/studio-select';
import {Slider} from '@/components/ui/slider';
import {Type,Palette,Check,RotateCcw} from 'lucide-react';
import {WEB_STYLE_RECIPES,NATIVE_STYLE_RECIPES} from './style-recipes.mjs';
import './style-playground.css';

type RecipePickerProps={platform:'web'|'native';onApply:(id:string)=>void;disabled?:boolean};
export function StyleRecipePicker({platform,onApply,disabled=false}:RecipePickerProps){
 const catalogue=platform==='web'?WEB_STYLE_RECIPES:NATIVE_STYLE_RECIPES;
 const [selected,setSelected]=useState(catalogue[0].id),[applied,setApplied]=useState('');
 const recipe=catalogue.find(r=>r.id===selected)??catalogue[0];
 return <section className="studio-style-recipes" aria-label={platform==='web'?'Web style recipes':'Native style recipes'}>
  <div className="studio-variation-heading"><Palette size={18}/><div><h3>Style recipes</h3><small>{catalogue.length} curated looks · {platform==='web'?'web tokens':'mobile geometry'}</small></div></div>
  <StudioSelect label={platform==='web'?'Choose web style recipe':'Choose native style recipe'} value={recipe.id} options={catalogue.map(r=>({value:r.id,label:r.label}))} onValueChange={v=>{setSelected(v);setApplied('')}} disabled={disabled}/>
  {'colors' in recipe?<div className="studio-recipe-palette" aria-label="Recipe palette">{recipe.colors.map((color,i)=><span key={i} style={{backgroundColor:color}} title={color}/>)}</div>:
   <div className="studio-recipe-native-shapes" aria-label="Recipe geometry"><span style={{borderRadius:Math.min(recipe.geometry.cardRadiusPx??18,28)}}/><span style={{borderRadius:Math.min(recipe.geometry.buttonRadiusPx??16,24)}}/><span style={{borderRadius:Math.min(recipe.geometry.fieldRadiusPx??10,24)}}/></div>}
  <p>{recipe.description}</p><Button type="button" variant="outline" className="studio-recipe-apply" disabled={disabled} onClick={()=>{onApply(recipe.id);setApplied(recipe.id)}}>{applied===recipe.id?<Check size={15}/>:<Palette size={15}/>} {applied===recipe.id?'Applied to draft':'Apply to draft'}</Button>
  <small className="studio-variation-note">Changes affect the current draft only, never published apps automatically.</small>
 </section>
}

// System stacks are previews, not new installable runtime fonts. No network font loads.
const TYPE_LOOKS=[
 {id:'system',label:'System sans',family:'system-ui, sans-serif',weight:650,tracking:-1,line:1.2},
 {id:'neo',label:'Neo-grotesk',family:'Arial, Helvetica, sans-serif',weight:700,tracking:-.8,line:1.18},
 {id:'humanist',label:'Humanist sans',family:'Segoe UI, Calibri, sans-serif',weight:600,tracking:-.2,line:1.3},
 {id:'geometric',label:'Geometric sans',family:'Century Gothic, Futura, Trebuchet MS, sans-serif',weight:600,tracking:0,line:1.25},
 {id:'serif',label:'Editorial serif',family:'Georgia, Times New Roman, serif',weight:500,tracking:-1.2,line:1.15},
 {id:'book',label:'Book serif',family:'Palatino Linotype, Book Antiqua, Palatino, serif',weight:500,tracking:0,line:1.32},
 {id:'classic',label:'Classic roman',family:'Times New Roman, Times, serif',weight:600,tracking:-.5,line:1.24},
 {id:'mono',label:'Technical mono',family:'Consolas, SFMono-Regular, Courier New, monospace',weight:600,tracking:-.7,line:1.25},
 {id:'rounded',label:'Rounded sans',family:'Arial Rounded MT Bold, Trebuchet MS, sans-serif',weight:700,tracking:-.4,line:1.25},
 {id:'condensed',label:'Condensed display',family:'Arial Narrow, Roboto Condensed, sans-serif',weight:750,tracking:-1.4,line:1.1},
 {id:'jersey-15',label:'Jersey 15',family:'"Jersey 15", system-ui, sans-serif',weight:400,tracking:0,line:1.15},
 {id:'mobile',label:'Mobile default',family:'Roboto, Arial, system-ui, sans-serif',weight:600,tracking:-.3,line:1.24}
] as const;
type FontId=typeof TYPE_LOOKS[number]['id'];
export function TypographyPlayground({platform='web'}:{platform?:'web'|'native'}){
 const initial=platform==='native'?TYPE_LOOKS[11]:TYPE_LOOKS[0];
 const [font,setFont]=useState<FontId>(initial.id),[size,setSize]=useState(platform==='native'?30:36),[weight,setWeight]=useState<number>(initial.weight),[tracking,setTracking]=useState<number>(initial.tracking),[line,setLine]=useState<number>(initial.line),[sample,setSample]=useState('Make room for ideas.');
 const look=TYPE_LOOKS.find(t=>t.id===font)??initial;
 function pick(id:string){const next=TYPE_LOOKS.find(t=>t.id===id);if(next){setFont(next.id);setWeight(next.weight);setTracking(next.tracking);setLine(next.line)}}
 function reset(){pick(initial.id);setSize(platform==='native'?30:36);setSample('Make room for ideas.')}
 const style={fontFamily:look.family,fontSize:size,fontWeight:weight,letterSpacing:tracking+'px',lineHeight:line} as CSSProperties;
 return <section className="studio-type-playground" aria-label={platform==='web'?'Web typography playground':'Mobile typography playground'}>
  <div className="studio-variation-heading"><Type size={18}/><div><h3>Typography playground</h3><small>{TYPE_LOOKS.length} type directions · local specimen</small></div><Button type="button" variant="ghost" size="studio" title="Reset typography" aria-label="Reset typography" onClick={reset}><RotateCcw size={15}/></Button></div>
  <StudioSelect label="Typography preview family" value={font} options={TYPE_LOOKS.map(t=>({value:t.id,label:t.label}))} onValueChange={pick}/>
  <div className="studio-type-specimen" data-platform={platform} aria-label="Typography hierarchy specimen" style={style}><small>01 / STUDIO</small><div className="studio-type-display">{sample||'Make room for ideas.'}</div><div className="studio-type-subtitle">A thoughtful workspace</div><p>Clear hierarchy and readable type bring your ideas into focus.</p><div className="studio-type-example">Aa Bb Cc 0123456789</div></div>
  <label className="studio-type-sample">Preview headline<input value={sample} maxLength={70} onChange={e=>setSample(e.target.value)}/></label>
  <div className="studio-type-controls">
   {([{label:'Type size',v:size,min:18,max:64,step:1,set:setSize,unit:'px'},{label:'Weight',v:weight,min:300,max:800,step:50,set:setWeight,unit:''},{label:'Tracking',v:tracking,min:-3,max:3,step:.1,set:setTracking,unit:'px'},{label:'Line height',v:line,min:1,max:1.8,step:.05,set:setLine,unit:''}]).map(c=><label key={c.label}><span>{c.label}<b>{Number(c.v.toFixed(2))}{c.unit}</b></span><Slider aria-label={c.label} min={c.min} max={c.max} step={c.step} value={[c.v]} onValueChange={v=>c.set(v[0])}/></label>)}
  </div><small className="studio-variation-note">Font stacks may fall back to installed system fonts. This is a local type experiment; only the adapter-supported fonts and registered tokens can be published.</small>
 </section>
}
