"use client"
import type { ReactNode } from "react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
/** Controlled, accessible Studio selection. Stable sentinel represents the app-default empty option. */
export function StudioSelect({label,value,onValueChange,options,disabled,className,triggerContent,triggerTitle,contentClassName}:{
 label:string;value:string;onValueChange:(value:string)=>void;options:readonly {value:string;label:string;disabled?:boolean;icon?:ReactNode}[];disabled?:boolean;className?:string;triggerContent?:ReactNode;triggerTitle?:string;contentClassName?:string
}) {
 const empty="__studio_default__";
 return <Select value={value||empty} onValueChange={(v:string)=>onValueChange(v===empty?"":v)} disabled={disabled}>
  <SelectTrigger aria-label={label} title={triggerTitle} className={className}><SelectValue placeholder={label}>{triggerContent}</SelectValue></SelectTrigger>
  <SelectContent position="popper" align="start" sideOffset={5} className={"studio-select-popover"+(contentClassName?" "+contentClassName:"")}>
    {options.map(o=><SelectItem key={o.value||empty} value={o.value||empty} disabled={o.disabled} textValue={o.label}>{o.icon}{o.label}</SelectItem>)}
  </SelectContent>
 </Select>
}
