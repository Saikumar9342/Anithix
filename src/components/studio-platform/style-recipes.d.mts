import type {DesignProduct} from '../../lib/design-contract/design-consumer.mjs';
import type {NativeDesignProduct,NativeGeometry} from '../../lib/design-contract/native-consumer.mjs';
export type WebStyleRecipe=Readonly<{id:string;label:string;description:string;colors:readonly string[];radiusPx:number;spacePx:number;fontFamily:'system'|'jersey-15';motion:'standard'|'reduced'}>;
export type NativeStyleRecipe=Readonly<{id:string;label:string;description:string;patch:Partial<NativeDesignProduct>;geometry:Partial<NativeGeometry>}>;
export const WEB_STYLE_RECIPES:readonly WebStyleRecipe[];
export const NATIVE_STYLE_RECIPES:readonly NativeStyleRecipe[];
export function applyWebStyleRecipe(product:DesignProduct,id:string):DesignProduct;
export function applyNativeStyleRecipe(product:NativeDesignProduct,id:string):NativeDesignProduct;
