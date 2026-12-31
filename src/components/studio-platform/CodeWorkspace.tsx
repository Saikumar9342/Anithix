'use client';
import {useEffect,useMemo,useRef,useState,type ChangeEvent} from 'react';
import {ArrowUpRight,Check,Code2,Download,FileCode2,FolderOpen,GitBranch,GitPullRequest,LockKeyhole,Search,RotateCcw,ShieldCheck,Upload,Unplug} from 'lucide-react';
import {useBrand} from '@/components/brand/BrandProvider';
import {PRODUCT_IDS,type UiProductId} from '@/lib/ui-contract/ui-consumer.mjs';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import {Checkbox} from '@/components/ui/checkbox';
import {Tabs,TabsContent,TabsList,TabsTrigger} from '@/components/ui/tabs';
import {REPOSITORIES,MAX_FILES,MAX_FILE_BYTES,MAX_TOTAL_BYTES,safeSourcePath,sourceTextAllowed,normalizeEditorText,textBytes,branchAllowed,commitAllowed,buildSourcePatch,MAX_ENCRYPTED_BYTES,passphraseAllowed,encryptPatchBundle,decryptPatchBundle,type SourceFile} from '@/lib/studio-platform/code-workspace.mjs';
import './code-workspace.css';

type Pane='files'|'editor'|'diff'|'release';
type Draft={files:SourceFile[];active:string;query:string;reviewed:boolean;branch:string;commit:string;pane:Pane;notice:string};
const EMPTY_FILES:SourceFile[]=[];
const empty=(id:UiProductId):Draft=>({files:[],active:'',query:'',reviewed:false,branch:'studio/'+id+'/update',commit:'',pane:'files',notice:''});
const isProduct=(id:unknown):id is UiProductId=>typeof id==='string'&&PRODUCT_IDS.includes(id as UiProductId);
function downloadLocal(filename:string,body:string,type='text/plain;charset=utf-8'){
 const url=URL.createObjectURL(new Blob([body],{type})),a=document.createElement('a');a.href=url;a.download=filename;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000)
}
const browserPath=(file:File,folder:boolean)=>folder?file.webkitRelativePath.split('/').slice(1).join('/'):file.name;
export function CodeWorkspace({selectedProduct}:{selectedProduct:UiProductId}){
 const {manifest}=useBrand(),id=isProduct(selectedProduct)?selectedProduct:'orbis',product=manifest.products[id],repo=REPOSITORIES[id];
 const [drafts,setDrafts]=useState<Partial<Record<UiProductId,Draft>>>({}),[pending,setPending]=useState<UiProductId|null>(null),[rename,setRename]=useState('');
 const directory=useRef<HTMLInputElement>(null),filePicker=useRef<HTMLInputElement>(null),encryptedPicker=useRef<HTMLInputElement>(null);
 const [passphrase,setPassphrase]=useState(''),[encrypted,setEncrypted]=useState(''),[cryptoBusy,setCryptoBusy]=useState(false);
 const draft=drafts[id]??empty(id),files=drafts[id]?.files??EMPTY_FILES,active=files.find(f=>f.path===draft.active),filtered=files.filter(f=>f.path.toLowerCase().includes(draft.query.toLowerCase()));
 const modify=(patch:Partial<Draft>,key=id)=>setDrafts(prev=>({...prev,[key]:{...(prev[key]??empty(key)),...patch}}));
// eslint-disable-next-line react-hooks/set-state-in-effect -- Keep the editable rename field synchronized with the externally selected file.
 useEffect(()=>{setRename(active?.path||'')},[id,active?.path]);
// eslint-disable-next-line react-hooks/set-state-in-effect -- Remove transient secret input and encrypted output when changing projects.
 useEffect(()=>{setPassphrase('');setEncrypted('')},[id]);
 const diff=useMemo(()=>{try{return buildSourcePatch(files)}catch{return null}},[files]);
 const dirty=!!diff?.files.length,canExport=!!diff?.patch&&draft.reviewed,branchOk=branchAllowed(draft.branch),commitOk=commitAllowed(draft.commit);
 function setPane(pane:string){if(['files','editor','diff','release'].includes(pane))modify({pane:pane as Pane})}
 async function choose(e:ChangeEvent<HTMLInputElement>,folder:boolean){
  const chosen=Array.from(e.target.files||[]);e.target.value='';if(!chosen.length||pending!==null)return;
  const key=id,existing=files;setPending(key);const added:SourceFile[]=[];let skipped=0,total=existing.reduce((n,f)=>n+textBytes(f.original),0);const paths=new Set(existing.map(f=>f.path));
  try{
   for(const f of chosen){
    if(existing.length+added.length>=MAX_FILES){skipped++;continue}
    const path=browserPath(f,folder);
    if(!safeSourcePath(path)||paths.has(path)||f.size>MAX_FILE_BYTES||total+f.size>MAX_TOTAL_BYTES){skipped++;continue}
    try{
     const original=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(await f.arrayBuffer());
     if(!sourceTextAllowed(original)){skipped++;continue}
     added.push({path,original,edited:original});paths.add(path);total+=f.size;
    }catch{skipped++}
   }
   setDrafts(prev=>{const previous=prev[key]??empty(key);const safeAdded=added.filter(f=>!previous.files.some(old=>old.path===f.path));
    return {...prev,[key]:{...previous,files:[...previous.files,...safeAdded],active:previous.active||safeAdded[0]?.path||'',pane:safeAdded.length?'editor':previous.pane,reviewed:false,notice:(safeAdded.length?safeAdded.length+' source file'+(safeAdded.length===1?'':'s')+' opened locally.':'No eligible files opened.')+(skipped?' '+skipped+' skipped (unsupported, duplicate, sensitive path or limit).':'')}}
   })
  }finally{setPending(null)}
 }
 function edit(text:string){
  if(!active)return;text=normalizeEditorText(active.original,text);const next=files.map(f=>f.path===active.path?{...f,edited:text}:f);
  if(!sourceTextAllowed(text)||next.reduce((n,f)=>n+textBytes(f.edited),0)>MAX_TOTAL_BYTES){modify({notice:'Edit not accepted: source size, binary text or known credential pattern. Previous text retained.'});return}
  modify({files:next,reviewed:false,notice:'Local edit only. Review diff before exporting.'})
 }
 function reset(){if(active)modify({files:files.map(f=>f.path===active.path?{...f,edited:f.original}:f),reviewed:false,notice:'Selected file restored to its imported version.'})}
 function renamePath(){
  if(!active||!safeSourcePath(rename)||files.some(f=>f.path===rename&&f.path!==active.path)){modify({notice:'Use a unique, repository-relative approved source path.'});return}
  modify({files:files.map(f=>f.path===active.path?{...f,path:rename}:f),active:rename,reviewed:false,notice:'Patch target path updated. The original file on disk is unchanged.'});
 }
 function exportPatch(){if(!canExport||!diff)return;downloadLocal(id+'-studio.patch',diff.patch);modify({notice:'Patch downloaded. No files, branches or remote repositories modified.'})}
 async function exportEncrypted(){
  if(!canExport||!diff||!branchOk||!commitOk||!passphraseAllowed(passphrase)||cryptoBusy)return;
  const phrase=passphrase;setPassphrase('');setCryptoBusy(true);
  try{const envelope=await encryptPatchBundle({schemaVersion:1,productId:id,branch:draft.branch,baseCommit:draft.commit,patch:diff.patch},phrase);downloadLocal(id+'-studio-patch.encrypted.json',envelope,'application/json');modify({notice:'Encrypted patch bundle downloaded locally. Keep its passphrase separately; no code or passphrase sent.'})}
  catch{modify({notice:'Encrypted export could not be created. Verify the passphrase and secure browser context.'})}finally{setCryptoBusy(false)}
 }
 async function chooseEncrypted(e:ChangeEvent<HTMLInputElement>){
  const file=e.target.files?.[0];e.target.value='';if(!file)return;
  if(file.size>MAX_ENCRYPTED_BYTES){setEncrypted('');modify({notice:'Encrypted file exceeds the 4 MiB limit.'});return}
  try{setEncrypted(await file.text());modify({notice:'Encrypted bundle selected locally. Enter its passphrase to decrypt and download.'})}catch{setEncrypted('');modify({notice:'Encrypted file could not be read.'})}
 }
 async function decryptExport(){
  if(!encrypted||!passphraseAllowed(passphrase)||cryptoBusy)return;
  const phrase=passphrase,body=encrypted;setPassphrase('');setCryptoBusy(true);
  try{const payload=await decryptPatchBundle(body,phrase);downloadLocal(payload.productId+'-studio.patch',payload.patch);setEncrypted('');modify({notice:'Decrypted plaintext patch downloaded by request. Store it securely; no code was uploaded.'})}
  catch{modify({notice:'Could not decrypt verified patch. Check its passphrase or file.'})}finally{setCryptoBusy(false)}
 }
 function exportReview(){
  if(!canExport||!diff||!branchOk||!commitOk)return;
  const mapped=repo?'https://github.com/Saikumar9342/'+repo.name:'Not verified in Studio; select the correct authorized repository yourself.';
  const summary=['# Anithix Studio source review','', 'Product: '+product.name,'Repository: '+mapped,'Base branch reference: '+(repo?.base??'Not verified'),'Base commit supplied by owner: '+(draft.commit||'Not supplied — verify before applying'),'Proposed review branch: '+draft.branch,'','Changed source files (local import; repository content and lineage not verified):',...diff.files.map(f=>'- '+f.path+' (+'+f.added+' / -'+f.removed+')'),'','## Manual release handoff','1. In the correct authorized checkout, verify the repository and base commit and ensure worktree is clean.','2. Create the proposed review branch from the verified base, then run git apply --check on the downloaded patch.','3. Apply only if the check succeeds; inspect git diff. Run the product’s actual lint, type checks, tests and build.','4. Commit and push the reviewed branch using your authorized Git credentials. Open a pull request; review CI and staging screenshots.','5. Merge and deploy only after approval. Rollback is a separate reviewed revert/redeploy of a verified revision.','', 'Studio has not run commands, built software, created branches, opened PRs or deployed anything.'].join('\n');
  downloadLocal(id+'-studio-review.md',summary,'text/markdown;charset=utf-8');modify({notice:'Review checklist downloaded. GitHub and deployment remain untouched.'})
 }
 return <section className="code-workspace" aria-label="Code workspace">
  <header className="cw-heading"><div><span className="cw-kicker"><Code2 size={15}/> LOCAL SOURCE WORKSPACE</span><h1 className="brand-display">Code<span>.</span></h1><p>Edit actual imported source for {product.name}. Review the patch before handing it to Git.</p></div><span className="cw-local"><LockKeyhole size={15}/> Browser session only</span></header>
  <div className="cw-connection"><div><span className="cw-repo-icon"><GitBranch size={19}/></span><div><strong>{repo?repo.name:product.name+' repository'}</strong><small>{repo?'Verified public repository reference · '+repo.base:'Repository reference not verified'}</small></div></div><div className="cw-connection-status"><span><Unplug size={15}/> Git connection unavailable</span>{repo&&<Button variant="outline" asChild><a href={'https://github.com/Saikumar9342/'+repo.name} target="_blank" rel="noopener noreferrer">Open GitHub <ArrowUpRight size={15}/></a></Button>}</div></div>
  <div className="cw-toolbar"><div><Button type="button" variant="outline" disabled={pending!==null} onClick={()=>filePicker.current?.click()}><Upload size={15}/> Open files</Button><Button type="button" variant="outline" disabled={pending!==null} onClick={()=>directory.current?.click()}><FolderOpen size={16}/> Open folder</Button><input hidden ref={filePicker} type="file" multiple onChange={e=>choose(e,false)} aria-label="Import source files"/><input hidden ref={directory} type="file" multiple {...{webkitdirectory:'',directory:''}} onChange={e=>choose(e,true)} aria-label="Import source folder"/></div><div className="cw-totals"><span>{files.length} files</span><span>{diff?.files.length??0} changed</span><span>+{diff?.added??0} / −{diff?.removed??0} lines</span></div></div>
  <p className="cw-note" role="status" aria-live="polite">{pending===id?'Checking files locally…':draft.notice||'Choose the repository root or a few source files. No upload, execution or persistence takes place.'}</p>
  <div className="cw-workbench" data-pane={draft.pane}>
   <aside className="cw-filetree"><header><b>Files</b><span>{filtered.length}</span></header><label className="cw-search"><Search size={15}/><Input aria-label="Find source file" placeholder="Find a file" value={draft.query} onChange={e=>modify({query:e.target.value})}/></label><div className="cw-files" aria-label="Imported source files">{filtered.map(f=><button type="button" key={f.path} aria-pressed={active?.path===f.path} onClick={()=>{modify({active:f.path,pane:'editor'});setRename(f.path)}}><FileCode2 size={16}/><span>{f.path}</span>{f.original!==f.edited&&<small>Edited</small>}</button>)}{!filtered.length&&<p>{files.length?'No matching source files.':'Open local source files to start.'}</p>}</div><p className="cw-boundary">Up to {MAX_FILES} text files, 128 KiB each, 1 MiB total. Sensitive paths and known credential patterns are rejected. Never import secrets.</p></aside>
   <Tabs value={draft.pane} onValueChange={setPane} className="cw-main"><TabsList aria-label="Source workspace views" className="cw-tablist"><TabsTrigger value="files" className="cw-mobile-tab">Files</TabsTrigger><TabsTrigger value="editor">Editor</TabsTrigger><TabsTrigger value="diff">Diff{dirty?' ('+diff!.files.length+')':''}</TabsTrigger><TabsTrigger value="release">Review</TabsTrigger></TabsList>
   <TabsContent value="files" className="cw-file-placeholder"><FileCode2 size={32}/><h2>Open a source file</h2><p>Choose a file from the imported source list, or open files from your device.</p></TabsContent>
   <TabsContent value="editor">{active?<><div className="cw-editor-header"><div><FileCode2 size={17}/><strong>{active.path}</strong><small>{active.original===active.edited?'Original':'Edited locally'}</small></div><Button variant="outline" onClick={reset} disabled={active.original===active.edited}><RotateCcw size={15}/> Reset file</Button></div><textarea className="cw-editor" aria-label="Source editor" spellCheck={false} wrap="off" value={active.edited} onChange={e=>edit(e.target.value)}/><details className="cw-path"><summary>Patch target path</summary><p>For individually selected files, confirm the exact path relative to the repository root.</p><div><Input aria-label="Repository-relative path" value={rename} onChange={e=>setRename(e.target.value)}/><Button variant="outline" onClick={renamePath}>Set path</Button></div></details></>:<div className="cw-empty"><FileCode2 size={32}/><h2>No source opened</h2><p>Import actual code from your device to make and compare changes.</p></div>}</TabsContent>
   <TabsContent value="diff"><div className="cw-editor-header"><div><GitBranch size={17}/><strong>Unified diff</strong><small>{diff?.files.length??0} changed files</small></div><Button variant="outline" disabled={!dirty} onClick={()=>setPane('release')}>Review patch</Button></div>{dirty?<div className="cw-diffs">{diff!.files.map(d=><section key={d.path}><header><strong>{d.path}</strong><small>+{d.added} / −{d.removed}</small></header><pre aria-label={'Diff for '+d.path}>{d.patch}</pre></section>)}</div>:<div className="cw-empty"><GitBranch size={32}/><h2>No source changes</h2><p>Edits will appear here as a real Git-compatible unified patch.</p></div>}</TabsContent>
   <TabsContent value="release"><div className="cw-review"><div className="cw-review-heading"><GitPullRequest size={22}/><div><h2>Review & handoff</h2><p>Export reviewed changes for a real branch and pull request. Studio cannot write to GitHub yet.</p></div></div><ol className="cw-release-steps"><li><Check size={16}/><div><strong>Local draft</strong><small>{dirty?'Source changes identified':'No changes detected'}</small></div></li><li><ShieldCheck size={16}/><div><strong>Diff review</strong><small>Inspect every change before exporting.</small></div></li><li><GitBranch size={16}/><div><strong>Review branch / PR</strong><small>Not connected. Use your authorized local Git checkout.</small></div></li><li><Unplug size={16}/><div><strong>Build, deployment & rollback</strong><small>Not executed here. Verify CI/staging and deploy separately.</small></div></li></ol><label className="cw-form-label">Proposed review branch<Input aria-label="Proposed review branch" value={draft.branch} onChange={e=>modify({branch:e.target.value})} aria-invalid={!branchOk}/><small>Example: studio/{id}/update</small></label><label className="cw-form-label">Base commit (optional)<Input aria-label="Base commit" value={draft.commit} onChange={e=>modify({commit:e.target.value.toLowerCase()})} placeholder="40-character Git commit SHA" aria-invalid={!commitOk}/><small>Not verified automatically. Confirm source lineage before applying.</small></label><div className="cw-review-confirm"><Checkbox id={'code-review-'+id} checked={draft.reviewed} disabled={!dirty} onCheckedChange={v=>modify({reviewed:v===true})}/><label htmlFor={'code-review-'+id}>I reviewed the diff and confirmed the repository-relative file paths.</label></div><section className="cw-encryption" aria-label="Protect source export"><div className="cw-review-heading"><LockKeyhole size={19}/><div><h2>Protect source export</h2><p>Optional local AES-256-GCM encrypted bundle. Your passphrase is never persisted or sent. Use at least 12 characters and keep it separately.</p></div></div><label className="cw-form-label">Encryption passphrase<Input type="password" aria-label="Encryption passphrase" value={passphrase} autoComplete="off" maxLength={256} onChange={e=>setPassphrase(e.target.value)} placeholder="At least 12 characters"/></label><div className="cw-review-actions"><Button onClick={exportEncrypted} disabled={!canExport||!branchOk||!commitOk||!passphraseAllowed(passphrase)||cryptoBusy}><LockKeyhole size={16}/> {cryptoBusy?'Processing locally…':'Download encrypted bundle'}</Button></div><div className="cw-decrypt"><Button variant="outline" onClick={()=>encryptedPicker.current?.click()} disabled={cryptoBusy}><Upload size={15}/> Open encrypted bundle</Button><input hidden ref={encryptedPicker} type="file" accept=".json,application/json" aria-label="Import encrypted patch bundle" onChange={chooseEncrypted}/><span>{encrypted?'Bundle selected':'No encrypted bundle selected'}</span><Button variant="outline" onClick={decryptExport} disabled={!encrypted||!passphraseAllowed(passphrase)||cryptoBusy}>Decrypt &amp; download patch</Button></div></section><div className="cw-review-actions"><Button variant="outline" onClick={exportPatch} disabled={!canExport}><Download size={16}/> Download plaintext Git patch</Button><Button variant="outline" onClick={exportReview} disabled={!canExport||!branchOk||!commitOk}><Download size={16}/> Review checklist</Button></div><p className="cw-boundary">Git apply --check, branch creation, tests, commit, PR and deployment must happen separately. Plaintext patch and checklist downloads are not encrypted. Store them securely. A patch export is not a commit or a deployment.</p></div></TabsContent>
   </Tabs>
  </div>
 </section>
}
export default CodeWorkspace;
