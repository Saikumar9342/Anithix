import type {Composition} from "../../components/studio-platform/builder-model.mjs";
import type {Mapping} from "./compile.mjs";
import type {CapabilityManifest} from "./contract.mjs";
export const atomManifest:CapabilityManifest;
export const ATOM_RUNTIME_BLOCKS:readonly string[];
export function compileAtomComposition(source:Composition,mappings:Record<string,Mapping>):unknown;
export function exportAtomComposition(source:Composition,mappings:Record<string,Mapping>):string;
export function validateAtomComposition(source:unknown):unknown;
