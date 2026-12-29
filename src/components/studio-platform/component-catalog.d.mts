export type LabCategory='Navigation'|'Layout'|'Forms'|'Selection'|'Data display'|'Feedback'|'Visuals'|'Foundations';
export type LabId='navigation'|'layout'|'card'|'button'|'input'|'selection'|'tabs'|'data'|'feedback'|'overlay'|'chart'|'motion'|'typography'|'spacing'|'icons';
export type LabVariant={readonly id:string;readonly label:string;readonly description:string};
export type LabEntry={readonly id:LabId;readonly category:LabCategory;readonly label:string;readonly description:string;readonly variants:readonly LabVariant[]};
export const CATEGORIES:readonly LabCategory[];
export const CATALOG:readonly LabEntry[];
export const TOTAL_VARIANTS:number;
export function defaultRecipes():Record<LabId,string>;
export function filterCatalog(query?:string,category?:LabCategory|'All'):readonly LabEntry[];
export function createRecipe(id:LabId,variant:string):Readonly<{schemaVersion:1;kind:'anithix-component-recipe';component:LabId;variant:string}>;

export const BUNDLES:readonly {readonly id:string;readonly label:string;readonly description:string;readonly recipes:Readonly<Record<LabId,string>>}[];
export function createBundleRecipe(values:Record<LabId,string>):Readonly<{schemaVersion:1;kind:'anithix-component-bundle';recipes:Readonly<Record<LabId,string>>}>;
