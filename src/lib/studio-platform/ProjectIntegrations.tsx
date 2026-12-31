"use client";
import {Button} from "@/components/ui/button";
import {Server,SlidersHorizontal,LockKeyhole} from "lucide-react";
import {Input} from "@/components/ui/input";
import {Checkbox} from "@/components/ui/checkbox";
import {StudioSelect} from "@/components/ui/studio-select";
import {useEffect,useId,useRef,useState} from "react";
import {
  createProjectConfiguration, ENVIRONMENTS, PROVIDERS, PUBLIC_ENUMS, MAX_CONFIG_BYTES,
  exportProjectConfiguration, importProjectConfiguration, validateProjectConfiguration,
  getSetupStatus, type ProjectConfiguration, type Environment, type Provider, type SecretReference,
} from "./integrations";

export interface ProjectIntegrationsProps {
  projectId:string;
  /** Optional owner-authenticated persisted metadata. Do not use public/localStorage. */
  configuration?:ProjectConfiguration;
  /** Persist only validated metadata using an authenticated owner-scoped store. */
  onChange?:(config:ProjectConfiguration)=>void;
}
const titleCase=(s:string)=>s.charAt(0).toUpperCase()+s.slice(1);
const panel="pi-panel";
const button="pi-button";
const field="pi-field";
const label="pi-label";
export default function ProjectIntegrations({projectId,configuration,onChange}:ProjectIntegrationsProps){
  const uid=useId();
  const [config,setConfig]=useState(()=>validateProjectConfiguration(configuration,projectId)??createProjectConfiguration(projectId));
  const [environment,setEnvironment]=useState<Environment>("development");
  const [configView,setConfigView]=useState<"services"|"variables"|"references">("services");
  const [provider,setProvider]=useState<Provider>("firebase");
  const [integrationId,setIntegrationId]=useState("");
  const [integrationLabel,setIntegrationLabel]=useState("");
  const [origin,setOrigin]=useState("");
  const [selectedRefs,setSelectedRefs]=useState<string[]>([]);
  const [variableName,setVariableName]=useState("");
  const [valueType,setValueType]=useState<"origin"|"enum"|"number"|"boolean">("boolean");
  const [variableValue,setVariableValue]=useState("false");
  const [secretName,setSecretName]=useState("");
  const [secretType,setSecretType]=useState<SecretReference["reference"]>("server-env");
  const [notice,setNotice]=useState("");
  const fileInput=useRef<HTMLInputElement>(null);
  useEffect(()=>{
// eslint-disable-next-line react-hooks/set-state-in-effect -- Import validated external configuration on controlled project/config changes.
    setConfig(validateProjectConfiguration(configuration,projectId)??createProjectConfiguration(projectId));
  },[projectId,configuration]);
  const active=config.environments.find(g=>g.id===environment);
  if(!active||config.projectId!==projectId)return null;
  const save=(candidate:ProjectConfiguration,success="Draft updated.")=>{
    const safe=validateProjectConfiguration(candidate,projectId);
    if(!safe){setNotice("Not saved. Check the field format, duplicates, limits and references. No credential values are accepted.");return false;}
    setConfig(safe);onChange?.(safe);setNotice(success);return true;
  };
  const groupUpdate=(patch:Partial<Pick<typeof active,"publicVariables"|"secretReferences">>)=>({
    ...config,environments:config.environments.map(g=>g.id===environment?{...g,...patch}:g),
  });
  const selectEnvironment=(id:Environment)=>{setEnvironment(id);setSelectedRefs([]);};
  const addVariable=()=>{
    const value=valueType==="number"?(variableValue.trim()===""?NaN:Number(variableValue)):valueType==="boolean"?variableValue==="true":variableValue;
    if(save(groupUpdate({publicVariables:[...active.publicVariables,{name:variableName,value}]}))){setVariableName("");setVariableValue(valueType==="boolean"?"false":"");}
  };
  const addReference=()=>{
    if(save(groupUpdate({secretReferences:[...active.secretReferences,{name:secretName,reference:secretType}]})))setSecretName("");
  };
  const addIntegration=()=>{
    if(save({...config,integrations:[...config.integrations,{id:integrationId,provider,label:integrationLabel,environment,origin:origin||null,secretReferenceNames:selectedRefs}]})){
      setIntegrationId("");setIntegrationLabel("");setOrigin("");setSelectedRefs([]);
    }
  };
  const download=()=>{
    try{
      const blob=new Blob([exportProjectConfiguration(config)],{type:"application/json"});
      const url=URL.createObjectURL(blob);
      const a=document.createElement("a");a.href=url;a.download=projectId+"-configuration.json";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
      setNotice("Metadata-only JSON exported. Keep it private; no secret values are included.");
    }catch{setNotice("The configuration could not be exported.");}
  };
  const upload=async(file:File|undefined)=>{
    if(!file)return;
    try{
      if(file.size>MAX_CONFIG_BYTES)throw Error();
      const imported=importProjectConfiguration(await file.text(),projectId);
      if(!imported)throw Error();
      save(imported,"Configuration imported as a draft. No connection or health check was performed.");
    }catch{setNotice("Not imported. Invalid or oversized project configuration; secret values, unknown fields and other project IDs are not accepted.");}
    finally{if(fileInput.current)fileInput.current.value="";}
  };
  return <section aria-label="Project integrations and configuration" className="pi-root">
    <header className="pi-intro">
      <div className="pi-head-row">
        <div className="pi-min"><p className="pi-kicker">Project configuration / V2</p>
          <h2 className="pi-heading">Services &amp; environment</h2>
          <p className="pi-description">Manage metadata for each environment. Nothing connects or exposes secrets until an authorized backend verifies it.</p></div>
        <div className="pi-actions">
          <Button variant="outline" size="studio" type="button" className={button} onClick={()=>fileInput.current?.click()}>Import JSON</Button>
          <Button variant="outline" size="studio" type="button" className={button} onClick={download}>Export JSON</Button>
          <input ref={fileInput} type="file" accept=".json,application/json" className="pi-visually-hidden" aria-label="Import project configuration JSON" onChange={e=>void upload(e.target.files?.[0])}/>
        </div>
      </div>
      <div className="pi-environments" role="group" aria-label="Environment">
        {ENVIRONMENTS.map(id=><Button variant="outline" size="studio" key={id} type="button" aria-pressed={id===environment} onClick={()=>selectEnvironment(id)} className="pi-environment-button">{titleCase(id)}</Button>)}
      </div>
      <p className="pi-security-note">No raw keys or passwords belong here. Actual secrets remain in each authenticated product backend or approved vault.</p>
      <p role="status" aria-live="polite" className="pi-notice">{notice}</p>
    </header>
    <div className="pi-config-nav" role="group" aria-label="Environment configuration type">
      <Button type="button" variant="ghost" size="studio" aria-pressed={configView==="services"} onClick={()=>setConfigView("services")}><Server size={16}/><span>Services</span><b>{config.integrations.filter(i=>i.environment===environment).length}</b></Button>
      <Button type="button" variant="ghost" size="studio" aria-pressed={configView==="variables"} onClick={()=>setConfigView("variables")}><SlidersHorizontal size={16}/><span>Public variables</span><b>{active.publicVariables.length}</b></Button>
      <Button type="button" variant="ghost" size="studio" aria-pressed={configView==="references"} onClick={()=>setConfigView("references")}><LockKeyhole size={16}/><span>Secret references</span><b>{active.secretReferences.length}</b></Button>
    </div>
    <div className="pi-layout" data-config-view={configView}>
      <section className={panel} aria-labelledby={uid+"-services"} hidden={configView!=="services"}>
        <h3 id={uid+"-services"} className="pi-section-title">Services</h3>
        <p className="pi-hint">Configured means that a service origin was recorded. No request is sent from Studio. Health is unavailable until an authenticated server adapter reports fresh evidence.</p>
        <ul className="pi-records">
          {config.integrations.filter(i=>i.environment===environment).map(i=><li key={i.id} className="pi-record pi-service-record">
            <div className="pi-record-head"><strong className="pi-record-name">{i.label}</strong><span className="pi-badge">{getSetupStatus(config,i.id)==="configured"?"Configured · health unverified":"Not configured"}</span></div>
            <p className="pi-record-detail">{titleCase(i.provider)} · {i.origin??"No origin"}</p>
            <Button variant="outline" size="studio" type="button" className="pi-button pi-remove" aria-label={`Remove metadata: ${i.label}`} onClick={()=>save({...config,integrations:config.integrations.filter(x=>x.id!==i.id)})}>Remove metadata</Button>
          </li>)}
          {!config.integrations.some(i=>i.environment===environment)&&<li className="pi-empty">No services configured.</li>}
        </ul>
        <div className="pi-form" aria-label="Add service metadata">
          <label className={label}>Provider<StudioSelect label="Provider" className={field} value={provider} onValueChange={v=>setProvider(v as Provider)} options={PROVIDERS.map(value=>({value,label:titleCase(value)}))}/></label>
          <label className={label}>Service identifier<Input className={field} maxLength={48} value={integrationId} onChange={e=>setIntegrationId(e.target.value)} placeholder="content-api"/></label>
          <label className={label}>Display label<Input className={field} maxLength={64} value={integrationLabel} onChange={e=>setIntegrationLabel(e.target.value)} placeholder="Content API"/></label>
          <label className={label}>Canonical HTTPS origin (optional)<Input className={field} type="url" maxLength={253} value={origin} onChange={e=>setOrigin(e.target.value)} placeholder="https://service.example.com"/></label>
          {active.secretReferences.length>0&&<fieldset className="pi-checkboxes"><legend className="pi-label-text">Required reference names</legend>{active.secretReferences.map(r=><label key={r.name} className="pi-check-row"><Checkbox aria-label={r.name} checked={selectedRefs.includes(r.name)} onCheckedChange={(checked:boolean|"indeterminate")=>setSelectedRefs(v=>checked===true?[...v,r.name]:v.filter(x=>x!==r.name))}/>{r.name}</label>)}</fieldset>}
          <Button variant="outline" size="studio" className="pi-button pi-primary" type="button" onClick={addIntegration}>Add service metadata</Button>
        </div>
      </section>
      <div className="pi-column" hidden={configView==="services"}>
        <section className={panel} aria-labelledby={uid+"-public"} hidden={configView!=="variables"}>
          <h3 id={uid+"-public"} className="pi-section-title">Public variables</h3>
          <p className="pi-hint">Only public-prefixed setting names, HTTPS origins, bounded numbers, booleans and approved enum values. Keys and credentials are rejected.</p>
          <ul className="pi-records">{!active.publicVariables.length&&<li className="pi-empty">No public variables recorded for this environment.</li>}{active.publicVariables.map(v=><li key={v.name} className="pi-record pi-inline-record">
            <div className="pi-min"><div className="pi-record-name">{v.name}</div><div className="pi-record-detail">{String(v.value)}</div></div><Button variant="outline" size="studio" type="button" className="pi-button pi-remove" aria-label={`Remove public variable: ${v.name}`} onClick={()=>save(groupUpdate({publicVariables:active.publicVariables.filter(x=>x.name!==v.name)}))}>Remove</Button>
          </li>)}</ul>
          <div className="pi-form">
            <label className={label}>Variable name<Input className={field} maxLength={64} placeholder="NEXT_PUBLIC_FEATURE_ENABLED" value={variableName} onChange={e=>setVariableName(e.target.value)}/></label>
            <label className={label}>Value type<StudioSelect label="Value type" className={field} value={valueType} onValueChange={v=>{const t=v as typeof valueType;setValueType(t);setVariableValue(t==="boolean"?"false":t==="enum"?"development":"");}} options={[{value:"boolean",label:"Boolean"},{value:"number",label:"Number"},{value:"enum",label:"Approved enum"},{value:"origin",label:"HTTPS origin"}]}/></label>
            <label className={label}>Public value{valueType==="boolean"||valueType==="enum"?<StudioSelect label="Public value" className={field} value={variableValue} onValueChange={setVariableValue} options={(valueType==="boolean"?["false","true"]:PUBLIC_ENUMS).map(value=>({value,label:value}))}/>:<Input className={field} type={valueType==="number"?"number":"url"} maxLength={253} value={variableValue} onChange={e=>setVariableValue(e.target.value)}/>}</label>
            <Button variant="outline" size="studio" type="button" className="pi-button pi-primary" onClick={addVariable}>Add public variable</Button>
          </div>
        </section>
        <section className={panel} aria-labelledby={uid+"-refs"} hidden={configView!=="references"}>
          <h3 id={uid+"-refs"} className="pi-section-title">Secret references</h3>
          <p className="pi-hint">Reference names only. Enter an alias such as DATABASE_URL, not its value. The server owner must configure the secret independently. Neither availability nor encryption is verified here.</p>
          <ul className="pi-records">{!active.secretReferences.length&&<li className="pi-empty">No secret references recorded for this environment.</li>}{active.secretReferences.map(r=><li key={r.name} className="pi-record pi-inline-record">
            <div className="pi-min"><div className="pi-record-name">{r.name}</div><div className="pi-record-detail">{r.reference} · value not stored</div></div>
            <Button variant="outline" size="studio" type="button" className="pi-button pi-remove" aria-label={`Remove secret reference: ${r.name}`} disabled={config.integrations.some(i=>i.environment===environment&&i.secretReferenceNames.includes(r.name))} onClick={()=>save(groupUpdate({secretReferences:active.secretReferences.filter(x=>x.name!==r.name)}))}>Remove</Button>
          </li>)}</ul>
          <div className="pi-form">
            <label className={label}>Reference name<Input className={field} maxLength={64} placeholder="DATABASE_URL" value={secretName} onChange={e=>setSecretName(e.target.value)}/></label>
            <label className={label}>Storage location<StudioSelect label="Storage location" className={field} value={secretType} onValueChange={v=>setSecretType(v as typeof secretType)} options={[{value:"server-env",label:"Server environment"},{value:"secret-manager",label:"Secret manager"}]}/></label>
            <Button variant="outline" size="studio" type="button" className="pi-button pi-primary" onClick={addReference}>Add reference (no value)</Button>
          </div>
        </section>
      </div>
    </div>
    <p className="pi-footer-note">Firebase: use your product&apos;s own Firebase project and authenticated backend. Supabase: configure its project and server credentials in the backend secret store. Generic API: use a dedicated, authenticated server adapter with an explicit endpoint allowlist. Studio never performs arbitrary URL health probes.</p>
  </section>;
}

