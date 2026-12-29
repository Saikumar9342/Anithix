import {exact,isPlain,validateProjectDraft,type ProjectDraft} from "./registry";
import {createProjectConfiguration,validateProjectConfiguration,type ProjectConfiguration} from "./integrations";
export const BUILTIN_PROJECT_IDS=["atom","orbis","graviton","lumen","forge","univault","pulse"] as const;
export const MAX_BUNDLE_BYTES=65536;
export const MAX_DRAFTS=20;
export interface ProjectBundle {schemaVersion:2;project:ProjectDraft;configuration:ProjectConfiguration}
export function validateProjectBundle(input:unknown):ProjectBundle|null{
 if(!isPlain(input)||!exact(input,["schemaVersion","project","configuration"])||input.schemaVersion!==2)return null;
 const project=validateProjectDraft(input.project);
 if(!project||(BUILTIN_PROJECT_IDS as readonly string[]).includes(project.id))return null;
 const configuration=validateProjectConfiguration(input.configuration,project.id);
 if(!configuration)return null;
 const bundle={schemaVersion:2 as const,project,configuration};
 return new TextEncoder().encode(JSON.stringify(bundle,null,2)).length<=MAX_BUNDLE_BYTES?bundle:null;
}
export function createProjectBundle(project:ProjectDraft):ProjectBundle{
 const b=validateProjectBundle({schemaVersion:2,project,configuration:createProjectConfiguration(project.id)});
 if(!b)throw new TypeError("Invalid project bundle");return b;
}
export function importProjectBundle(json:string):ProjectBundle|null{
 if(typeof json!=="string"||json.length>MAX_BUNDLE_BYTES||new TextEncoder().encode(json).length>MAX_BUNDLE_BYTES)return null;
 try{return validateProjectBundle(JSON.parse(json))}catch{return null}
}
export function exportProjectBundle(bundle:ProjectBundle):string{
 const safe=validateProjectBundle(bundle);if(!safe)throw new TypeError("Invalid project bundle");return JSON.stringify(safe,null,2);
}
