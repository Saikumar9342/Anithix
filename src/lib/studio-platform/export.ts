import {validateProjectDraft,validateSelection,type ProjectDraft,type CapabilitySelection} from "./registry";
/** Data-only native design proposal; never marks runtime support or applied state. */
export function exportNativeTokens(project:ProjectDraft,selection:CapabilitySelection){
  const p=validateProjectDraft(project),s=validateSelection(selection);
  if(!p||p.platform==="web"||!s)throw new TypeError("Invalid native export");
  return {schemaVersion:2 as const,projectId:p.id,platform:p.platform,status:"proposal" as const,tokens:s};
}
