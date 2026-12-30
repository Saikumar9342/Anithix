'use client';
import {useEffect,useMemo,useState,type ReactNode,type CSSProperties} from 'react';
import {ArrowDown,ArrowLeft,ArrowRight,Box,Bell,Home,Heart,Star,Folder,Check,ChevronDown,ChevronRight,Clipboard,Code2,Download,Grid2X2,Layers,LayoutDashboard,Menu,Monitor,Plus,Search,Settings,Smartphone,Sparkles,X,Info,AlertCircle,AlertTriangle,CheckCircle,LoaderCircle,RefreshCw,PanelTop,Square,Type,Palette,BarChart3,SlidersHorizontal,MousePointer2,MessageSquare,Rows3} from 'lucide-react';
import {CATALOG,CATEGORIES,TOTAL_VARIANTS,defaultRecipes,filterCatalog,createRecipe,BUNDLES,createBundleRecipe,type LabId,type LabCategory,type LabEntry} from './component-catalog.mjs';
import {Button} from '@/components/ui/button';
import {Checkbox} from '@/components/ui/checkbox';
import {RadioGroup,RadioGroupItem} from '@/components/ui/radio-group';
import {Switch} from '@/components/ui/switch';
import {Slider} from '@/components/ui/slider';
import {Input} from '@/components/ui/input';
import {Label} from '@/components/ui/label';
import {Tabs,TabsList,TabsTrigger,TabsContent} from '@/components/ui/tabs';
import {ToggleGroup,ToggleGroupItem} from '@/components/ui/toggle-group';
import {StudioSelect} from '@/components/ui/studio-select';
import {Badge} from '@/components/ui/badge';
import {Card} from '@/components/ui/card';
import {Dialog,DialogContent,DialogTitle,DialogDescription,DialogTrigger} from '@/components/ui/dialog';
import {Alert,AlertTitle,AlertDescription} from '@/components/ui/alert';
import {Skeleton} from '@/components/ui/skeleton';
import {Accordion,AccordionItem,AccordionTrigger,AccordionContent} from '@/components/ui/accordion';
import './component-lab.css';
import './component-lab-glass.css';
import './component-lab-workbench.css';

const entries=Object.fromEntries(CATALOG.map(entry=>[entry.id,entry])) as Record<LabId,LabEntry>;
const icons={navigation:Menu,layout:LayoutDashboard,card:Layers,button:MousePointer2,input:Square,selection:SlidersHorizontal,tabs:PanelTop,data:Rows3,feedback:MessageSquare,overlay:Grid2X2,chart:BarChart3,motion:Sparkles,typography:Type,spacing:Palette,icons:Star};
const choice=['Overview','Library','Settings'];
const groupIcons=[LayoutDashboard,Layers,Settings];
type VariantProps={variant:string};
function Note({children}:{children:ReactNode}){return <p className="clab-spec-note" role="status">{children}</p>}
function Btn({children,onClick,disabled=false,kind='secondary'}:{children:ReactNode;onClick?:()=>void;disabled?:boolean;kind?:'secondary'|'primary'}){return <Button type="button" variant={kind==='primary'?'default':'outline'} className={'clab-btn '+kind} onClick={onClick} disabled={disabled}>{children}</Button>}
function NavigationSpec({variant}:VariantProps){
 const [selected,setSelected]=useState('Overview'),[menu,setMenu]=useState(false),[notifications,setNotifications]=useState(true);
 const nav=choice.map((name,i)=>{const I=groupIcons[i];return <Button variant="ghost" size="studio" type="button" key={name} className="clab-navitem" aria-label={name} aria-pressed={selected===name} onClick={()=>{setSelected(name);setMenu(false)}}><I size={18}/><span>{name}</span></Button>});
 return <div className={'clab-navigation nav-'+variant}><div className="clab-nav-head"><div className="clab-nav-logo"><span className="nav-example-mark"><Box size={17}/></span><b>Workspace</b></div>{variant==='mega'&&<Button variant="outline" size="studio" type="button" className="clab-btn" aria-expanded={menu} onClick={()=>setMenu(v=>!v)}>Browse <ChevronDown size={16}/></Button>}{variant==='breadcrumbs'?<span className="clab-crumbs"><span>Home</span><ChevronRight size={13}/><b>{selected}</b></span>:<small className="nav-example-tag">LOCAL EXAMPLE</small>}</div>
 <div className="clab-nav-body"><nav aria-label="Specimen navigation" className="clab-nav-links" hidden={variant==='mega'&&!menu}>{nav}</nav><section className="clab-nav-content"><span className="clab-kicker">WORKSPACE / {selected.toUpperCase()}</span><h4>{selected}</h4>
 {selected==='Overview'?<><p>Build, review and organize your design kit.</p><div className="nav-example-metrics"><article><small>Ready to use</small><strong>12</strong><span>Components</span></article><article><small>In review</small><strong>03</strong><span>Recipes</span></article></div><div className="nav-example-row"><Layers size={16}/><span><b>Design library</b><small>Explore the reusable pieces</small></span><Button variant="ghost" size="studio" type="button" className="nav-example-text" onClick={()=>setSelected('Library')}>View <ChevronRight size={14}/></Button></div></>:selected==='Library'?<><p>Explore the reusable elements in this example.</p><div className="nav-example-list">{[['Navigation','8 recipes'],['Buttons','8 recipes'],['Forms','8 recipes']].map(([name,meta])=><div className="nav-example-row" key={name}><Layers size={16}/><span><b>{name}</b><small>{meta}</small></span><Check size={15}/></div>)}</div></>:<><p>Adjust a local workspace preference.</p><div className="nav-example-row"><Bell size={18}/><span><b>Notifications</b><small>Example preference only</small></span><Switch aria-label="Example notifications" checked={notifications} onCheckedChange={setNotifications}/></div></>}
 </section></div></div>
}
/** Finite illustrative thumbnails: the actual interactive recipe is rendered on the canvas. */
function RecipeThumb({family,recipe,index}:{family:LabId;recipe:string;index:number}){
 const shape=(x:number,y:number,w:number,h:number,fill=false,rx=2)=> <rect x={x} y={y} width={w} height={h} rx={rx} fill={fill?'currentColor':'none'} stroke="currentColor" strokeWidth="1.2" opacity={fill ? .64 : .75}/>;
 const line=(x:number,y:number,x2:number,y2:number)=> <path d={'M'+x+' '+y+'L'+x2+' '+y2} stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" opacity=".65"/>;
 let body:ReactNode;
 switch(family){
 case 'navigation':switch(recipe){
 case 'sidebar':body=<>{shape(3,3,50,30)}{shape(6,6,11,24,true)}{line(23,13,46,13)}{line(23,19,40,19)}</>;break;
 case 'top':body=<>{shape(3,3,50,30)}{shape(6,6,44,7,true)}{line(13,19,45,19)}{line(13,25,36,25)}</>;break;
 case 'rail':body=<>{shape(3,3,50,30)}{shape(6,6,6,24,true)}{[10,18,26].map((y,i)=><circle key={i} cx="9" cy={y} r="1.1" fill="#151515"/>)}{line(18,13,46,13)}{line(18,20,40,20)}</>;break;
 case 'dock':body=<>{shape(3,3,50,30)}{shape(14,25,28,5,true,2)}{line(12,12,44,12)}{line(12,18,35,18)}</>;break;
 case 'mega':body=<>{shape(3,3,50,30)}{shape(6,6,44,5,true)}{shape(7,14,42,13)}{shape(10,17,10,7,true)}{shape(23,17,10,7,true)}{shape(36,17,10,7,true)}</>;break;
 case 'breadcrumbs':body=<>{shape(3,3,50,30)}{line(8,10,16,10)}<path d="M20 7l3 3-3 3m13-6 3 3-3 3" fill="none" stroke="currentColor"/>{line(26,10,31,10)}{line(39,10,47,10)}{line(10,20,43,20)}</>;break;
 case 'split':body=<>{shape(3,3,50,30)}{shape(6,6,10,24,true)}{shape(18,6,10,24)}{line(32,12,48,12)}{line(32,19,44,19)}</>;break;
 default:body=<>{shape(3,3,50,30)}{shape(7,7,42,9,false,4)}{shape(9,9,13,5,true,2)}{line(13,22,46,22)}{line(13,27,35,27)}</>;}break;
 case 'layout':body=<>{shape(3,3,50,30)}{recipe==='stack'||recipe==='strip'?<>{shape(7,7,42,7,true)}{shape(7,17,42,11)}</>:recipe==='mosaic'?<>{shape(7,7,19,20,true)}{shape(29,7,20,8)}{shape(29,18,20,9)}</>:<>{shape(7,7,index%2?22:14,20,true)}{shape(index%2?32:24,7,index%2?17:25,20)}</>}</>;break;
 case 'button':case 'input':case 'card':{const filled=['solid','filled','soft','tonal','raised','glass','accent'].includes(recipe);body=<>{shape(7,8,42,20,filled,recipe==='pill'?10:recipe==='sharp'?0:3)}{recipe==='split-border'&&line(38,9,38,27)}{recipe==='underline'||recipe==='accent'?line(10,28,46,28):line(17,18,38,18)}</>;break;}
 case 'selection':body=recipe==='radio'||recipe==='checkbox'?<>{[9,18,27].map((y,i)=><g key={i}>{recipe==='radio'?<circle cx="12" cy={y} r="3" fill={i===1?'currentColor':'none'} stroke="currentColor"/>:shape(9,y-3,6,6,i===1,1)}{line(21,y,42-i*4,y)}</g>)}</>:recipe==='switch'?<>{shape(4,12,24,12,true,6)}<circle cx="21" cy="18" r="5" fill="#151515"/>{line(34,18,48,18)}</>:recipe==='slider'?<>{line(8,18,49,18)}<circle cx="34" cy="18" r="4" fill="currentColor"/></>:<>{shape(7,11,42,14,false,5)}{shape(9,13,12,10,true,3)}{line(26,18,44,18)}</>;break;
 case 'tabs':body=<>{shape(3,6,50,25)}{recipe==='vertical'?shape(6,9,10,19,true):<>{shape(7,9,13,6,true)}{line(24,12,33,12)}{line(38,12,46,12)}</>}{line(19,22,44,22)}</>;break;
 case 'data':body=recipe==='grid'||recipe==='kanban'?<>{[7,29].map(x=><g key={x}>{shape(x,6,20,10,true)}{shape(x,19,20,10)}</g>)}</>:<>{shape(3,5,50,26)}{[11,17,23].map(y=><g key={y}>{line(8,y,44,y)}{line(47,y,49,y)}</g>)}</>;break;
 case 'overlay':body=<>{shape(3,3,50,30)}{recipe==='fullscreen'?shape(6,6,44,24,true):recipe==='sheet'?shape(31,6,19,24,true):recipe==='left'?shape(6,6,19,24,true):recipe==='bottom'?shape(6,20,44,10,true):shape(14,10,28,17,true)}</>;break;
 case 'feedback':body=recipe==='spinner'?<circle cx="28" cy="18" r="9" fill="none" stroke="currentColor" strokeWidth="3" strokeDasharray="40 16"/>:recipe==='skeleton'?<>{shape(7,7,42,6,true)}{shape(7,16,34,5,true)}{shape(7,24,21,5,true)}</>:<>{shape(5,8,46,20)}<circle cx="13" cy="18" r="4" fill="currentColor"/>{line(21,15,43,15)}{line(21,21,37,21)}</>;break;
 case 'chart':body=recipe==='donut'?<circle cx="28" cy="18" r="10" fill="none" stroke="currentColor" strokeWidth="5" strokeDasharray="42 21"/>:recipe==='line'||recipe==='area'||recipe==='sparkline'?<path d="M6 28L17 15L28 21L40 8L50 15" stroke="currentColor" strokeWidth="2" fill={recipe==='area'?'currentColor':'none'}/>:<>{[10,17,13,23,19].map((h,i)=><rect key={i} x={7+i*9} y={29-h} width="5" height={h} rx="1" fill="currentColor" opacity={i===3?1:.48}/>)}</>;break;
 case 'typography':body=<><text x="7" y="23" fontSize={index===0?23:index<3?18:13} fontWeight={index<3?700:400} fill="currentColor">Aa</text>{line(32,12,49,12)}{line(32,20,45,20)}</>;break;
 case 'icons':body=<>{shape(8,6,40,24,false,recipe==='rounded'?7:2)}<path d="M28 10l3 5 6 1-4 4 1 6-6-3-6 3 1-6-4-4 6-1Z" stroke="currentColor" strokeWidth={recipe==='bold'?2.5:1.5} fill={recipe==='filled'?'currentColor':'none'}/></>;break;
 case 'spacing':body=<>{shape(6,8,12,20,true)}{shape(38,8,12,20,true)}<path d="M20 18h16m-13-3-3 3 3 3m10-6 3 3-3 3" stroke="currentColor" fill="none"/><text x="28" y="11" fill="currentColor" fontSize="7" textAnchor="middle">{recipe.replace('space-','')}</text></>;break;
 case 'motion':body=<>{shape(6+index%3*2,9,13,18,true)}<path d="M22 18h14m-4-4 4 4-4 4" stroke="currentColor" strokeWidth="1.6" fill="none"/>{shape(39,9,11,18,false,3)}</>;break;
 default:body=shape(5,7,46,22);
 }
 return <svg className="lab-recipe-thumb" aria-hidden="true" viewBox="0 0 56 36" width="56" height="36">{body}</svg>
}
function SurfaceSpec({variant,layout=false}:{variant:string;layout?:boolean}){
 const [selected,setSelected]=useState('Content');
 const titles=['Content','Actions','Details'];
 return <div className={'clab-surfaces '+(layout?'layout-'+variant:'card-'+variant)}>{titles.map((title,i)=>{const Icon=[Layers,MousePointer2,Info][i];return <Button variant="ghost" size="studio" type="button" key={title} className="clab-surface" aria-pressed={title===selected} onClick={()=>setSelected(title)}><span className="clab-surface-icon"><Icon size={22}/></span><b>{title}</b><small>{['Primary information','Common tasks','Contextual notes'][i]}</small><span className="clab-card-check">{title===selected?<Check size={15}/>:<ChevronRight size={15}/>}</span></Button>})}<Note>{selected} selected</Note></div>
}
function ButtonSpec({variant}:VariantProps){
 const [count,setCount]=useState(0),[size,setSize]=useState('medium'),[disabled,setDisabled]=useState(false),[busy,setBusy]=useState(false);
 return <div className="clab-stack"><div className="clab-stage-center"><Button type="button" variant={variant==='outline'?'outline':variant==='ghost'?'ghost':'default'} className={'clab-example-button button-'+variant+' size-'+size} disabled={disabled||busy} onClick={()=>setCount(v=>v+1)}>{busy?<LoaderCircle className="clab-spin" size={17}/>:<Plus size={18}/>} {busy?'Working…':'Add item'}{variant==='split-border'&&<ArrowRight size={16}/>}</Button>{disabled&&<span className="clab-subtle">Disabled</span>}</div><div className="clab-inline-controls"><label>Size <StudioSelect label="Button size" value={size} onValueChange={setSize} options={['small','medium','large'].map(value=>({value,label:value}))}/></label><label><Checkbox aria-label="Disabled" checked={disabled} onCheckedChange={(v:boolean|"indeterminate")=>setDisabled(v===true)}/> Disabled</label><label><Checkbox aria-label="Busy" checked={busy} onCheckedChange={(v:boolean|"indeterminate")=>setBusy(v===true)}/> Busy</label></div><Note>{count} local {count===1?'action':'actions'} triggered</Note></div>
}
function InputSpec({variant}:VariantProps){
 const [text,setText]=useState(''),[submitted,setSubmitted]=useState(false),[disabled,setDisabled]=useState(false);
 const invalid=submitted&&!text.trim();
 return <div className="clab-stack clab-input-spec"><Card className="clab-input-spec-card" role="region" aria-label="Text input example">
  <div className="clab-field-intro"><h3>New project</h3><p>Give your workspace a recognizable name.</p></div>
  <form className="clab-form clab-input-form" onSubmit={e=>{e.preventDefault();setSubmitted(true)}} noValidate>
   <div className="clab-field-group">
    <Label htmlFor="clab-example-input">Project name</Label>
    <div data-disabled={disabled?'true':undefined} className={'clab-input-wrap input-'+variant+(invalid?' invalid':'')}>
     <Search size={17} aria-hidden="true"/>
     <Input id="clab-example-input" autoComplete="off" value={text} aria-invalid={invalid} aria-describedby="clab-input-help" placeholder="Enter a name" maxLength={80} disabled={disabled} onChange={e=>{setText(e.target.value);setSubmitted(false)}}/>
     {text&&!disabled&&<Button type="button" size="icon-sm" variant="ghost" aria-label="Clear text" onClick={()=>{setText('');setSubmitted(false)}}><X size={15}/></Button>}
    </div>
    <p id="clab-input-help" className={invalid?'clab-field-error':'clab-field-help'}>{invalid?<><AlertCircle size={14} aria-hidden="true"/> Enter a project name to continue.</>:'Choose a short, descriptive name.'}</p>
   </div>
   <div className="clab-input-actions"><Button type="submit" className="clab-btn primary" disabled={disabled}>Validate</Button><div className="clab-input-disable"><Checkbox id="clab-input-disabled" checked={disabled} onCheckedChange={(v:boolean|"indeterminate")=>{setDisabled(v===true);setSubmitted(false)}}/><Label htmlFor="clab-input-disabled">Disabled</Label></div></div>
  </form>
 </Card><Note>{submitted&&text.trim()?'Name accepted locally. Nothing saved.':'No information leaves this lab.'}</Note></div>
}
function SelectionSpec({variant}:VariantProps){
 const [multi,setMulti]=useState<string[]>(['Design']),[single,setSingle]=useState('Design'),[value,setValue]=useState(2),[on,setOn]=useState(true);
 const names=['Design','Build','Review'];const descriptions=['Create the visual direction','Implement the chosen design','Check quality and accessibility'];
 const toggle=(s:string)=>setMulti(values=>values.includes(s)?values.filter(v=>v!==s):[...values,s]);
 const title=variant==='switch'?'Notifications':variant==='slider'||variant==='stepper'?'Quantity':'Choose a workflow';
 const state=variant==='checkbox'||variant==='chips'?multi.join(', ')||'None':variant==='switch'?(on?'Enabled':'Disabled'):variant==='slider'||variant==='stepper'?String(value):single;
 return <div className="clab-stack"><Card className="clab-selection shadcn-selection" role="region" aria-labelledby="selection-spec-title"><div className="shadcn-selection-head"><h3 id="selection-spec-title">{title}</h3><p>{variant==='checkbox'?'Select any combination of workflow steps.':variant==='radio'?'Select exactly one workflow step.':variant==='switch'?'Choose whether to receive updates.':variant==='slider'||variant==='stepper'?'Choose a value between 0 and 10.':'Choose how to organize your workflow.'}</p></div>
 {variant==='checkbox'&&<div role="group" aria-label="Choose a workflow">{names.map((s,i)=><div className="shadcn-choice-row" key={s}><Checkbox id={'workflow-check-'+i} checked={multi.includes(s)} onCheckedChange={()=>toggle(s)}/><Label htmlFor={'workflow-check-'+i}>{s}<small>{descriptions[i]}</small></Label></div>)}</div>}
 {variant==='radio'&&<RadioGroup aria-label="Choose a workflow" value={single} onValueChange={setSingle}>{names.map((s,i)=><div key={s} className="shadcn-choice-row"><RadioGroupItem id={'workflow-radio-'+i} value={s}/><Label htmlFor={'workflow-radio-'+i}>{s}<small>{descriptions[i]}</small></Label></div>)}</RadioGroup>}
 {variant==='switch'&&<div className="shadcn-choice-row"><div style={{flex:1}}><Label htmlFor="workflow-switch">Activity updates<small>Show local workflow notifications.</small></Label></div><Switch id="workflow-switch" checked={on} onCheckedChange={setOn}/></div>}
 {variant==='chips'&&<ToggleGroup type="multiple" variant="outline" spacing={2} value={multi} onValueChange={setMulti} aria-label="Workflow steps">{names.map(s=><ToggleGroupItem value={s} key={s}>{s}{multi.includes(s)&&<Check size={13}/>}</ToggleGroupItem>)}</ToggleGroup>}
 {variant==='segmented'&&<ToggleGroup type="single" variant="outline" value={single} onValueChange={(v:string)=>v&&setSingle(v)} aria-label="Workflow steps">{names.map(s=><ToggleGroupItem value={s} key={s}>{s}</ToggleGroupItem>)}</ToggleGroup>}
 {variant==='select'&&<StudioSelect label="Workflow" value={single} onValueChange={setSingle} options={names.map(value=>({value,label:value}))}/>}
 {variant==='slider'&&<div className="clab-range"><Slider aria-label="Quantity" min={0} max={10} value={[value]} onValueChange={(v:number[])=>setValue(v[0])}/><output>{value}</output></div>}
 {variant==='stepper'&&<div className="clab-stepper"><Button type="button" variant="outline" size="icon" aria-label="Decrease quantity" disabled={value===0} onClick={()=>setValue(v=>v-1)}>−</Button><output aria-live="polite">{value}</output><Button type="button" variant="outline" size="icon" aria-label="Increase quantity" disabled={value===10} onClick={()=>setValue(v=>v+1)}>+</Button></div>}</Card><Note>Selection: {state}</Note></div>
}
function TabsSpec({variant}:VariantProps){
 const [active,setActive]=useState('Overview');const tabs=['Overview','Files','Notes'];
 return <Tabs className={'clab-tabs tab-'+variant} value={active} onValueChange={setActive} orientation={variant==='vertical'?'vertical':'horizontal'}><TabsList aria-label="Specimen sections" variant={variant==='underline'||variant==='line-top'?'line':'default'}>{tabs.map(t=><TabsTrigger key={t} value={t}>{t}</TabsTrigger>)}</TabsList>{tabs.map((t,i)=><TabsContent key={t} value={t}><h4>{t}</h4><p>{['A summary of the specimen.','File layout and organization.','Related context and documentation.'][i]}</p></TabsContent>)}</Tabs>
}

const RECORDS=[{name:'Color tokens',status:'Ready',kind:'Design',date:'Jan 1'},{name:'Button recipes',status:'Review',kind:'Component',date:'Jan 2'},{name:'Form patterns',status:'Draft',kind:'Component',date:'Jan 3'},{name:'Spacing guide',status:'Ready',kind:'Design',date:'Jan 4'}];
function DataSpec({variant}:VariantProps){
 const [q,setQ]=useState(''),[asc,setAsc]=useState(true);
 const data=RECORDS.filter(r=>(r.name+' '+r.status+' '+r.kind).toLowerCase().includes(q.toLowerCase())).sort((a,b)=>(asc?1:-1)*a.name.localeCompare(b.name));
 const badge=(s:string)=><Badge variant='outline' className={'clab-record-status '+s.toLowerCase()}>{s}</Badge>;
 const item=(r:typeof RECORDS[number])=><article className="clab-record" key={r.name}><b>{r.name}</b>{badge(r.status)}<small>{r.kind} · {r.date}</small></article>;
 return <div className="clab-data"><div className="clab-row"><label className="clab-mini-search"><Search size={15}/><Input aria-label="Filter specimen records" value={q} onChange={e=>setQ(e.target.value)} placeholder="Filter records"/></label><Btn onClick={()=>setAsc(v=>!v)}>Name {asc?'A–Z':'Z–A'}<ArrowDown size={14}/></Btn></div>{!data.length?<Note>No matching specimen records.</Note>:['table','striped','compact'].includes(variant)?<div className="clab-table-scroll"><table className={'clab-table table-'+variant}><caption>Specimen design records</caption><thead><tr><th scope="col">Name</th><th scope="col">Kind</th><th scope="col">Status</th></tr></thead><tbody>{data.map(r=><tr key={r.name}><th scope="row">{r.name}</th><td>{r.kind}</td><td>{badge(r.status)}</td></tr>)}</tbody></table></div>:variant==='kanban'?<div className="clab-kanban">{['Draft','Review','Ready'].map(s=><section key={s}><b>{s}</b>{data.filter(r=>r.status===s).map(item)}</section>)}</div>:variant==='accordion'?<Accordion type="single" collapsible className="clab-data-list">{data.map(r=><AccordionItem key={r.name} value={r.name}><AccordionTrigger>{r.name}{badge(r.status)}</AccordionTrigger><AccordionContent>{r.kind} · Updated {r.date}</AccordionContent></AccordionItem>)}</Accordion>:<div className={'clab-data-list records-'+variant}>{data.map(item)}</div>}<Note>{data.length} of {RECORDS.length} illustrative records</Note></div>
}
function FeedbackSpec({variant}:VariantProps){
 const [visible,setVisible]=useState(true);const [generation,setGeneration]=useState(0);
 useEffect(()=>{if(visible&&variant==='toast'){const t=setTimeout(()=>setVisible(false),3500);return()=>clearTimeout(t)}},[visible,variant,generation]);
 const icons={info:Info,success:CheckCircle,warning:AlertTriangle,error:AlertCircle,toast:CheckCircle};const text={info:['Heads up','Review a setting before continuing.'],success:['Ready','The local action completed.'],warning:['Review needed','One choice requires your attention.'],error:['Could not continue','Review the required input and retry.'],toast:['Specimen updated','This notice dismisses automatically.']};
 const I=Object.hasOwn(icons,variant)?icons[variant as keyof typeof icons]:undefined;const message=Object.hasOwn(text,variant)?text[variant as keyof typeof text]:undefined;
 return <div className="clab-stack"><div className="clab-feedback-stage">{visible&&(I&&message?<Alert className={'clab-alert alert-'+variant} role={variant==='error'?'alert':'status'}><I size={22}/><div><AlertTitle>{message[0]}</AlertTitle><AlertDescription>{message[1]}</AlertDescription></div><Button variant="ghost" size="icon" type="button" aria-label="Dismiss feedback" onClick={()=>setVisible(false)}><X size={17}/></Button></Alert>:variant==='skeleton'?<div className="clab-skeleton" role="status" aria-label="Loading placeholder"><Skeleton className="h-4 w-3/4"/><Skeleton className="h-4 w-full"/><Skeleton className="h-4 w-2/3"/></div>:variant==='spinner'?<div className="clab-empty" role="status"><LoaderCircle className="clab-spin" size={34}/><b>Loading specimen</b></div>:<div className="clab-empty"><Box size={38}/><b>No matching records</b><p>Try a different filter.</p></div>)}</div><Btn onClick={()=>{setVisible(v=>variant==='skeleton'||variant==='spinner'?!v:true);setGeneration(g=>g+1)}}>{variant==='skeleton'||variant==='spinner'?visible?'Complete loading':'Show loading':'Trigger feedback'}<RefreshCw size={15}/></Btn><Note>{visible?'Specimen state is visible.':'State dismissed or completed.'}</Note></div>
}
function OverlaySpec({variant}:VariantProps){
 const [result,setResult]=useState('Not opened');const [opened,setOpened]=useState(false);
 const close=(value:string)=>{setResult(value);setOpened(false)};
 return <div className="clab-stack"><Dialog open={opened} onOpenChange={(next:boolean)=>{setOpened(next);if(!next)setResult('Closed')}}><div className="clab-stage-center"><DialogTrigger asChild><Button type="button" className="clab-btn primary">Open {variant==='confirm'?'confirmation':'overlay'}<ArrowRight size={16}/></Button></DialogTrigger></div>
 <DialogContent showCloseButton={false} className={'clab-shadcn-dialog overlay-'+variant} onEscapeKeyDown={()=>setResult('Closed with Escape')}><div className="clab-dialog-content"><div className="clab-row"><DialogTitle>{variant==='confirm'?'Confirm local action?':'Specimen overlay'}</DialogTitle><Button type="button" size="icon" variant="ghost" aria-label="Close overlay" onClick={()=>close('Closed')}><X size={20}/></Button></div><DialogDescription>This focus-managed shadcn dialog does not change product data.</DialogDescription><div className="clab-row"><Btn onClick={()=>close('Cancelled')}>Cancel</Btn><Btn kind="primary" onClick={()=>close('Confirmed locally')}>Confirm</Btn></div></div></DialogContent></Dialog><Note>{opened?'Overlay open':result}</Note></div>
}

const VALUES=[26,54,39,72,49],LABELS=['A','B','C','D','E'];
function ChartSpec({variant}:VariantProps){
 const [selected,setSelected]=useState(3);const points=VALUES.map((v,i)=>[32+i*65,156-v*1.6]);const path=points.map((p,i)=>(i?'L':'M')+p.join(' ')).join(' ');const total=VALUES.reduce((a,b)=>a+b,0);let offset=0;
 return <div className="clab-chart"><div className="clab-chart-head"><div><span className="clab-kicker">Illustrative series</span><h4>{LABELS[selected]} · {VALUES[selected]}</h4></div><span className="clab-subtle">Values 0–100</span></div>{['bar','line','area','sparkline','donut'].includes(variant)?<svg viewBox="0 0 340 180" role="img" aria-label={variant+' chart of five illustrative values'}>{variant==='donut'?<><circle cx="170" cy="84" r="62" fill="none" stroke="#263642" strokeWidth="22"/>{VALUES.map((v,i)=>{const length=v/total*389.56;const start=offset;offset+=length;return <circle key={i} cx="170" cy="84" r="62" fill="none" stroke={i===selected?'#74e6ed':['#367586','#428a99','#4c9daf','#58b1c8','#6397bc'][i]} strokeWidth={i===selected?26:22} strokeDasharray={length+' '+(389.56-length)} strokeDashoffset={-start} transform="rotate(-90 170 84)"/>})}<text x="170" y="90" textAnchor="middle" fill="currentColor" fontSize="25">{VALUES[selected]}</text></>:<>{variant!=='sparkline'&&[34,74,114,154].map(y=><line key={y} x1="17" x2="323" y1={y} y2={y} stroke="#34454e" strokeDasharray="3 4"/>)}
 {variant==='bar'?VALUES.map((v,i)=><rect key={i} x={18+i*65} y={156-v*1.6} width="28" height={v*1.6} rx="4" fill={i===selected?'#74e6ed':'#396f7c'}/>):<>{variant==='area'&&<path d={path+' L292 156 L32 156 Z'} fill="#2f738050"/>}<path d={path} fill="none" stroke="#74e6ed" strokeWidth={variant==='sparkline'?4:3} strokeLinecap="round" strokeLinejoin="round"/>{points.map(([x,y],i)=><circle key={i} cx={x} cy={y} r={i===selected?7:4} fill={i===selected?'#f0fbff':'#74e6ed'}/>)}</>}{variant!=='sparkline'&&LABELS.map((x,i)=><text key={x} x={32+i*65} y="173" fill="#a8bfc6" fontSize="11" textAnchor="middle">{x}</text>)}</>}</svg>:variant==='heatmap'?<div className="clab-heatmap">{VALUES.map((v,i)=><div key={i} style={{'--intensity':v/100} as CSSProperties} data-active={selected===i}><b>{LABELS[i]}</b><strong>{v}</strong></div>)}</div>:<div className="clab-bars">{VALUES.map((v,i)=><div key={i}><span>{LABELS[i]}</span><div><i style={{width:v+'%'}} data-active={selected===i}/></div><b>{v}{variant==='progress'?'%':''}</b></div>)}</div>}<div className="clab-chart-choices" aria-label="Highlight illustrative value">{VALUES.map((v,i)=><Button variant="ghost" size="studio" type="button" key={i} aria-pressed={selected===i} onClick={()=>setSelected(i)}>{LABELS[i]} <small>{v}</small></Button>)}</div><Note>Specimen data only; not product analytics.</Note></div>
}
function MotionSpec({variant}:VariantProps){const [key,setKey]=useState(0);return <div className="clab-stack"><div className={'clab-motion-demo motion-'+variant} key={key}>{['01','02','03'].map((n,i)=><div key={n} style={{'--motion-index':i} as CSSProperties}><Sparkles size={24}/><b>{n}</b></div>)}</div><Btn onClick={()=>setKey(v=>v+1)}><RefreshCw size={15}/>Replay transition</Btn><Note>Animations are decorative. Operating-system reduced motion is respected.</Note></div>}
function TypographySpec({variant}:VariantProps){const [text,setText]=useState('Design for clarity.');return <div className="clab-stack"><div className={'clab-type type-'+variant}><span>{text||'Design for clarity.'}</span><small>ABCDEFGHIJKLMNOPQRSTUVWXYZ · 0123456789</small></div><label className="clab-type-edit">Preview text<Input maxLength={72} value={text} onChange={e=>setText(e.target.value)} /></label><Note>Role-based typography specimen, not customer content.</Note></div>}
function IconSpec({variant}:VariantProps){
 const [selected,setSelected]=useState('Home');
 const pictograms=[['Home',Home],['Notifications',Bell],['Favorites',Heart],['Starred',Star],['Folder',Folder]] as const;
 return <div className="clab-stack"><div className={'clab-icon-spec icons-'+variant}>{pictograms.map(([name,I])=><Button variant="ghost" size="studio" type="button" key={name} aria-label={name} aria-pressed={selected===name} onClick={()=>setSelected(name)}><I size={28} strokeWidth={variant==='outline'?1.35:variant==='bold'?2.6:variant==='rounded'?1.9:2} strokeLinecap={variant==='square'?'square':'round'} strokeLinejoin={variant==='square'?'miter':'round'}/><span>{name}</span></Button>)}</div><Note>{selected} selected · Lucide icon specimens only</Note></div>
}
function SpacingSpec({variant}:VariantProps){const value=Number(variant.replace('space-',''));return <div className="clab-stack"><div className="clab-spacing-ruler" style={{'--lab-gap':value+'px'} as CSSProperties}><div><Box size={20}/></div><span>{value}px</span><div><Box size={20}/></div></div><div className="clab-spacing-blocks" style={{gap:value}}>{[1,2,3].map(x=><div key={x}>Item {x}</div>)}</div><Note>{value}px spacing token between elements.</Note></div>}
function Specimen({id,variant}:{id:LabId;variant:string}){
 switch(id){case 'navigation':return <NavigationSpec variant={variant}/>;case 'layout':return <SurfaceSpec variant={variant} layout/>;case 'card':return <SurfaceSpec variant={variant}/>;case 'button':return <ButtonSpec variant={variant}/>;case 'input':return <InputSpec variant={variant}/>;case 'selection':return <SelectionSpec variant={variant}/>;case 'tabs':return <TabsSpec variant={variant}/>;case 'data':return <DataSpec variant={variant}/>;case 'feedback':return <FeedbackSpec variant={variant}/>;case 'overlay':return <OverlaySpec variant={variant}/>;case 'chart':return <ChartSpec variant={variant}/>;case 'motion':return <MotionSpec variant={variant}/>;case 'typography':return <TypographySpec variant={variant}/>;case 'icons':return <IconSpec variant={variant}/>;case 'spacing':return <SpacingSpec variant={variant}/>}
}
export function ComponentLab(){
 const [query,setQuery]=useState(''),[category,setCategory]=useState<LabCategory|'All'>('All'),[id,setId]=useState<LabId>('navigation'),[recipes,setRecipes]=useState(defaultRecipes),[device,setDevice]=useState<'wide'|'compact'>('wide'),[exportStatus,setExportStatus]=useState(''),[bundleId,setBundleId]=useState('calm'),[activeBundle,setActiveBundle]=useState<string|null>(null);
 const results=useMemo(()=>filterCatalog(query,category),[query,category]);const entry=entries[id],variant=entry.variants.find(v=>v.id===recipes[id])||entry.variants[0];const Icon=icons[id];const json=JSON.stringify(createRecipe(id,variant.id),null,2);const selectedBundle=BUNDLES.find(b=>b.id===bundleId)||BUNDLES[0];const overrides=activeBundle?CATALOG.filter(e=>recipes[e.id]!==BUNDLES.find(b=>b.id===activeBundle)?.recipes[e.id]).length:0;
 async function copy(){try{await navigator.clipboard.writeText(json);setExportStatus('Recipe copied. No settings changed.')}catch{setExportStatus('Clipboard unavailable. Download the recipe instead.')}}
 function saveFile(body:string,name:string){const blob=new Blob([body+'\n'],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),5000);setExportStatus('Recipe downloaded. No settings changed.')}
 function download(){saveFile(json,'anithix-'+id+'-'+variant.id+'.json')}
 function downloadBundle(){saveFile(JSON.stringify(createBundleRecipe(recipes),null,2),'anithix-component-bundle.json')}
 function applyBundle(){setRecipes({...selectedBundle.recipes});setActiveBundle(selectedBundle.id);setExportStatus('Local bundle applied. Edit any piece independently.')}
 const pick=(key:LabId)=>{setId(key);setExportStatus('')};
 const pickRecipe=(key:string)=>{if(entry.variants.some(v=>v.id===key)){setRecipes(r=>({...r,[id]:key}));setExportStatus('')}};
 const clearFilters=()=>{setQuery('');setCategory('All')};
 return <section className="clab clab-workbench-v3" aria-label="Component Lab">
  <header className="lab-topbar">
   <div className="lab-title"><span className="lab-title-icon"><Code2 size={22}/></span><div><h1>Component Lab<span>.</span></h1><p>{CATALOG.length} families <span>·</span> {TOTAL_VARIANTS} recipes <span>·</span> Local design kit</p></div></div>
   <div className="lab-bundle-bar clab-bundle-bar"><div className="clab-bundle-title"><Layers size={17}/><span><b>Design bundles</b><small>{activeBundle?BUNDLES.find(b=>b.id===activeBundle)?.label+' · '+overrides+' overrides':'Compose a local design kit'}</small></span></div><label><span className="clab-visually-hidden">Choose design bundle</span><StudioSelect label="Choose design bundle" value={bundleId} onValueChange={setBundleId} options={BUNDLES.map(b=>({value:b.id,label:b.label}))}/></label><Btn onClick={applyBundle} kind="primary">Apply local bundle</Btn><Btn onClick={downloadBundle}><Download size={15}/>Bundle JSON</Btn></div>
  </header>
  <div className="clab-workbench">
   <aside className="clab-catalog"><div className="clab-panel-head"><Layers size={17}/><b>Library</b><span>{results.length} / {CATALOG.length}</span></div><label className="clab-search"><Search size={16}/><Input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Find a component" aria-label="Search components" maxLength={120}/>{query&&<Button variant="ghost" size="studio" type="button" aria-label="Clear search" onClick={()=>setQuery('')}><X size={15}/></Button>}</label><label className="clab-filter"><span>Category</span><StudioSelect label="Component category" value={category} onValueChange={v=>setCategory(v as LabCategory|'All')} options={['All',...CATEGORIES].map(value=>({value,label:value}))}/></label>
    <label className="clab-mobile-library"><span>Component</span><StudioSelect label="Choose component" value={results.some(e=>e.id===id)?id:""} onValueChange={v=>{if(results.some(r=>r.id===v))pick(v as LabId)}} options={[{value:"",label:"Choose a matching component",disabled:true},...results.map(e=>({value:e.id,label:e.label}))]}/></label>{!results.some(e=>e.id===id)&&<div className="clab-filter-status"><span role="status">{results.length?'Current specimen is outside these filters.':'No components match.'}</span><Btn onClick={clearFilters}>Clear filters</Btn></div>}
    <nav aria-label="Component library">{CATEGORIES.map(c=>{const items=results.filter(e=>e.category===c);return items.length>0&&<section key={c}><h3>{c}</h3>{items.map(e=>{const I=icons[e.id];return <Button variant="ghost" size="studio" type="button" className="clab-catalog-item" key={e.id} aria-current={id===e.id?'true':undefined} onClick={()=>pick(e.id)}><I size={17}/><span>{e.label}</span><small>{e.variants.length}</small></Button>})}</section>})}</nav>
    <div className="lab-library-footer"><Info size={14}/><span>Choose and combine recipes. No product is modified.</span></div>
   </aside>
   <section className="clab-preview-panel lab-main-panel" aria-label="Component preview">
    <div className="lab-selection-head"><div className="lab-selection-copy"><span className="lab-breadcrumb">{entry.category} <ChevronRight size={12}/> {entry.label}</span><h2><Icon size={23}/>{variant.label}</h2><p>{variant.description}</p></div><div className="lab-selection-tools"><span className="lab-local-pill"><span/> Interactive specimen</span><div role="group" aria-label="Specimen width" className="clab-width"><Button variant="ghost" size="studio" type="button" aria-label="Wide specimen" aria-pressed={device==='wide'} onClick={()=>setDevice('wide')}><Monitor size={17}/></Button><Button variant="ghost" size="studio" type="button" aria-label="Compact specimen" aria-pressed={device==='compact'} onClick={()=>setDevice('compact')}><Smartphone size={17}/></Button></div></div></div>
    <section className="clab-inspector lab-recipe-gallery" aria-label="Component recipes"><div className="lab-recipes-heading"><span><b>Recipes</b> <small>{entry.variants.length} variants</small></span><Button variant="ghost" size="studio" type="button" className="clab-reset" disabled={variant.id===entry.variants[0].id} onClick={()=>{setRecipes(r=>({...r,[id]:entry.variants[0].id}));setExportStatus('')}}><RefreshCw size={14}/> Reset</Button></div>
     <div className="clab-recipes" role="group" aria-label={entry.label+' variants'}>{entry.variants.map((v,index)=><Button variant="ghost" size="studio" type="button" aria-pressed={v.id===variant.id} key={v.id} className="clab-recipe" onClick={()=>pickRecipe(v.id)} title={v.description}><RecipeThumb family={id} recipe={v.id} index={index}/><b>{v.label}</b>{v.id===variant.id&&<Check size={13} className="lab-recipe-check"/>}</Button>)}</div>
     <label className="clab-mobile-recipe"><span>Recipe</span><StudioSelect label="Choose recipe" value={variant.id} onValueChange={pickRecipe} options={entry.variants.map(v=>({value:v.id,label:v.label}))}/></label>
    </section>
    <div className="clab-canvas"><div className={'clab-stage stage-'+device} data-component={id} data-variant={variant.id}><div className="clab-stage-label"><span className="clab-dot"/> WORKING SPECIMEN <span className="lab-stage-caption">{entry.label} / {variant.label}</span></div><Specimen key={id+'-'+variant.id} id={id} variant={variant.id}/></div></div>
    <footer className="lab-bottom-bar"><span className="lab-canvas-status"><MousePointer2 size={15}/> {device==='compact'?'Compact':'Wide'} · local only</span><div className="lab-export-strip"><details className="clab-export-details"><summary><Code2 size={15}/><b>Recipe JSON</b><ChevronDown size={13}/></summary><pre>{json}</pre></details><Btn onClick={copy}><Clipboard size={15}/>Copy</Btn><Btn onClick={download} kind="primary"><Download size={15}/>JSON</Btn></div><p role="status" className="lab-export-status">{exportStatus}</p></footer>
   </section>
  </div>
 </section>
}
export default ComponentLab;
