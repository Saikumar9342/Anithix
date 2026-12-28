export type HeadingFont = 'jersey-15' | 'system';
export type IconKey = 'atom'|'orbit'|'gravity'|'layers'|'vault'|'gamepad'|'book'|'file'|'spark'|'glance';
export type Motion = 'standard'|'reduced';
export interface BrandProduct {
  readonly displayName: string;
  readonly description: string;
  readonly iconKey: IconKey;
  readonly iconPng?: string;
  readonly primaryColor: string;
  readonly accentColor: string;
  readonly headingFont: HeadingFont;
  readonly motion: Motion;
}
export interface BrandSnapshot {
  readonly schemaVersion: 1;
  readonly revision: number;
  readonly publishedAt: string;
  readonly products: Readonly<Record<string,BrandProduct>>;
}
export interface BrandResult {
  product: BrandProduct;
  revision: number;
  source: 'cache'|'network'|'fallback';
  stale: boolean;
}
export const MAX_SNAPSHOT_CHARS: number;
export const MAX_ICON_CHARS: number;
export function validateIconPng(value:unknown):string;
export const SCHEMA_VERSION: 1;
export const HEADING_FONTS: readonly HeadingFont[];
export const ICON_KEYS: readonly IconKey[];
export const MOTION_VALUES: readonly Motion[];
export const REFRESH_MS: number;
export const MAX_CACHE_AGE_MS: number;
export function validateProduct(value: unknown): BrandProduct;
export function validateSnapshot(value:unknown,options?:{now?:number}):BrandSnapshot;
export function luminance(hex:string):number;
export function contrastRatio(a:string,b:string):number;
export function accessibleOnColor(colorHex:string): '#000000'|'#FFFFFF';
export function brandTokens(product:BrandProduct):Readonly<Record<string,string>>;
export function applyBrand(root:HTMLElement, product:BrandProduct, options?:{reducedMotion?:boolean}):BrandProduct;
export function createBrandConsumer(options:{
 productId:string; fallback:BrandProduct; storage?:Pick<Storage,'getItem'|'setItem'>;
 fetcher?:typeof fetch; now?:()=>number; endpoint?:string;
}):{initial():BrandResult; refresh(options?:{force?:boolean}):Promise<BrandResult>};
