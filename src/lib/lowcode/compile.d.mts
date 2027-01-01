import type {Composition} from "../../components/studio-platform/builder-model.mjs";
export type Mapping={query?:string;fields?:string[];min?:number;max?:number;required?:boolean;screen?:string;conditionField?:string;conditionValue?:string};
export function compileComposition(source:Composition,mappings:Record<string,Mapping>,version?:number):unknown;
