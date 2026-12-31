import {validateUiProduct,validateUiSnapshot,hasElementOverrides,withoutElementOverrides} from '../ui-contract/ui-consumer.mjs';
import {validateDashboardLayout} from './real-layout.mjs';
/** A draft preset selects existing, real Orbis UI adapter values, not custom CSS or data. */
export const REFINED_ORBIS_STYLE=Object.freeze(validateUiProduct({navigation:'compact',density:'spacious',radius:'medium',layout:'balanced',motion:'standard',cardStyle:'outlined',buttonStyle:'solid',inputStyle:'soft',tabStyle:'segmented',chipStyle:'soft',modalStyle:'sheet',tableStyle:'plain',loadingStyle:'skeleton'}));
// Editorial preset: all values are existing accepted runtime capabilities.
export const EDITORIAL_ORBIS_STYLE=Object.freeze(validateUiProduct({navigation:'sidebar',density:'spacious',radius:'soft',layout:'media-first',motion:'standard',cardStyle:'flat',buttonStyle:'solid',inputStyle:'soft',tabStyle:'underline',chipStyle:'dot',modalStyle:'sheet',tableStyle:'plain',loadingStyle:'skeleton'}));
export const EDITORIAL_SCREENING_STYLE=Object.freeze(validateUiProduct({navigation:'top',density:'comfortable',radius:'square',layout:'editorial-desk',motion:'standard',cardStyle:'flat',buttonStyle:'solid',inputStyle:'outlined',tabStyle:'underline',chipStyle:'dot',modalStyle:'wide',tableStyle:'plain',loadingStyle:'skeleton'}));
export function editorialStyle(base){return validateUiProduct({...validateUiProduct(base??{}),...EDITORIAL_ORBIS_STYLE})}
export function refinedStyle(base){return validateUiProduct({...validateUiProduct(base??{}),...REFINED_ORBIS_STYLE})}
export function editStyle(base,field,value){const v={...validateUiProduct(base??{})};if(value==='')delete v[field];else v[field]=value;return validateUiProduct(v)}
const exact=(v,names)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===names.length&&names.every(k=>Object.hasOwn(v,k));
export function parseRealLayoutFile(v){
 if(!v||v.kind!=='anithix-real-layout'||v.product!=='orbis')throw Error('Choose an Orbis layout JSON file.');
 if(v.schemaVersion===1&&exact(v,['schemaVersion','kind','product','layout']))return {layout:validateDashboardLayout(v.layout),styles:null};
 if(v.schemaVersion===2&&exact(v,['schemaVersion','kind','product','layout','styles']))return {layout:validateDashboardLayout(v.layout),styles:v.styles===null?null:validateUiProduct(v.styles)};
 if(v.schemaVersion===3&&exact(v,['schemaVersion','kind','product','layout','styles','collapseOffset'])&&Number.isInteger(v.collapseOffset)&&v.collapseOffset%2===0&&v.collapseOffset>=0&&v.collapseOffset<=48)return {layout:validateDashboardLayout(v.layout),styles:v.styles===null?null:validateUiProduct(v.styles),collapseOffset:v.collapseOffset};
 throw Error('Invalid layout file.');
}
export function realLayoutFile(layout,styles,collapseOffset){const base={schemaVersion:2,kind:'anithix-real-layout',product:'orbis',layout:validateDashboardLayout(layout),styles:styles===null?null:validateUiProduct(styles)};if(collapseOffset===undefined)return base;if(!Number.isInteger(collapseOffset)||collapseOffset%2!==0||collapseOffset<0||collapseOffset>48)throw Error('Invalid collapse button offset');return {...base,schemaVersion:3,collapseOffset}}
export function publishedOrbisStyles(v){return validateUiSnapshot(v).products.orbis??{}}

/** Import only allowlisted runtime fields. Omitted fields keep their current draft values. */
export function mergeImportedAppearance(base,incoming,capabilities){
 const patch=validateUiProduct(incoming);if(hasElementOverrides(patch))throw Error('Imported layer overrides require explicit editing of mounted controls');const next=validateUiProduct({...validateUiProduct(base),...patch});
 if(!capabilities||Object.entries(withoutElementOverrides(next)).some(([field,value])=>!Array.isArray(capabilities[field])||!capabilities[field].includes(value)))throw Error('The actual product does not support these settings');
 return next;
}
