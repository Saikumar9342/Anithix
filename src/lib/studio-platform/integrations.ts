import {canonicalOrigin,exact,isPlain,validId} from "./registry";

export const ENVIRONMENTS = ["development","staging","production"] as const;
export const PROVIDERS = ["firebase","supabase","generic"] as const;
export const PUBLIC_ENUMS = ["development","staging","production","true","false","on","off","enabled","disabled","light","dark","system","debug","info","warn","error"] as const;
export type Environment = typeof ENVIRONMENTS[number];
export type Provider = typeof PROVIDERS[number];
export type PublicVariableValue = boolean | number | string;
export interface PublicVariable { name:string; value:PublicVariableValue }
export interface SecretReference { name:string; reference:"server-env"|"secret-manager" }
export interface EnvironmentGroup { id:Environment; publicVariables:PublicVariable[]; secretReferences:SecretReference[] }
export interface IntegrationMetadata { id:string; provider:Provider; label:string; environment:Environment; origin:string|null; secretReferenceNames:string[] }
export interface ProjectConfiguration { schemaVersion:2; projectId:string; environments:EnvironmentGroup[]; integrations:IntegrationMetadata[] }
export type SetupStatus = "unverified"|"configured";
export type VerifiedHealth = "healthy"|"degraded"|"unreachable";
export const MAX_CONFIG_BYTES=32768;
const envName = (v:unknown):v is Environment => typeof v==="string" && (ENVIRONMENTS as readonly string[]).includes(v);
const validEnvKey=(v:unknown):v is string=>typeof v==="string" && /^[A-Z][A-Z0-9_]{1,63}$/.test(v) && !v.includes("__") && !v.endsWith("_");
const safeLabel=(v:unknown):v is string=>typeof v==="string" && /^[A-Za-z0-9][A-Za-z0-9 ._-]{0,63}$/.test(v) && v.trim()===v;
/**
 * Public editor deliberately supports only origins, numeric/boolean flags, and
 * fixed enum values, not arbitrary strings. Key-like names are prohibited even
 * when a provider describes a key as public. A secret cannot be entered here.
 */
export const validPublicName=(v:unknown):v is string=>validEnvKey(v)&&/^(?:NEXT_PUBLIC_|VITE_|PUBLIC_|EXPO_PUBLIC_)[A-Z][A-Z0-9_]*$/.test(v) &&
 !/(?:KEY|SECRET|TOKEN|PASS(?:WORD|PHRASE)?|CREDENTIAL|AUTH|CERT|PRIVATE|DSN|COOKIE|SESSION|BEARER|SIGNATURE|CONNECTION_STRING)/i.test(v);
export function validatePublicValue(v:unknown):PublicVariableValue|null{
 if(typeof v==="boolean")return v;
 if(typeof v==="number"&&Number.isFinite(v)&&Math.abs(v)<=1000000000)return v;
 if(typeof v==="string" && ((PUBLIC_ENUMS as readonly string[]).includes(v) || canonicalOrigin(v)!==null))return v;
 return null;
}
function validateGroup(value:unknown):EnvironmentGroup|null{
 if(!isPlain(value)||!exact(value,["id","publicVariables","secretReferences"])||!envName(value.id)||
 !Array.isArray(value.publicVariables)||!Array.isArray(value.secretReferences)||value.publicVariables.length>24||value.secretReferences.length>24)return null;
 const publicVariables:PublicVariable[]=[],secretReferences:SecretReference[]=[],names=new Set<string>();
 for(const item of value.publicVariables){
  if(!isPlain(item)||!exact(item,["name","value"])||!validPublicName(item.name)||names.has(item.name))return null;
  const v=validatePublicValue(item.value);if(v===null)return null;
  names.add(item.name);publicVariables.push({name:item.name,value:v});
 }
 for(const item of value.secretReferences){
  if(!isPlain(item)||!exact(item,["name","reference"])||!validEnvKey(item.name)||validPublicName(item.name)||names.has(item.name)||
  (item.reference!=="server-env"&&item.reference!=="secret-manager"))return null;
  names.add(item.name);secretReferences.push({name:item.name,reference:item.reference});
 }
 return {id:value.id,publicVariables,secretReferences};
}
function validateIntegration(value:unknown,groups:EnvironmentGroup[]):IntegrationMetadata|null{
 if(!isPlain(value)||!exact(value,["id","provider","label","environment","origin","secretReferenceNames"])||!validId(value.id)||
 !(value.provider==="firebase"||value.provider==="supabase"||value.provider==="generic")||!safeLabel(value.label)||!envName(value.environment)||
 !Array.isArray(value.secretReferenceNames)||value.secretReferenceNames.length>12)return null;
 const origin=canonicalOrigin(value.origin);
 if(value.origin!==null&&!origin)return null;
 const group=groups.find(g=>g.id===value.environment);
 if(!group)return null;
 const names=new Set<string>(),available=new Set(group.secretReferences.map(x=>x.name));
 for(const key of value.secretReferenceNames){if(!validEnvKey(key)||!available.has(key)||names.has(key))return null;names.add(key);}
 return {id:value.id,provider:value.provider,label:value.label,environment:value.environment,origin,secretReferenceNames:[...names]};
}
/** Reject unknown fields including raw credentials, imported health, tokens and remote probe URLs. */
export function validateProjectConfiguration(value:unknown,expectedProjectId?:string):ProjectConfiguration|null{
 if(!isPlain(value)||!exact(value,["schemaVersion","projectId","environments","integrations"])||value.schemaVersion!==2||!validId(value.projectId)||
 (expectedProjectId!==undefined&&value.projectId!==expectedProjectId)||!Array.isArray(value.environments)||value.environments.length!==ENVIRONMENTS.length||
 !Array.isArray(value.integrations)||value.integrations.length>20)return null;
 const groups:EnvironmentGroup[]=[],groupIds=new Set<Environment>();
 for(const item of value.environments){const g=validateGroup(item);if(!g||groupIds.has(g.id))return null;groupIds.add(g.id);groups.push(g);}
 const integrations:IntegrationMetadata[]=[],integrationIds=new Set<string>();
 for(const item of value.integrations){const i=validateIntegration(item,groups);if(!i||integrationIds.has(i.id))return null;integrationIds.add(i.id);integrations.push(i);}
 const config={schemaVersion:2 as const,projectId:value.projectId,environments:ENVIRONMENTS.map(id=>groups.find(g=>g.id===id)!),integrations};
 return new TextEncoder().encode(JSON.stringify(config)).length<=MAX_CONFIG_BYTES?config:null;
}
export function createProjectConfiguration(projectId:string):ProjectConfiguration{
 const config=validateProjectConfiguration({schemaVersion:2,projectId,environments:ENVIRONMENTS.map(id=>({id,publicVariables:[],secretReferences:[]})),integrations:[]},projectId);
 if(!config)throw new TypeError("Invalid project configuration");return config;
}
export function importProjectConfiguration(json:string,expectedProjectId?:string):ProjectConfiguration|null{
 if(typeof json!=="string"||json.length>MAX_CONFIG_BYTES||new TextEncoder().encode(json).length>MAX_CONFIG_BYTES)return null;
 try{return validateProjectConfiguration(JSON.parse(json),expectedProjectId);}catch{return null;}
}
export function exportProjectConfiguration(config:ProjectConfiguration):string{
 const safe=validateProjectConfiguration(config);if(!safe)throw new TypeError("Invalid project configuration");
 const result=JSON.stringify(safe,null,2);
 if(new TextEncoder().encode(result).length>MAX_CONFIG_BYTES)throw new TypeError("Configuration export too large");
 return result;
}
/** Metadata configured is not connected/healthy. Secret references may still be missing in server secret store. */
export function getSetupStatus(config:ProjectConfiguration,integrationId:string):SetupStatus{
 const safe=validateProjectConfiguration(config);
 return safe?.integrations.find(i=>i.id===integrationId)?.origin?"configured":"unverified";
}
export interface HealthEvidence { integrationId:string; status:VerifiedHealth; checkedAt:number }
/**
 * This is a renderer-only parser after an application-owned, authenticated,
 * independently authorized server/adapter check. It does NOT authenticate input.
 * Never call with imported data, unauthenticated postMessage, or arbitrary URL
 * probe results. Do not persist the returned evidence.
 */
export function parseAuthenticatedHealthEvidence(value:unknown,config:ProjectConfiguration,now:number):HealthEvidence|null{
 if(!isPlain(value)||!exact(value,["integrationId","status","checkedAt"])||!validId(value.integrationId)||
 !(value.status==="healthy"||value.status==="degraded"||value.status==="unreachable")||
 typeof value.checkedAt!=="number"||!Number.isSafeInteger(value.checkedAt)||!Number.isSafeInteger(now)||
 value.checkedAt<=0||value.checkedAt>now||now-value.checkedAt>300000||getSetupStatus(config,value.integrationId)!=="configured")return null;
 return {integrationId:value.integrationId,status:value.status,checkedAt:value.checkedAt};
}

