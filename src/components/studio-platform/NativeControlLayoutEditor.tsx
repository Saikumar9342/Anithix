'use client';
import {useState} from 'react';
import {Search, ArrowUp, ArrowDown} from 'lucide-react';
import {Button} from '@/components/ui/button';
import {Label} from '@/components/ui/label';
import {NATIVE_CONTROL_DEFAULTS,CONTROL_SIZE_CHOICES,validateNativeControlLayout,type NativeControlLayout,type NativeControlGroup,type NativeIconId} from '@/lib/design-contract/native-controls.mjs';
const titles:Record<NativeControlGroup,string>={navigation:'Bottom navigation',login:'Login actions',projectToolbar:'Projects toolbar',skillToolbar:'Skill detail toolbar',languageToolbar:'Language toolbar',projectIdentity:'Project editor · icon-first fields',projectDetails:'Project editor · detail fields',profileSafety:'Profile · account and safety',profileLegal:'Profile · legal links',contentWebsite:"Content · website utility rows",domainSections:"Domain · settings sections",resumeSections:"Resume · upload/progress/preview",resumePreview:"Resume · analysis cards",appearanceSections:"Appearance · settings sections",websiteThemes:"Appearance · theme options",membershipPlans:"Membership · plan cards",inquiryDetail:"Inquiries · detail actions",inquiryDeleteDialog:"Inquiries · delete confirmation",skillItemActions:"Skill · per-item toolbar",skillsManager:"Skills · page sections",languageRow:"Languages · per-row controls",languageContentMenu:"Languages · edit menu",onboardingSlide:"Onboarding · slide elements",onboardingFooter:"Onboarding · footer",profileFields:"Profile · personal-info controls",homeObjects:"Home – Object Gallery sections",homeClassic:"Home – classic sections",projectDetailBlocks:"Project detail – sections",projectDetailActions:"Project detail – links and actions",projectLegacyIdentity:"Legacy project title and cover",iconReviewActions:"Icon review actions",coverActions:"Cover draft actions",confirmationActions:"Shared confirmation buttons",projectMosaicSlots:"Project mosaic – span and position presets",editorSeo:"Edit SEO fields",editorHero:"Edit Hero fields",editorAbout:"Edit About fields",editorContact:"Edit Contact fields",editorSkills:"Edit Skills fields",editorExpertise:"Edit Expertise fields",editorNavbar:"Edit Navbar fields",editorProjectsPage:"Edit Projects page fields"};
const name=(id:string)=>id.replace(/([a-z])([A-Z])/g,'$1 $2').replace(/^./,a=>a.toUpperCase());
export function NativeControlLayoutEditor({layout,onChange,disabled}:{layout?:NativeControlLayout;onChange:(value:NativeControlLayout)=>void;disabled:boolean}){
 const data=layout??NATIVE_CONTROL_DEFAULTS;
 const [query,setQuery]=useState(''),[selected,setSelected]=useState<string>('navigation');
 const groups=Object.keys(data.orders) as NativeControlGroup[];
 const results=groups.filter(group=>[titles[group],...data.orders[group].map(name)].join(' ').toLowerCase().includes(query.trim().toLowerCase()));
 const active=results.includes(selected as NativeControlGroup)?selected as NativeControlGroup:results[0];
 const glyphMatch=['Individual toolbar glyph sizes',...Object.keys(data.iconSizes).map(name)].join(' ').toLowerCase().includes(query.trim().toLowerCase());
 const showGlyphs=glyphMatch&&(selected==='glyphs'||results.length===0);
 const groupCount=groups.length,slotCount=groups.reduce((n,g)=>n+data.orders[g].length,0);

 const move=(group:NativeControlGroup,index:number,delta:number)=>{
  const order=[...data.orders[group]],next=index+delta;[order[index],order[next]]=[order[next],order[index]];
  onChange(validateNativeControlLayout({...data,orders:{...data.orders,[group]:order}}));
 };
 return <fieldset><legend>Screen controls</legend>
   <p className="native-caveat">Reorder mapped controls without changing their actions, validation, entitlement or authentication. Icon sizes never shrink touch targets. Unmapped controls stay native; the real mobile app remains the source of truth.</p>
   <Button type="button" variant="outline" disabled={disabled} onClick={()=>onChange(NATIVE_CONTROL_DEFAULTS)}>Restore approved control order</Button>
   <div className="native-registry-search"><Search size={16} aria-hidden="true"/><input aria-label="Search screen controls" placeholder="Find a screen or control" value={query} onChange={e=>setQuery(e.target.value)}/></div>
   <div className="native-registry-meta"><span>{results.length} of {groupCount} groups</span><span>{slotCount} mapped slots</span></div>
   <div className="native-registry-browser"><div className="native-registry-groups" aria-label="Control groups">{results.map(group=><button type="button" key={group} aria-pressed={!showGlyphs&&active===group} onClick={()=>setSelected(group)}><span>{titles[group]}</span><small>{data.orders[group].length}</small></button>)}{glyphMatch&&<button type="button" aria-pressed={showGlyphs} onClick={()=>setSelected('glyphs')}><span>Toolbar glyph sizes</span><small>{Object.keys(data.iconSizes).length}</small></button>}</div>
    <div className="native-registry-inspector">{!showGlyphs&&active?<><h3>{titles[active]}</h3>{data.orders[active].map((id,i)=><div key={id} className="native-tutorial-item"><div><b>{name(id)}</b><small>Slot {i+1}{active==='projectMosaicSlots'?' · Sculpted span '+['2x2','2x1','1x1','1x2','3x1','1x1','1x1','2x1'][Number(id.slice(4))-1]:''}</small></div><div className="native-tutorial-order">
     <Button type="button" variant="outline" size="sm" aria-label={'Move '+name(id)+' earlier in '+active} disabled={disabled||i===0} onClick={()=>move(active,i,-1)}><ArrowUp size={15}/></Button>
     <Button type="button" variant="outline" size="sm" aria-label={'Move '+name(id)+' later in '+active} disabled={disabled||i===data.orders[active].length-1} onClick={()=>move(active,i,1)}><ArrowDown size={15}/></Button>
   </div></div>)}</>:showGlyphs?<><h3>Toolbar glyph sizes</h3><div className="native-selects">{(Object.keys(data.iconSizes) as NativeIconId[]).map(id=><div key={id}><Label htmlFor={'control-icon-'+id}>{name(id)}</Label><select id={'control-icon-'+id} disabled={disabled} value={data.iconSizes[id]} onChange={e=>onChange(validateNativeControlLayout({...data,iconSizes:{...data.iconSizes,[id]:Number(e.target.value)}}))}>{CONTROL_SIZE_CHOICES.map(v=><option value={v} key={v}>{v===0?'Native default':v+' dp'}</option>)}</select></div>)}</div></>:<p role="status">No mapped control groups match this search.</p>}</div></div>
 </fieldset>;
}
