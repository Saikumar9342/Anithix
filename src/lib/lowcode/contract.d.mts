export const manifest:{product:string;version:number;queries:Record<string,{fields:readonly string[];metrics:readonly string[]}>;actions:readonly string[]};
export function canonicalDefinition(d:unknown):string; export function definitionHash(d:unknown):Promise<string>; export function capabilityHash():Promise<string>;
