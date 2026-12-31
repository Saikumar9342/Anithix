import type {UiProductId} from '../ui-contract/ui-consumer.mjs';
import type {DesignProduct,DesignProducts} from './design-consumer.mjs';
export type DesignProductId=UiProductId|'anithix';
export const WEBSITE_DESIGN_ID:'anithix';
export const DESIGN_PRODUCT_IDS:readonly DesignProductId[];
export const WEBSITE_DESIGN_DEFAULT:DesignProduct; export const ATOM_DESIGN_DEFAULT:DesignProduct;
export function catalogDesignProducts(value:unknown,options?:{legacy?:boolean}):DesignProducts;
