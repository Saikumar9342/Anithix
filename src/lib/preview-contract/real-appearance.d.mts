import type {UiProduct,UiField} from '../ui-contract/ui-consumer.mjs';
import type {DashboardLayout} from './real-layout.mjs';
export const REFINED_ORBIS_STYLE:Readonly<UiProduct>;
export const EDITORIAL_ORBIS_STYLE:Readonly<UiProduct>;
export const EDITORIAL_SCREENING_STYLE:Readonly<UiProduct>;
export function editorialStyle(base:unknown):UiProduct;
export function refinedStyle(base:unknown):UiProduct;
export function editStyle(base:unknown,field:UiField,value:string):UiProduct;
export function parseRealLayoutFile(v:unknown):{layout:DashboardLayout;styles:UiProduct|null;collapseOffset?:number};
export function realLayoutFile(layout:DashboardLayout,styles:UiProduct|null,collapseOffset?:number):{schemaVersion:2|3;kind:'anithix-real-layout';product:'orbis';layout:DashboardLayout;styles:UiProduct|null;collapseOffset?:number};
export function publishedOrbisStyles(v:unknown):UiProduct;

export function mergeImportedAppearance(base:unknown,incoming:unknown,capabilities:Partial<Record<UiField,readonly string[]>>|undefined):UiProduct;
