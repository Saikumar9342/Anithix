import type { Product } from './brand-manifest';
// Private preview products remain local; never include them in the released source.
export const PREVIEW_CATALOG: readonly Product[] = [];
