import type {UiProduct,UiField} from '../ui-contract/ui-consumer.mjs';
import type {DashboardLayout} from './real-layout.mjs';
export const REFINED_ORBIS_STYLE:Readonly<UiProduct>;
export function refinedStyle(base:unknown):UiProduct;
export function editStyle(base:unknown,field:UiField,value:string):UiProduct;
export function parseRealLayoutFile(v:unknown):{layout:DashboardLayout;styles:UiProduct|null};
export function realLayoutFile(layout:DashboardLayout,styles:UiProduct|null):{schemaVersion:2;kind:'anithix-real-layout';product:'orbis';layout:DashboardLayout;styles:UiProduct|null};
export function publishedOrbisStyles(v:unknown):UiProduct;
