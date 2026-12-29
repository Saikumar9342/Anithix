import {canonicalOrigin,exact,isPlain,validId,validNonce,validRequest,validateCapabilities,validateSelection,type CapabilityDescriptor,type CapabilitySelection} from "./registry";
const TYPES={ready:"ANITHIX_STUDIO_V2_READY",config:"ANITHIX_STUDIO_V2_CONFIG",applied:"ANITHIX_STUDIO_V2_APPLIED",close:"ANITHIX_STUDIO_V2_CLOSE"} as const;
export const MESSAGES=TYPES;
export interface AdapterOptions {
  projectId:string;
  studioOrigin:string;
  nonce:string;
  capabilities:CapabilityDescriptor;
  /** Atomically bind supported settings to actual mounted app UI. Return true only after successful binding. */
  apply:(selection:CapabilitySelection)=>boolean;
  /** Restore ephemeral changes. Must not persist. */
  reset?:()=>void;
  window?:Window;
}
/** Invoke only inside the dedicated, authorized, read-only mounted app route. */
export function registerStudioAdapter(options:AdapterOptions):{close:()=>void} {
  const win=options.window??window, parent=win.parent;
  const caps=validateCapabilities(options.capabilities), studio=canonicalOrigin(options.studioOrigin);
  if (!caps || !studio || !validId(options.projectId) || !validNonce(options.nonce) || parent===win) throw new TypeError("Invalid adapter");
  let latest=0, closed=false;
  const base={schemaVersion:2,projectId:options.projectId,nonce:options.nonce} as const;
  const close=()=>{if(closed)return;closed=true;win.removeEventListener("message",receive);try{options.reset?.();}catch{/* fail closed */}};
  function receive(event:MessageEvent){
    if(closed||event.source!==parent||event.origin!==studio||!isPlain(event.data))return;
    const d=event.data;
    if(d.schemaVersion!==2||d.projectId!==base.projectId||d.nonce!==base.nonce)return;
    if(d.type===TYPES.close&&exact(d,["type","schemaVersion","projectId","nonce"])){close();return;}
    if(d.type!==TYPES.config||!exact(d,["type","schemaVersion","projectId","nonce","requestId","selection"])||!validRequest(d.requestId)||d.requestId<=latest)return;
    const selection=validateSelection(d.selection,caps!);
    if(!selection)return;
    latest=d.requestId;
    let applied=false;
    try {applied=options.apply(selection)===true;} catch {/* no acknowledgement */}
    if(applied&&!closed)parent.postMessage({...base,type:TYPES.applied,requestId:latest},studio!);
  }
  win.addEventListener("message",receive);
  parent.postMessage({...base,type:TYPES.ready,capabilities:caps},studio);
  return {close};
}

