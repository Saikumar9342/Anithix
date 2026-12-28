export const PRODUCT_IDS: readonly ['atom','orbis','graviton','lumen','forge','univault','pulse'];
export const UI_ENUMS: {
 readonly navigation: readonly ['sidebar','top','main','mega']; readonly density: readonly ['compact','comfortable','spacious'];
 readonly radius: readonly ['square','soft','rounded']; readonly layout: readonly ['balanced','media-first','list-first'];
 readonly motion: readonly ['standard','reduced']; readonly cardStyle: readonly ['outlined','filled','elevated'];
 readonly buttonStyle: readonly ['solid','outline']; readonly inputStyle: readonly ['outlined','filled'];
 readonly tabStyle: readonly ['underline','pill','segmented']; readonly chipStyle: readonly ['solid','outline'];
 readonly modalStyle: readonly ['dialog','sheet']; readonly tableStyle: readonly ['plain','striped'];
 readonly loadingStyle: readonly ['skeleton','spinner'];
};
export type UiProductId=(typeof PRODUCT_IDS)[number];
export type UiField=keyof typeof UI_ENUMS;
export type UiProduct={ [K in UiField]?: (typeof UI_ENUMS)[K][number] };
export type UiProducts=Partial<Record<UiProductId,UiProduct>>;
export type UiSnapshot={schemaVersion:1;revision:number;publishedAt:string;products:UiProducts};
export const MAX_UI_CHARS:number;
export function validateUiProduct(v:unknown):UiProduct;
export function validateUiProducts(v:unknown):UiProducts;
export function validateUiSnapshot(v:unknown):UiSnapshot;
