export type CapabilityManifest={product:string;version:number;queries:Record<string,{fields:readonly string[];metrics:readonly string[]}>;actions:readonly string[];screens?:readonly string[]};
export const manifest:CapabilityManifest;export const manifestV2:CapabilityManifest;export function capabilityManifest(version?:number):CapabilityManifest;
export function canonicalDefinition(d:unknown):string; export function definitionHash(d:unknown):Promise<string>; export function capabilityHash(version?:number):Promise<string>;
