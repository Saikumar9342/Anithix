import type {UiField,UiProduct} from '../ui-contract/ui-consumer.mjs';
export type LayerStyleRecipe={readonly field:UiField;readonly label:string;readonly scope:string};
export function layerStyleRecipes(page:string,id:string):readonly LayerStyleRecipe[];
export function layerStylePatch(page:string,id:string,field:UiField,value:string,capabilities:Partial<Record<UiField,readonly string[]>>|undefined):UiProduct|null;
