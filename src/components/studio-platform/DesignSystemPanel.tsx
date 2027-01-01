'use client';
import {useEffect,useMemo,useState,type CSSProperties} from 'react';
import type {User} from 'firebase/auth';
import {Download,Layers,Palette,RefreshCw,ShieldCheck,SlidersHorizontal} from 'lucide-react';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import {Label} from '@/components/ui/label';
import {Badge} from '@/components/ui/badge';
import {Slider} from '@/components/ui/slider';
import {StudioSelect} from '@/components/ui/studio-select';
import {Dialog,DialogContent,DialogDescription,DialogFooter,DialogHeader,DialogTitle} from '@/components/ui/dialog';
import {useBrand} from '@/components/brand/BrandProvider';
import {PREVIEW} from '@/lib/brand-manifest';
import {isNonWebCanvas} from '@/components/brand/StudioConnections';
import {ATOM_NATIVE_SPECIMEN_APPEARANCE} from '@/lib/design-contract/atom-native-appearance';
import {PRODUCT_IDS,type UiProductId} from '@/lib/ui-contract/ui-consumer.mjs';
import {COLOR_KEYS,DESIGN_PRESETS,designCssTokens,presetDesign,validateDesignProduct,type DesignColorKey,type DesignPreset,type DesignProduct,type DesignTokens} from '@/lib/design-contract/design-consumer.mjs';
import {DESIGN_CLOUD_ENABLED,completeDesignProducts,type CompleteDesignProducts} from '@/lib/design-cloud-contract';
import {listenBrandAuth} from '@/lib/firebase-brand-client';
import {publishDesign,readDesignOwner,saveDesignDraft} from '@/lib/firebase-design-client';
import './design-system-panel.css';
import {StyleRecipePicker,TypographyPlayground} from './StylePlayground';
import {applyWebStyleRecipe} from './style-recipes.mjs';

const presets:readonly {label:string;value:DesignPreset}[]=[{value:'shadcn',label:'Shadcn · refined'},{value:'tailwind',label:'Tailwind · utility'},{value:'native',label:'Native · spacious'}];
const labels:Record<DesignColorKey,string>={background:'Background',foreground:'Foreground',surface:'Surface',surfaceForeground:'Surface text',primary:'Primary',primaryForeground:'Primary text',accent:'Accent',accentForeground:'Accent text',border:'Border',muted:'Muted background',mutedForeground:'Muted text'};
const isPreset=(v:string):v is DesignPreset=>DESIGN_PRESETS.includes(v as DesignPreset)&&v!=='native';
const webProducts=PRODUCT_IDS.filter(id=>!isNonWebCanvas(id));
function download(name:string,body:unknown){const blob=new Blob([JSON.stringify(body,null,2)+'\n'],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
export function DesignSystemPanel({selectedProduct,onOrbisThemePreview}:{selectedProduct:UiProductId;onOrbisThemePreview?:(value:{design:DesignProduct;baseRevision:number}|null)=>void}){
 const {manifest}=useBrand();
 const buildPreset=(id:UiProductId,preset:DesignPreset)=>{const b=manifest.products[id];return presetDesign(preset,{primary:b.theme.primary,accent:b.theme.accent,fontFamily:b.headingFont||'jersey-15',motion:b.theme.motion==='off'?'reduced':'standard'})};
 const buildDefaults=()=>Object.fromEntries(PRODUCT_IDS.map(id=>[id,id==='atom'?ATOM_NATIVE_SPECIMEN_APPEARANCE:buildPreset(id,isNonWebCanvas(id)?'native':'shadcn')])) as CompleteDesignProducts;
 const [draft,setDraft]=useState<CompleteDesignProducts>(buildDefaults),[global,setGlobal]=useState<DesignPreset>('shadcn'),[revision,setRevision]=useState(0),[user,setUser]=useState<User|null>(null),[cloudReady,setCloudReady]=useState(false),[busy,setBusy]=useState(false),[saved,setSaved]=useState(false),[review,setReview]=useState(false),[note,setNote]=useState('Local configuration draft. No products are changed until verified adapters and publication are enabled.');
 useEffect(()=>{if(PREVIEW||!DESIGN_CLOUD_ENABLED)return;let stopped=false,epoch=0,unsubscribe:(()=>void)|undefined;
  listenBrandAuth(async u=>{const seq=++epoch;if(stopped)return;setUser(u);setCloudReady(false);setSaved(false);setBusy(!!u);if(!u){setBusy(false);return}
   try{const {published,draft}=await readDesignOwner(u);if(stopped||seq!==epoch)return;const base=published?.revision??0;setRevision(base);if(draft?.baseRevision===base){setDraft(draft.products);setSaved(true)}else if(published)setDraft(completeDesignProducts(published.products));setCloudReady(true);setNote('Owner verified. Review a saved draft before publication.')}catch{if(!stopped&&seq===epoch)setNote('Design service or owner access could not be verified. Publishing is disabled.')}finally{if(!stopped&&seq===epoch)setBusy(false)}
  }).then(fn=>{if(stopped)fn();else unsubscribe=fn}).catch(()=>{if(!stopped){setBusy(false);setNote('Design service could not initialize.')}});return()=>{stopped=true;++epoch;unsubscribe?.()}
 },[]);
 const [livePreview,setLivePreview]=useState(true);
 const product=draft[selectedProduct];
 const errors=useMemo(()=>PRODUCT_IDS.flatMap(id=>{try{validateDesignProduct(draft[id]);return []}catch(e){return [manifest.products[id].name+': '+(e instanceof Error?e.message:'Invalid design')]}}),[draft,manifest]);
 const valid=errors.length===0;let css:CSSProperties={};try{css=designCssTokens(product) as CSSProperties}catch{css=designCssTokens(buildPreset(selectedProduct,product.preset)) as CSSProperties;}
 useEffect(()=>{if(!onOrbisThemePreview)return;if(selectedProduct!=="orbis"||!livePreview){onOrbisThemePreview(null);return}try{onOrbisThemePreview({design:validateDesignProduct(product),baseRevision:revision})}catch{/* retain last validated draft while invalid edits are corrected */}},[selectedProduct,product,revision,onOrbisThemePreview,livePreview]);
 const update=(next:DesignProduct)=>{setDraft(d=>({...d,[selectedProduct]:next}));setSaved(false)};
 const token=<K extends keyof DesignTokens>(k:K,v:DesignTokens[K])=>update({...product,tokens:{...product.tokens,[k]:v}});
 const choose=(v:string)=>{if(isPreset(v))update(buildPreset(selectedProduct,v))};
 const applyAll=()=>{setDraft(previous=>({...previous,...Object.fromEntries(webProducts.map(id=>[id,buildPreset(id,global)]))}));setSaved(false);setNote('Preset applied only to web draft profiles. Native and backend profiles are preserved. No live product changed.')};
 const reset=()=>{update(buildPreset(selectedProduct,product.preset));setNote('Selected draft restored to its preset.')};
 const exp=()=>{if(!valid)return;download('anithix-design-draft.json',{schemaVersion:1,kind:'design-draft',baseRevision:revision,products:completeDesignProducts(draft)});setNote('Exported public-safe design draft JSON. It contains no source, credentials, or private configuration.')};
 async function save(){if(!user||!cloudReady||!valid||busy)return;setBusy(true);try{await saveDesignDraft(user,revision,draft);setSaved(true);setNote('Private draft saved. Nothing is published.')}catch{setNote('Draft could not be saved. Verify the rules and reload.')}finally{setBusy(false)}}
 async function publish(){if(!user||!cloudReady||!valid||busy||!saved||!review)return;setBusy(true);try{const result=await publishDesign(user,revision,draft);setRevision(result.revision);setSaved(false);setReview(false);setNote('Published revision '+result.revision+' verified from the server. Only enabled consumers can reflect it.')}catch{setNote('Publication could not be verified. Reload before retrying.')}finally{setBusy(false)}}
 return <section className="design-panel" aria-label="Theme and tokens">
  <header className="design-head"><div><p className="design-kicker"><Palette size={16}/> Central styling</p><h1>Theme &amp; tokens</h1><p>Compose visual presets and semantic tokens. Products use installed adapters, not downloaded executable CSS.</p></div><Badge variant="outline">{cloudReady?'Owner verified · v'+revision:'Draft only · not live'}</Badge></header>
  <div className="design-toolbar"><div><Label>Web appearance</Label><StudioSelect label="Global design preset" value={global} onValueChange={v=>isPreset(v)&&setGlobal(v)} options={presets.filter(p=>p.value!=='native')} disabled={busy}/></div><Button variant="outline" onClick={applyAll} disabled={busy}><Layers size={16}/> Apply to web drafts</Button><div className="design-spacer"/><Button variant="outline" onClick={exp} disabled={!valid||busy}><Download size={16}/> JSON</Button><Button onClick={save} disabled={!cloudReady||!valid||busy}>Save draft</Button><Button onClick={()=>setReview(true)} disabled={!cloudReady||!saved||!valid||busy}>Review &amp; publish</Button></div>
  <p className="design-notice" role="status"><ShieldCheck size={16}/>{note}</p>
  <div className="design-columns">
   <div className="design-controls"><div className="design-subhead"><div><p className="design-kicker">PRODUCT PROFILE</p><h2>{manifest.products[selectedProduct].name}</h2></div>{selectedProduct==="orbis"&&onOrbisThemePreview&&<Button variant="outline" type="button" onClick={()=>setLivePreview(v=>!v)} aria-pressed={livePreview}>{livePreview?"Stop live theme preview":"Preview theme live"}</Button>}<Button variant="ghost" onClick={reset} disabled={busy}><RefreshCw size={16}/> Reset</Button></div>
    <Label>Installed appearance recipe</Label><StudioSelect label="Product design preset" value={product.preset} onValueChange={choose} options={presets.filter(p=>p.value!=='native')} disabled={busy}/>
    <StyleRecipePicker key={selectedProduct} platform="web" disabled={busy} onApply={id=>{update(applyWebStyleRecipe(product,id));setNote("Style recipe applied to the selected web draft.")}}/><h3>Palette</h3><div className="design-colors">{COLOR_KEYS.map(k=><div key={k}><Label htmlFor={'design-'+k}>{labels[k]}</Label><div className="design-color"><span aria-hidden="true" style={{backgroundColor:/^#[\da-f]{6}$/i.test(product.tokens[k])?product.tokens[k]:'transparent'}}/><Input id={'design-'+k} value={product.tokens[k]} onChange={e=>token(k,e.target.value)} maxLength={7} disabled={busy} spellCheck={false}/></div></div>)}</div>
    <h3>Shape &amp; rhythm</h3><div className="design-range"><Label>Corner radius <b>{product.tokens.radiusPx}px</b></Label><Slider aria-label="Corner radius" value={[product.tokens.radiusPx]} min={0} max={32} step={1} onValueChange={v=>token('radiusPx',v[0])} disabled={busy}/></div><div className="design-range"><Label>Spacing unit <b>{product.tokens.spacePx}px</b></Label><Slider aria-label="Spacing unit" value={[product.tokens.spacePx]} min={2} max={32} step={1} onValueChange={v=>token('spacePx',v[0])} disabled={busy}/></div>
    <div className="design-grid"><div><Label>Display typography</Label><StudioSelect label="Display typography" value={product.tokens.fontFamily} onValueChange={v=>{if(v==='system'||v==='jersey-15')token('fontFamily',v)}} options={[{label:'Jersey 15',value:'jersey-15'},{label:'System sans',value:'system'}]} disabled={busy}/></div><div><Label>Motion</Label><StudioSelect label="Motion" value={product.tokens.motion} onValueChange={v=>{if(v==='standard'||v==='reduced')token('motion',v)}} options={[{label:'Standard',value:'standard'},{label:'Reduced',value:'reduced'}]} disabled={busy}/></div></div>
<TypographyPlayground platform="web"/>
   </div>
   <div className="design-preview-area"><div className="design-subhead"><div><p className="design-kicker">DESIGN RECIPE PREVIEW</p><h2>Theme specimen</h2></div><Badge variant="outline">Not the real app</Badge></div>
   <div className="design-preview" style={css} data-anithix-preset={product.preset} data-design-font={product.tokens.fontFamily}><div className="design-example-header"><SlidersHorizontal size={20}/><strong>{manifest.products[selectedProduct].name}</strong><span>Preview</span></div><div className="design-example-body"><h2>Build your next idea.</h2><p>See the palette, typography, spacing and surface style together.</p><div className="design-example-card"><span>Example content</span><h3>One connected workspace</h3><p>Changes stay local until a verified publication.</p><div><Button type="button" className="design-example-primary">Primary action</Button><Button type="button" className="design-example-secondary" variant="outline">Secondary</Button></div></div><Label htmlFor="theme-specimen-input">Example input</Label><Input id="theme-specimen-input" placeholder="Try typing…" className="design-example-input"/><span className="design-example-chip">Accent style</span></div></div>
   <h3>Web product profiles</h3><div className="design-profile-list">{webProducts.map(id=><div key={id}><span>{manifest.products[id].name}</span><Badge variant="outline">{draft[id].preset}</Badge><small>{cloudReady?'Adapter health unverified':'Runtime activation pending'}</small></div>)}</div>
   {!valid&&<div role="alert" className="design-errors"><b>Fix the following before saving or exporting:</b><ul>{errors.map(e=><li key={e}>{e}</li>)}</ul></div>}</div>
  </div>
  {selectedProduct==='atom'&&<p className="design-notice"><SlidersHorizontal size={16}/> Screen layout, individual controls, navigation and native motion settings are managed in Canvas. This page is for shared design foundations.</p>}
  <Dialog open={review} onOpenChange={setReview}><DialogContent><DialogHeader><DialogTitle>Publish design revision {revision+1}?</DialogTitle><DialogDescription>Only validated public appearance tokens are included. Enabled product adapters will fetch this revision. The existing UI and Identity revision histories are unchanged.</DialogDescription></DialogHeader><DialogFooter><Button variant="outline" onClick={()=>setReview(false)} disabled={busy}>Cancel</Button><Button onClick={publish} disabled={!cloudReady||!saved||!valid||busy}>Publish revision</Button></DialogFooter></DialogContent></Dialog>
 </section>
}
