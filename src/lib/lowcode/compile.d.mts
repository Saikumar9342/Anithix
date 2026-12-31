import type {Composition} from "../../components/studio-platform/builder-model.mjs";
export type Mapping={query?:string;fields?:string[];min?:number;conditionField?:string;conditionValue?:string};
export function compileComposition(source:Composition,mappings:Record<string,Mapping>):unknown;
