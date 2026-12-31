export const PRODUCT_IDS: readonly ['atom','orbis','graviton','lumen','forge','univault','pulse'];
export const UI_ENUMS: {
 readonly navigation: readonly ['sidebar','top','main','mega','rail','dock','split','compact']; readonly density: readonly ['compact','comfortable','spacious','tight','cozy','relaxed','airy','roomy'];
 readonly radius: readonly ['square','soft','rounded','sharp','subtle','medium','large','pill']; readonly layout: readonly ['balanced','media-first','list-first','wide-gallery','focus','two-column','split','stacked','editorial-desk'];
 readonly motion: readonly ['standard','reduced']; readonly cardStyle: readonly ['outlined','filled','elevated','flat','accent','inset','glass','framed'];
 readonly buttonStyle: readonly ['solid','outline','soft','ghost','tonal','pill','raised','split-border']; readonly inputStyle: readonly ['outlined','filled','underline','soft','inset','strong','pill','minimal'];
 readonly tabStyle: readonly ['underline','pill','segmented','bordered','solid','line-top','vertical','raised']; readonly chipStyle: readonly ['solid','outline','soft','dot','mono','pill','square','strong'];
 readonly modalStyle: readonly ['dialog','sheet','wide','fullscreen','bottom-sheet','left-sheet','compact','tall']; readonly tableStyle: readonly ['plain','striped','bordered','compact','cards','grid','highlight','minimal'];
 readonly loadingStyle: readonly ['skeleton','spinner','pulse','shimmer','dots','bar','ring','static'];
 readonly dashboardSectionOrder:readonly string[]; readonly dashboardActivityOrder:readonly string[];
 readonly sidebarToggleOffset: readonly ['0','2','4','6','8','10','12','14','16','18','20','22','24','26','28','30','32','34','36','38','40','42','44','46','48'];
 readonly quickFindOffset: readonly ['0','2','4','6','8','10','12','14','16'];
 readonly newDraftOffset: readonly ['0','2','4','6','8','10','12','14','16'];
 readonly deskActionsOffset: readonly ['0','2','4','6','8','10','12','14','16','18','20','22','24'];
 readonly postsActionsOffset: readonly ['0','2','4','6','8','10','12','14','16','18','20','22','24'];
 readonly calendarToolbarOffset: readonly ['0','2','4','6','8','10','12','14','16','18','20','22','24'];
};
export type UiProductId=(typeof PRODUCT_IDS)[number];
export type UiField=keyof typeof UI_ENUMS;
import type {ElementOverrides} from './element-overrides.mjs';
export type UiProduct={ [K in UiField]?: (typeof UI_ENUMS)[K][number] }&{elementOverrides?:ElementOverrides};
export {ELEMENT_OVERRIDE_REGISTRY_VERSION,ELEMENT_OVERRIDE_PROPERTIES,ELEMENT_OVERRIDE_ENUMS,ELEMENT_OVERRIDE_LAYER_KEYS,MAX_ELEMENT_OVERRIDE_ENTRIES,MAX_ELEMENT_OVERRIDE_CHARS,isElementLayerKey,validateElementOverrides} from './element-overrides.mjs';
export type {ElementOverrideProperty,ElementOverrides} from './element-overrides.mjs';
export function hasElementOverrides(product:unknown):boolean;
export function assertElementOverridesAllowed(product:unknown,enabled:boolean):true;
export function withoutElementOverrides(product:unknown):UiProduct;
export type UiProducts=Partial<Record<UiProductId,UiProduct>>;
export type UiSnapshot={schemaVersion:1;revision:number;publishedAt:string;products:UiProducts};
export const MAX_UI_CHARS:number;
export function validateUiProduct(v:unknown):UiProduct;
export function validateUiProducts(v:unknown):UiProducts;
export function validateUiSnapshot(v:unknown):UiSnapshot;

export const UI_BASE_ENUMS: Readonly<Record<Exclude<UiField,'sidebarToggleOffset'|'dashboardSectionOrder'|'dashboardActivityOrder'|ExtendedPositionField>,readonly string[]>>;
export const UI_POSITION_ENUMS:Readonly<{sidebarToggleOffset:readonly string[]}>;
export function assertPositionUiAllowed(product:unknown,enabled:boolean):true;
export const UI_EXTRA_ENUMS: Readonly<Partial<Record<UiField,readonly string[]>>>;
export function isExpandedUiOption(key:string,value:string):boolean;
export function hasExpandedUiOptions(product:unknown):boolean;

export function assertExpandedUiAllowed(product:unknown,enabled:boolean):true;

export const UI_NEXT_ENUMS: Readonly<Partial<Record<UiField,readonly string[]>>>;
export function isNextUiOption(key:string,value:string):boolean;
export function hasNextUiOptions(product:unknown):boolean;
export function assertNextUiAllowed(product:unknown,enabled:boolean):true;

export function assertArrangementUiAllowed(product:unknown,enabled:boolean):true;

export const EXTENDED_POSITION_FIELDS: readonly ['quickFindOffset','newDraftOffset','deskActionsOffset','postsActionsOffset','calendarToolbarOffset'];
export type ExtendedPositionField=(typeof EXTENDED_POSITION_FIELDS)[number];
export const UI_EXTENDED_POSITION_ENUMS:Readonly<Pick<typeof UI_ENUMS,ExtendedPositionField>>;
export function hasExtendedPositionUiOptions(product:unknown):boolean;
export function assertExtendedPositionUiAllowed(product:unknown,enabled:boolean):true;
export function withoutExtendedPositionUiOptions(product:unknown):UiProduct;
