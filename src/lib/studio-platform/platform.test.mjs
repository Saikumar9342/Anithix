import test from "node:test";
import assert from "node:assert/strict";
import registry_module from "./registry.ts";
const { createProjectDraft,canonicalOrigin,validateProjectDraft,validateDescriptor,validateSelection,previewUrl }=registry_module;
import web_sdk_module from "./web-sdk.ts";
const {registerStudioAdapter,MESSAGES}=web_sdk_module;
import parent_module from "./parent.ts";
const {connectStudioPreview}=parent_module;
import export_module from "./export.ts";
const {exportNativeTokens}=export_module;
const origin="https://app.example.com", studio="https://studio.anithix.com", nonce="0123456789abcdef0123456789abcdef";
const project=createProjectDraft({id:"new-app",name:"New app",platform:"web",previewOrigin:origin});
test("registry: exact data shape and safe origin",()=>{
 assert.equal(previewUrl(project,nonce),origin+"/studio-preview?nonce="+nonce);
 for(const bad of ["http://app.example.com","https://app.example.com:443","https://app.example.com:8443","https://app.example.com/path","https://user@app.example.com","https://app.example.com?secret=12","https://127.0.0.1","https://[::1]","https://10.0.0.1","https://0x7f000001","https://service.local","https://a.internal","https://app.example.com/","https://APP.EXAMPLE.COM"])assert.equal(canonicalOrigin(bad),null,bad);
 assert.equal(validateProjectDraft({...project,password:"secret"}),null);
 assert.equal(validateProjectDraft({...project,status:"live"}),null);
 assert.equal(validateProjectDraft({...project,platform:"desktop"}),null);
 assert.equal(validateProjectDraft({...project,name:"<script>"}),null);
 assert.equal(validateDescriptor({schemaVersion:2,projectId:project.id,capabilities:{radius:["sharp","sharp"]}}),null);
 assert.equal(validateDescriptor({schemaVersion:2,projectId:project.id,capabilities:{script:["evil"]}}),null);
 assert.equal(validateSelection(JSON.parse('{"__proto__":"pollute"}')),null);
 assert.equal(validateSelection({buttonStyle:"url(foo)"}),null);
 assert.equal(validateSelection({density:"compact"},{density:["comfortable"]}),null);
});
test("native token export never claims connectivity",()=>{
 const native=createProjectDraft({id:"native",name:"Native",platform:"desktop"});
 assert.deepEqual(exportNativeTokens(native,{motion:"reduced"}),{schemaVersion:2,projectId:"native",platform:"desktop",status:"proposal",tokens:{motion:"reduced"}});
 assert.throws(()=>exportNativeTokens(project,{}));
});
// Bidirectional Window/postMessage fixture invokes public SDK and parent APIs, simulates browser source+origin.
function harness(){
 const parentListeners=new Set(),childListeners=new Set(),acks=[], applied=[];
 const parent={location:{origin:studio},addEventListener:(t,cb)=>parentListeners.add(cb),removeEventListener:(t,cb)=>parentListeners.delete(cb)};
 const child={addEventListener:(t,cb)=>childListeners.add(cb),removeEventListener:(t,cb)=>childListeners.delete(cb)};
 const parentProxy={postMessage:(data,target)=>{if(target===studio)for(const cb of parentListeners)cb({source:childProxy,origin,data});}};
 const childProxy={postMessage:(data,target)=>{if(target===origin)for(const cb of childListeners)cb({source:parentProxy,origin:studio,data});}};
 child.parent=parentProxy;
 const frame={contentWindow:childProxy,setAttribute(k,v){this[k]=v}};
 let ready,reset=0;
 const connection=connectStudioPreview({project,iframe:frame,nonce,window:parent,onReady:d=>ready=d,onApplied:id=>acks.push(id)});
 const adapter=registerStudioAdapter({projectId:project.id,studioOrigin:studio,nonce,capabilities:{density:["compact","comfortable"]},window:child,apply:selection=>{applied.push(selection);return selection.density==="compact"},reset:()=>reset++});
 return {connection,adapter,frame,ready,acks,applied,reset:()=>reset,parentListeners,childListeners,parentProxy,childProxy};
}
test("end-to-end SDK control; unsupported, replay, foreign, malformed, close",()=>{
 const h=harness();
 assert.equal(h.frame.sandbox,"allow-scripts allow-same-origin");
 assert.equal(h.frame.referrerPolicy,"no-referrer");
 assert.equal(h.frame.src,origin+"/studio-preview?nonce="+nonce);
 assert.deepEqual(h.ready.capabilities,{density:["compact","comfortable"]});
 assert.equal(h.connection.apply({radius:"sharp"}),null);
 assert.equal(h.connection.apply({density:"compact"}),1);
 assert.deepEqual(h.acks,[1]); assert.deepEqual(h.applied,[{density:"compact"}]);
 const data={type:MESSAGES.config,schemaVersion:2,projectId:project.id,nonce,requestId:2,selection:{density:"compact"}};
 const send=(e)=>[...h.childListeners].forEach(fn=>fn(e));
 for(const e of [{source:{},origin:studio,data},{source:h.parentProxy,origin:"https://evil.example.com",data},{source:h.parentProxy,origin:studio,data:{...data,nonce:"0".repeat(32)}},{source:h.parentProxy,origin:studio,data:{...data,requestId:1}},{source:h.parentProxy,origin:studio,data:{...data,token:"secret"}},{source:h.parentProxy,origin:studio,data:{...data,selection:{density:"bogus"}}}])send(e);
 assert.equal(h.applied.length,1);
 assert.equal(h.connection.apply({density:"comfortable"}),2);
 assert.equal(h.applied.length,2);assert.deepEqual(h.acks,[1]); // callback refuses actual binding
 // Parent ignores stale, foreign and malformed forged ACK.
 const ack={type:MESSAGES.applied,schemaVersion:2,projectId:project.id,nonce,requestId:2};
 for(const e of [{source:{},origin,data:ack},{source:h.childProxy,origin:"https://evil.example.com",data:ack},{source:h.childProxy,origin,data:{...ack,requestId:1}},{source:h.childProxy,origin,data:{...ack,data:"secret"}}]) for(const fn of h.parentListeners)fn(e);
 assert.deepEqual(h.acks,[1]);
 h.connection.close();assert.equal(h.reset(),1); assert.equal(h.parentListeners.size,0);assert.equal(h.childListeners.size,0);
 assert.equal(h.connection.apply({density:"compact"}),null);
});
