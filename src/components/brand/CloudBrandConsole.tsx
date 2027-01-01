'use client';
import {Textarea} from '@/components/ui/textarea';
import {Button} from '@/components/ui/button';
import {IdentityBoard,IdentitySections,type IdentitySection} from './IdentityWorkbench';
import './identity-monochrome.css';
import {Input} from '@/components/ui/input';
import {StudioSelect} from '@/components/ui/studio-select';
import {SignatureIcon} from '@/components/studio-platform/SignatureIcon';
import {useEffect,useState,type ChangeEvent} from 'react';
import type {User} from 'firebase/auth';
import type {TotpChallenge} from '@/lib/owner-totp-contract';
import {OwnerTotpChallenge} from './OwnerTotpChallenge';
import {ShieldCheck,AlertTriangle,LogOut,Save,Send,History,Check} from 'lucide-react';
import {isCloudConfigured,PUBLIC_IDS,defaultPublicProducts,validatePublicProducts,type PublicId,type PublicProducts} from '@/lib/brand-cloud-contract';
import {ICON_KEYS,validateProduct,type BrandProduct,type BrandSnapshot} from '@/lib/brand-contract/brand-consumer.mjs';
import * as cloud from '@/lib/firebase-brand-client';
import {defaultManifest} from '@/lib/brand-manifest';
import {ProductIcon} from './ProductVisual';
import {isApprovedAtomOnly} from '@/lib/brand-contract/atom-identity-scope';
export function CloudBrandConsole({selectedProduct,onProductChange,onOpenCanvas,workspaceSignOut=false,onBusyChange}:{selectedProduct?:PublicId;onProductChange?:(id:PublicId)=>void;onOpenCanvas?:()=>void;workspaceSignOut?:boolean;onBusyChange?:(busy:boolean)=>void}={}){
 const [totpChallenge,setTotpChallenge]=useState<TotpChallenge|null>(null),[user,setUser]=useState<User|null>(null),[verified,setVerified]=useState(false),[busy,setBusy]=useState(true),[ready,setReady]=useState(false),[message,setMessage]=useState('Checking configuration…'),[localId,setLocalId]=useState<PublicId>('atom'),[base,setBase]=useState(0),[products,setProducts]=useState<PublicProducts>(defaultPublicProducts),[saved,setSaved]=useState(false),[history,setHistory]=useState<BrandSnapshot[]>([]),[confirm,setConfirm]=useState(false),[atomOnly,setAtomOnly]=useState(false),[mobilePane,setMobilePane]=useState<'settings'|'preview'>('settings');
 useEffect(()=>{onBusyChange?.(busy)},[busy,onBusyChange]);
 const [section,setSection]=useState<IdentitySection>('details');
 const id=selectedProduct??localId;const setId=(key:PublicId)=>{setLocalId(key);onProductChange?.(key)};
// eslint-disable-next-line react-hooks/set-state-in-effect -- Browser URL selection is only available after hydration.
 useEffect(()=>{if(selectedProduct)return;const selected=new URLSearchParams(window.location.search).get("product");if(selected&&PUBLIC_IDS.includes(selected as PublicId))setLocalId(selected as PublicId)},[selectedProduct]);
 useEffect(()=>{let stopped=false,seq=0,unsub:(()=>void)|undefined;
// eslint-disable-next-line react-hooks/set-state-in-effect -- Fail closed immediately when the external Firebase configuration is unavailable.
 if(!isCloudConfigured()){setBusy(false);setMessage('Cloud configuration is missing. No connection is attempted.');return}
 cloud.listenBrandAuth(async u=>{const attempt=++seq;if(stopped)return;setUser(u);setVerified(false);setReady(false);setSaved(false);setHistory([]);setConfirm(false);setAtomOnly(false);setProducts(defaultPublicProducts());setBusy(!!u);if(!u){setMessage('Sign in with the provisioned owner account.');return}
 try{
 await cloud.verifyBrandOwner(u);if(stopped||attempt!==seq)return;setVerified(true);
 const [published,draft,versions]=await Promise.all([cloud.currentCloudBrand(),cloud.getCloudDraft(u),cloud.getBrandVersions(u)]);
 if(stopped||attempt!==seq)return;
 const revision=published?.revision||0, matching=draft?.baseRevision===revision;
 setBase(revision);setProducts(matching&&draft?draft.products:published?validatePublicProducts(published.products):defaultPublicProducts());setAtomOnly(!!matching&&!!draft&&isApprovedAtomOnly(published,revision,draft.products));setHistory(versions);setSaved(!!matching);setReady(true);setMessage(draft&&!matching?'A newer publication exists; stale draft is not loaded.':published?'Published revision '+revision+' loaded.':'Owner verified. No published branding yet.');
 }catch{if(!stopped&&attempt===seq)setMessage('Owner access or server data could not be verified. Writes are disabled. Ensure the owner membership and reviewed security rules are provisioned.')}finally{if(!stopped&&attempt===seq)setBusy(false)}
 }).then(u=>{if(stopped)u();else unsub=u}).catch(()=>{if(!stopped){setBusy(false);setMessage('Brand service could not initialize. No data was changed.')}});return()=>{stopped=true;++seq;unsub?.()}
 },[]);
 let valid=true;try{validatePublicProducts(products)}catch{valid=false}
 function patch(p:Partial<BrandProduct>){setProducts(cur=>({...cur,[id]:{...cur[id],...p}}));setSaved(false);setConfirm(false)}
 async function run(task:()=>Promise<void>){if(busy)return;setBusy(true);try{await task()}catch{setMessage('The request could not be verified. No success is assumed. Reload before retrying.') }finally{setBusy(false)}}
 async function uploadIcon(e:ChangeEvent<HTMLInputElement>){const f=e.target.files?.[0];e.target.value='';if(!f)return;setBusy(true);const selectedId=id;try{
 if(f.size>2*1024*1024||!['image/png','image/jpeg','image/webp'].includes(f.type))throw new Error('Choose a PNG, JPEG or WebP image up to 2 MB.');
 const bytes=new Uint8Array(await f.arrayBuffer());const mimeMatches=f.type==='image/png'?bytes.slice(0,8).join(',')==='137,80,78,71,13,10,26,10':f.type==='image/jpeg'?bytes[0]===255&&bytes[1]===216&&bytes[2]===255:new TextDecoder().decode(bytes.slice(0,4))==='RIFF'&&new TextDecoder().decode(bytes.slice(8,12))==='WEBP';if(!mimeMatches)throw new Error('Image signature does not match.');
 const img=await createImageBitmap(f,{resizeWidth:128,resizeHeight:128,resizeQuality:'high'});const canvas=document.createElement('canvas');canvas.width=128;canvas.height=128;const ctx=canvas.getContext('2d');if(!ctx){img.close();throw new Error('Image processing unavailable.')}ctx.drawImage(img,0,0,128,128);img.close();
 const iconPng=canvas.toDataURL('image/png');if(iconPng.length>24576)throw new Error('Icon is too complex for the free compact icon limit. Try a flatter, simpler icon.');
 validateProduct({...products[selectedId],iconPng});
 setProducts(cur=>({...cur,[selectedId]:{...cur[selectedId],iconPng}}));setSaved(false);setConfirm(false);setMessage('Icon converted to a compact PNG. Save the draft, then review publication.');
 }catch(err){setMessage(err instanceof Error?err.message:'Could not process icon.')}finally{setBusy(false)}}
 function clearIcon(){const rest={...products[id]};delete rest.iconPng;setProducts(cur=>({...cur,[id]:rest}));setSaved(false);setConfirm(false)}
 const p=products[id],initial=defaultManifest().products[id],brand={...initial,name:p.displayName,description:p.description,iconKey:p.iconKey,icon:p.iconPng,headingFont:p.headingFont,theme:{...initial.theme,primary:p.primaryColor,accent:p.accentColor,motion:p.motion==='reduced'?'off' as const:'subtle' as const}};
 const ownerReady=verified&&ready&&!!user;
 const noticeWarning=message.includes('stale draft')||message.includes('could not')||message.includes('missing')||message.includes('disabled');
 const statusLabel=ownerReady?'Server verified':busy?'Verifying':'Not verified';
 return <div className="admin-console mono-identity cloud-identity-console identity-studio-redesign">
  <header className="identity-page-head">
   <div className="identity-page-title"><p className="brand-kicker"><ShieldCheck size={15}/> PRIVATE BRAND SYSTEM</p><h1 className="brand-display">Identity</h1><p>Shape the identity of your product. Review the mark, palette and type before publishing.</p></div>
   {!workspaceSignOut&&<div className="identity-head-actions">
    {totpChallenge&&!user?<OwnerTotpChallenge challenge={totpChallenge} onDone={()=>setTotpChallenge(null)}/>:user?<Button variant="outline" size="studio" type="button" className="brand-secondary identity-signout" disabled={busy} onClick={()=>run(cloud.signOutBrand)}><LogOut size={15}/> Sign out</Button>:<Button variant="default" size="studio" type="button" className="brand-primary" disabled={busy||!isCloudConfigured()} onClick={()=>run(async()=>setTotpChallenge(await cloud.signInBrandGoogle()))}>Sign in with Google</Button>}
   </div>}
  </header>
  <div className="identity-command-bar">
   <div className="identity-status-group"><div className="identity-revision" aria-label={statusLabel+(ownerReady?", Revision "+base:"")}><ShieldCheck size={15}/><strong>{ownerReady?"Revision "+base:"Owner access"}</strong><small>{statusLabel}</small></div><div className="identity-notice" role="status" aria-live="polite">{noticeWarning?<AlertTriangle size={17}/>:<Check size={17}/>}<span>{message}</span></div></div>
   {ownerReady&&<div className="identity-command-actions">
    <Button variant="outline" size="studio" type="button" className="brand-secondary" disabled={busy||!valid} onClick={()=>run(async()=>{if(atomOnly)await cloud.saveAtomIdentityDraft(user!,base,products);else await cloud.saveCloudDraft(user!,base,products);setSaved(true);setMessage(atomOnly?'Atom-only draft saved. Other product identities preserved.':'Draft saved privately. Public branding unchanged.')})}><Save size={15}/> Save private draft</Button>
    <Button variant="default" size="studio" type="button" className="brand-primary" disabled={busy||!valid||!saved} onClick={()=>setConfirm(true)}><Send size={15}/> Review &amp; publish</Button>
   </div>}
  </div>
  {ownerReady&&<>
   {confirm&&<div className="identity-publish-review" role="region" aria-label="Publication review">
    <div><strong>Publish revision {base+1} to public brand consumers?</strong><p>{atomOnly?'Only Atom identity values change. The other six product identities are checked against the current publication, including Orbis. Native palette/font remain a separate bundled design profile.':'All seven approved products will receive the reviewed identity. No DNS, app accounts or product records will change.'}</p></div>
    <div className="identity-command-actions"><Button variant="outline" size="studio" type="button" className="brand-secondary" onClick={()=>setConfirm(false)}>Cancel</Button><Button variant="default" size="studio" type="button" className="brand-primary" disabled={busy||!saved} onClick={()=>run(async()=>{const result=atomOnly?await cloud.publishAtomIdentity(user!,base,products):await cloud.publishCloudBrand(user!,base,products);setBase(result.revision);setConfirm(false);setSaved(false);setMessage((atomOnly?'Atom-only identity revision ':'Published revision ')+result.revision+' verified from server.');setAtomOnly(false);setHistory(await cloud.getBrandVersions(user!));})}>Confirm publication</Button></div>
   </div>}
   {id==='atom'&&<section className="identity-publish-review" aria-label="Approved Atom native identity"><div><strong>Atom · Native mobile identity</strong><p>Approved portfolio profile: native launcher mark, cobalt and porcelain accent, System typography. This is not the legacy résumé-editor identity. Changes to the published catalog are reviewed separately from the native geometry and bundled appearance.</p></div><div className="identity-command-actions"><Button type="button" variant="outline" size="studio" className="brand-secondary" disabled={busy} onClick={()=>run(async()=>{try{const next=await cloud.prepareAtomIdentityDraft(user!,base,products);setProducts(next);setAtomOnly(true);setSaved(false);setConfirm(false);setMessage('Approved Atom-only profile placed in draft. Review and save; no other product changes.')}catch{setMessage('Could not prepare Atom-only draft. Verify MFA/current revision and resolve unrelated product edits first.')}})}>Use approved Atom profile</Button></div></section>}
   {atomOnly&&<p className="identity-notice" role="status">Atom-only review active. Scope is checked again on save and publication. Reapply the approved profile if any values are edited.</p>}
   <div className="identity-mobile-switch" aria-label="Identity mobile view"><Button variant="ghost" size="studio" type="button" aria-pressed={mobilePane==='settings'} onClick={()=>setMobilePane('settings')}>Settings</Button><Button variant="ghost" size="studio" type="button" aria-pressed={mobilePane==='preview'} onClick={()=>setMobilePane('preview')}>Preview</Button></div>
   <div className="identity-editor admin-layout" data-mobile-pane={mobilePane}>
    {!selectedProduct&&<nav className="identity-picker" aria-label="Approved public products">{PUBLIC_IDS.map(entry=><Button variant="ghost" size="studio" type="button" key={entry} aria-pressed={id===entry} onClick={()=>setId(entry)}>{products[entry].displayName}</Button>)}</nav>}
    <section className="identity-fields admin-fields" aria-label="Product identity settings">
     <IdentitySections section={section} onChange={setSection}/><div className="identity-field-group" hidden={section!=='details'}>
      <div className="identity-product-inline"><h3>Product details</h3><span className="identity-product-inline-name"><ProductIcon id={id} brand={brand}/>{p.displayName}</span></div>
      <label>Product name<Input maxLength={32} value={p.displayName} onChange={e=>patch({displayName:e.target.value})}/></label>
      <label>Public description<Textarea maxLength={240} rows={3} value={p.description} onChange={e=>patch({description:e.target.value})}/></label>
      <small>{p.description.length}/240 characters</small>
     </div>
     <div className="identity-field-group" hidden={section!=='icon'}>
      <h3>App icon</h3>
      <label>Approved icon<StudioSelect label="Approved icon" value={p.iconKey} onValueChange={v=>patch({iconKey:v as BrandProduct['iconKey']})} options={ICON_KEYS.map(value=>({value,label:value}))}/></label>
      <div className="icon-control"><ProductIcon id={id} brand={brand}/><label className="upload-label">Upload app icon<input type="file" accept="image/png,image/jpeg,image/webp" disabled={busy} onChange={uploadIcon}/></label>{p.iconPng&&<Button variant="ghost" size="studio" type="button" onClick={clearIcon} disabled={busy}>Remove upload</Button>}</div>
      <small>PNG, JPEG or WebP converted locally to 128 × 128 PNG; up to 24 KiB encoded. Saved with approved brand metadata.</small>
      <SignatureIcon key={id} id={id} currentOrbit={id==="orbis" && !p.iconPng && p.iconKey==="orbit"} disabled={busy} reduced={p.motion==='reduced'} onUse={(iconPng,modernTypography)=>patch({iconPng,...(modernTypography?{headingFont:'system' as const}:{})})}/>
     </div>
     <div className="identity-field-group" hidden={section!=='colors'}>
      <h3>Brand colors</h3>
      <div className="color-grid">{(['primaryColor','accentColor'] as const).map(k=><label key={k}>{k==='primaryColor'?'Primary color':'Accent color'}<div className="color-control"><input aria-label={k==='primaryColor'?'Primary color':'Accent color'} type="color" value={p[k]} onChange={e=>patch({[k]:e.target.value})}/><code>{p[k]}</code></div></label>)}</div>
     </div>
     <div className="identity-field-group" hidden={section!=='type'}>
      <h3>Typography &amp; motion</h3>
      <div className="identity-two-fields"><label>Heading font<StudioSelect label="Heading font" value={p.headingFont} onValueChange={v=>patch({headingFont:v as BrandProduct['headingFont']})} options={[{value:"jersey-15",label:"Jersey 15"},{value:"system",label:"System"}]}/></label><label>Motion<StudioSelect label="Motion" value={p.motion} onValueChange={v=>patch({motion:v as BrandProduct['motion']})} options={[{value:"standard",label:"Standard"},{value:"reduced",label:"Reduced"}]}/></label></div>
      {!valid&&<p className="validation-errors" role="alert">Invalid branding. Correct fields before saving.</p>}
     </div>
    </section>
    <aside className="identity-preview-panel" aria-label="Identity specimen">
     <IdentityBoard id={id} brand={brand} description={p.description} onOpenCanvas={onOpenCanvas}/>
    </aside>
   </div>
   <section className="identity-version-history" aria-label="Brand version history"><div className="identity-history-head"><History size={18}/><div><h2>Version history</h2><p>Immutable published revisions. Restore a version into a new draft.</p></div></div>{history.length?history.map(v=><div className="version-row" key={v.revision}><strong>Revision {v.revision}</strong><span>{new Date(v.publishedAt).toLocaleString()}</span><Button variant="outline" size="studio" type="button" className="brand-secondary" disabled={busy} onClick={()=>{setProducts(validatePublicProducts(v.products));setAtomOnly(false);setSaved(false);setConfirm(false);setMessage('Restored as a new unsaved draft.')}}>Restore as draft</Button></div>):<p>No previous revisions available.</p>}</section>
  </>}
 </div>
}
