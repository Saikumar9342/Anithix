import {exact,isPlain,validRequest,validateCapabilities,validateProjectDraft,validateSelection,previewUrl,type ProjectDraft,type ProjectDescriptor,type CapabilityDescriptor,type CapabilitySelection} from "./registry";
import {MESSAGES} from "./web-sdk";
export interface ParentOptions {
  project:ProjectDraft;
  iframe:HTMLIFrameElement;
  nonce:string;
  onReady:(descriptor:ProjectDescriptor)=>void;
  onApplied:(requestId:number)=>void;
  onError?:(reason:string)=>void;
  window?:Window;
}
/** Call before navigation; explicit sandbox, no-referrer and fixed child route. */
export function connectStudioPreview(options:ParentOptions){
  const project=validateProjectDraft(options.project);
  if(!project||!project.previewOrigin)throw new TypeError("Invalid web preview");
  const url=previewUrl(project,options.nonce),win=options.window??window,frame=options.iframe;
  const base={schemaVersion:2,projectId:project.id,nonce:options.nonce} as const;
  const origin=project.previewOrigin;
  if(origin===win.location.origin)throw new TypeError("Preview must be cross-origin");
  let caps:CapabilityDescriptor|null=null,last=0,pending:number|null=null,closed=false;
  function receive(event:MessageEvent){
    if(closed||event.source!==frame.contentWindow||event.origin!==origin||!isPlain(event.data))return;
    const d=event.data;
    if(d.schemaVersion!==2||d.projectId!==project!.id||d.nonce!==base.nonce)return;
    if(d.type===MESSAGES.ready&&exact(d,["type","schemaVersion","projectId","nonce","capabilities"])&&!caps){
      const negotiated=validateCapabilities(d.capabilities);
      if(!negotiated){options.onError?.("Invalid capability descriptor");return;}
      caps=negotiated;
      options.onReady({schemaVersion:2,projectId:project!.id,capabilities:validateCapabilities(negotiated)!});
    }else if(d.type===MESSAGES.applied&&exact(d,["type","schemaVersion","projectId","nonce","requestId"])&&validRequest(d.requestId)&&d.requestId===pending){
      pending=null;options.onApplied(d.requestId);
    }
  }
  win.addEventListener("message",receive);
  frame.setAttribute("sandbox","allow-scripts allow-same-origin");
  frame.referrerPolicy="no-referrer";
  frame.src=url;
  return {
    apply(selection:CapabilitySelection):number|null{
      if(closed||!caps||!frame.contentWindow)return null;
      const safe=validateSelection(selection,caps); if(!safe)return null;
      const requestId=++last; pending=requestId;
      frame.contentWindow.postMessage({...base,type:MESSAGES.config,requestId:pending,selection:safe},origin);
      return requestId;
    },
    close(){
      if(closed)return;
      closed=true;win.removeEventListener("message",receive);
      frame.contentWindow?.postMessage({...base,type:MESSAGES.close},origin);
      caps=null;pending=null;frame.src="about:blank";
    },
  };
}


