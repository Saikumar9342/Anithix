'use client';
import {useCallback,useEffect,useId,useMemo,useRef,useState,type KeyboardEvent,type ReactNode} from 'react';
import {ArrowDown,ArrowUp,CornerDownLeft,Search,Command,ChevronRight,SearchX} from 'lucide-react';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import {Dialog,DialogTrigger,DialogContent,DialogTitle,DialogDescription} from '@/components/ui/dialog';
import {matchStudioCommands} from './studio-command-model.mjs';
import './studio-command-palette.css';

export type StudioCommand={id:string;group:string;label:string;description:string;keywords?:string;icon:ReactNode;run:()=>void};
export function StudioCommandPalette({commands,context,enabled}:{commands:readonly StudioCommand[];context:string;enabled:boolean}){
 const [open,setOpen]=useState(false),[query,setQuery]=useState(''),[index,setIndex]=useState(0);
 const searchRef=useRef<HTMLInputElement>(null),triggerRef=useRef<HTMLButtonElement>(null),chosen=useRef(false);
 const listId=useId(),results=useMemo(()=>matchStudioCommands(commands,query),[commands,query]);
 const active=results.length?Math.min(index,results.length-1):-1;
 const changeOpen=useCallback((next:boolean)=>{if(next&&!enabled)return;setOpen(next);if(next){chosen.current=false;setQuery('');setIndex(0)}},[enabled]);
// eslint-disable-next-line react-hooks/set-state-in-effect -- Close the external keyboard command surface on permission loss.
 useEffect(()=>{if(!enabled)setOpen(false)},[enabled]);
 useEffect(()=>{if(!enabled)return;const handle=(e:globalThis.KeyboardEvent)=>{if((e.ctrlKey||e.metaKey)&&!e.altKey&&!e.shiftKey&&e.key.toLowerCase()==='k'&&!e.isComposing){if(!open&&document.querySelector('[role="dialog"][data-state="open"]'))return;e.preventDefault();changeOpen(!open)}};document.addEventListener('keydown',handle);return()=>document.removeEventListener('keydown',handle)},[enabled,open,changeOpen]);
 useEffect(()=>{if(open&&active>=0)document.getElementById(listId+'-'+active)?.scrollIntoView({block:'nearest'});},[open,active,listId]);
 function execute(command:StudioCommand){if(!enabled)return;chosen.current=true;setOpen(false);command.run()}
 function handleKey(e:KeyboardEvent<HTMLInputElement>){
  if(e.nativeEvent.isComposing)return;
  if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();if(results.length)setIndex((active+(e.key==='ArrowDown'?1:results.length-1))%results.length)}
  if(e.key==='Enter'&&active>=0){e.preventDefault();execute(results[active])}
 }
 if(!enabled)return null;
 return <Dialog open={open&&enabled} onOpenChange={changeOpen}>
  <DialogTrigger asChild><Button ref={triggerRef} variant="outline" size="studio" className="studio-command-trigger" aria-label="Search Studio commands" title="Search Studio (Ctrl+K)"><Search size={16}/><span>Search Studio</span><kbd>Ctrl K</kbd></Button></DialogTrigger>
  <DialogContent className="studio-command-dialog" showCloseButton={false} onOpenAutoFocus={e=>{e.preventDefault();searchRef.current?.focus()}} onCloseAutoFocus={e=>{e.preventDefault();if(chosen.current){requestAnimationFrame(()=>{const sel=document.querySelector<HTMLElement>('.workspace-tabs [aria-selected="true"]');(sel??triggerRef.current)?.focus()})}else triggerRef.current?.focus()}}>
    <div className="studio-command-header"><div className="studio-command-symbol"><Command size={19}/></div><div><DialogTitle>Command center</DialogTitle><DialogDescription>Find a product, workspace or editor command.</DialogDescription></div><span className="studio-command-context">{context}</span></div>
    <div className="studio-command-search"><Search size={20}/><Input ref={searchRef} value={query} onChange={e=>{setQuery(e.target.value);setIndex(0)}} onKeyDown={handleKey} aria-label="Find Studio commands" role="combobox" aria-autocomplete="list" aria-expanded="true" aria-controls={listId} aria-activedescendant={active>=0?listId+'-'+active:undefined} placeholder="Search anything in Studio…" autoComplete="off"/><Button size="studio" variant="ghost" type="button" aria-label="Close command center" className="studio-command-escape" onClick={()=>changeOpen(false)}>Esc</Button></div>
    <div id={listId} role="listbox" aria-label="Studio commands" className="studio-command-results">
      {results.length?results.map((c,i)=><div key={c.id} className="studio-command-entry">{(i===0||results[i-1].group!==c.group)&&<div className="studio-command-group" aria-hidden="true">{c.group}</div>}<button type="button" role="option" aria-selected={i===active} id={listId+'-'+i} tabIndex={-1} onMouseMove={()=>setIndex(i)} onClick={()=>execute(c)}><span className="studio-command-icon">{c.icon}</span><span className="studio-command-text"><b>{c.label}</b><small>{c.description}</small></span><ChevronRight className="studio-command-arrow" size={16}/></button></div>):<div className="studio-command-empty"><SearchX size={25}/><strong>No matching commands</strong><span>Try a product name, Canvas, or colors.</span></div>}
    </div>
    <div className="studio-command-footer"><span><kbd><ArrowUp size={11}/></kbd><kbd><ArrowDown size={11}/></kbd> Navigate</span><span><kbd><CornerDownLeft size={12}/></kbd> Open</span><span><kbd>Esc</kbd> Close</span><span className="studio-command-count" role="status">{results.length} {results.length===1?'command':'commands'}</span></div>
  </DialogContent>
 </Dialog>
}
