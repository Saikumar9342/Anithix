'use client';
import {useCallback,useEffect,useState} from 'react';
import {PanelLeftClose,PanelLeftOpen,PanelRightClose,PanelRightOpen,PanelTopClose,PanelTopOpen} from 'lucide-react';
import {Button} from '@/components/ui/button';

/** UI-only workspace preference; never touches a product configuration or draft. */
export function usePanelCollapsed(key:string,initial=false){
 const [collapsed,setCollapsed]=useState(initial);
 const storageKey='anithix-studio:panel:'+key;
// eslint-disable-next-line react-hooks/set-state-in-effect -- Hydrate the browser-only panel preference without introducing server/client mismatch.
 useEffect(()=>{try{const saved=localStorage.getItem(storageKey);setCollapsed(saved===null?initial:saved==='1')}catch{}},[storageKey,initial]);
 const set=useCallback((next:boolean)=>{setCollapsed(next);try{localStorage.setItem(storageKey,next?'1':'0')}catch{}},[storageKey]);
 return [collapsed,set] as const;
}
export function PanelToggle({label,collapsed,controls,onToggle,side='left',compact=false,className=''}:{label:string;collapsed:boolean;controls:string;onToggle:()=>void;side?:'left'|'right'|'top';compact?:boolean;className?:string}){
 const Icon=side==='right'?(collapsed?PanelRightOpen:PanelRightClose):side==='top'?(collapsed?PanelTopOpen:PanelTopClose):(collapsed?PanelLeftOpen:PanelLeftClose);
 const action=(collapsed?'Show ':'Hide ')+label+' panel';
 return <Button type="button" variant="outline" size="studio" className={'studio-panel-toggle '+(compact?'studio-panel-toggle-icon ':'')+className} title={action} aria-label={action} aria-expanded={!collapsed} aria-controls={controls} onClick={onToggle}><Icon size={16}/>{!compact&&<span>{collapsed?'Show ':'Hide '}{label}</span>}</Button>;
}
