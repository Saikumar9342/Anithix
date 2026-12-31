import {SECTION_ORDERS,ACTIVITY_ORDERS} from "../preview-contract/real-layout.mjs";
import {validateElementOverrides,MAX_ELEMENT_OVERRIDE_CHARS} from './element-overrides.mjs';
export {ELEMENT_OVERRIDE_REGISTRY_VERSION,ELEMENT_OVERRIDE_PROPERTIES,ELEMENT_OVERRIDE_ENUMS,ELEMENT_OVERRIDE_LAYER_KEYS,MAX_ELEMENT_OVERRIDE_ENTRIES,MAX_ELEMENT_OVERRIDE_CHARS,isElementLayerKey,validateElementOverrides} from './element-overrides.mjs';
export const PRODUCT_IDS = Object.freeze(['atom','orbis','graviton','lumen','forge','univault','pulse']);
const enums = {
  navigation:['sidebar','top','main','mega'],density:['compact','comfortable','spacious'],
  radius:['square','soft','rounded'],layout:['balanced','media-first','list-first'],motion:['standard','reduced'],
  cardStyle:['outlined','filled','elevated'],buttonStyle:['solid','outline'],inputStyle:['outlined','filled'],
  tabStyle:['underline','pill','segmented'],chipStyle:['solid','outline'],modalStyle:['dialog','sheet'],
  tableStyle:['plain','striped'],loadingStyle:['skeleton','spinner']
};
export const UI_BASE_ENUMS=Object.freeze(Object.fromEntries(Object.entries(enums).map(([k,v])=>[k,Object.freeze(v)])));
const extra={navigation:['rail','dock','split','compact'],cardStyle:['flat','accent','inset','glass','framed'],buttonStyle:['soft','ghost','tonal','pill','raised','split-border'],tabStyle:['bordered','solid','line-top','vertical','raised'],inputStyle:['underline','soft','inset','strong','pill','minimal'],chipStyle:['soft','dot','mono','pill','square','strong']};
export const UI_EXTRA_ENUMS=Object.freeze(Object.fromEntries(Object.entries(extra).map(([k,v])=>[k,Object.freeze(v)])));
const next={'radius': ['sharp', 'subtle', 'medium', 'large', 'pill'], 'density': ['tight', 'cozy', 'relaxed', 'airy', 'roomy'], 'layout': ['wide-gallery', 'focus', 'two-column', 'split', 'stacked', 'editorial-desk'], 'modalStyle': ['wide', 'fullscreen', 'bottom-sheet', 'left-sheet', 'compact', 'tall'], 'tableStyle': ['bordered', 'compact', 'cards', 'grid', 'highlight', 'minimal'], 'loadingStyle': ['pulse', 'shimmer', 'dots', 'bar', 'ring', 'static']};
export const UI_NEXT_ENUMS=Object.freeze(Object.fromEntries(Object.entries(next).map(([k,v])=>[k,Object.freeze(v)])));
export const UI_POSITION_ENUMS=Object.freeze({sidebarToggleOffset:Object.freeze(['0','2','4','6','8','10','12','14','16','18','20','22','24','26','28','30','32','34','36','38','40','42','44','46','48'])});
export const EXTENDED_POSITION_FIELDS=Object.freeze(['quickFindOffset','newDraftOffset','deskActionsOffset','postsActionsOffset','calendarToolbarOffset']);
const inlineOffsets=Object.freeze(['0','2','4','6','8','10','12','14','16']);
const blockOffsets=Object.freeze(['0','2','4','6','8','10','12','14','16','18','20','22','24']);
export const UI_EXTENDED_POSITION_ENUMS=Object.freeze({quickFindOffset:inlineOffsets,newDraftOffset:inlineOffsets,deskActionsOffset:blockOffsets,postsActionsOffset:blockOffsets,calendarToolbarOffset:blockOffsets});
export const UI_ENUMS=Object.freeze({...Object.fromEntries(Object.entries(UI_BASE_ENUMS).map(([k,v])=>[k,Object.freeze([...v,...(UI_EXTRA_ENUMS[k]||[]),...(UI_NEXT_ENUMS[k]||[])])])),...UI_POSITION_ENUMS,...UI_EXTENDED_POSITION_ENUMS,dashboardSectionOrder:SECTION_ORDERS,dashboardActivityOrder:ACTIVITY_ORDERS});
export function assertArrangementUiAllowed(product,enabled){const p=validateUiProduct(product);if((Object.hasOwn(p,"dashboardSectionOrder")||Object.hasOwn(p,"dashboardActivityOrder"))&&enabled!==true)throw Error("Arrangement controls are not yet activated for publication.");return true}
export function assertPositionUiAllowed(product,enabled){const p=validateUiProduct(product);if(Object.hasOwn(p,'sidebarToggleOffset')&&enabled!==true)throw Error('Position controls are not yet activated for publication.');return true}
export function hasExtendedPositionUiOptions(product){const p=validateUiProduct(product);return EXTENDED_POSITION_FIELDS.some(field=>Object.hasOwn(p,field));}
export function assertExtendedPositionUiAllowed(product,enabled){if(hasExtendedPositionUiOptions(product)&&enabled!==true)throw Error('Extended position controls are not yet activated for publication.');return true;}
export function withoutExtendedPositionUiOptions(product){const p=validateUiProduct(product);for(const field of EXTENDED_POSITION_FIELDS)delete p[field];return p;}
export const isNextUiOption=(key,value)=>Object.hasOwn(UI_NEXT_ENUMS,key)&&UI_NEXT_ENUMS[key].includes(value);
export const hasNextUiOptions=(product)=>Object.entries(validateUiProduct(product)).some(([key,value])=>isNextUiOption(key,value));
export function assertNextUiAllowed(product,enabled){if(hasNextUiOptions(product)&&enabled!==true)throw Error('New UI variants are not yet activated.');return true;}
export const isExpandedUiOption=(key,value)=>Object.hasOwn(UI_EXTRA_ENUMS,key)&&UI_EXTRA_ENUMS[key].includes(value);
export const hasExpandedUiOptions=(product)=>Object.entries(validateUiProduct(product)).some(([key,value])=>isExpandedUiOption(key,value));
export function assertExpandedUiAllowed(product,enabled){const expanded=hasExpandedUiOptions(product);if(expanded&&enabled!==true)throw Error('Expanded UI variants are not enabled for publication.');return true;}
export const MAX_UI_CHARS=MAX_ELEMENT_OVERRIDE_CHARS;
export function hasElementOverrides(product){return Object.hasOwn(validateUiProduct(product),'elementOverrides');}
export function assertElementOverridesAllowed(product,enabled){if(hasElementOverrides(product)&&enabled!==true)throw Error('Element override controls are not yet activated for publication.');return true;}
export function withoutElementOverrides(product){const p=validateUiProduct(product);delete p.elementOverrides;return p;}
const map=(v)=>v!==null&&typeof v==='object'&&!Array.isArray(v)&&(Object.getPrototypeOf(v)===Object.prototype||Object.getPrototypeOf(v)===null);
export function validateUiProduct(v){
  if(!map(v))throw Error('Invalid UI product');
  const result={};
  for(const key of Object.keys(v)){if(key!=='elementOverrides'&&(!Object.hasOwn(UI_ENUMS,key)||typeof v[key]!=='string'||!UI_ENUMS[key].includes(v[key])))throw Error('Unknown UI field or option');}
  for(const key of Object.keys(UI_ENUMS))if(Object.hasOwn(v,key))result[key]=v[key];
  if(Object.hasOwn(v,'elementOverrides')){const overrides=validateElementOverrides(v.elementOverrides);if(Object.keys(overrides).length)result.elementOverrides=overrides;}
  if(JSON.stringify(result).length>MAX_UI_CHARS)throw Error('UI product exceeds limit');
  return result;
}
export function validateUiProducts(v){
  if(!map(v)||Object.keys(v).some(k=>!PRODUCT_IDS.includes(k)))throw Error('Unknown UI product');
  return Object.fromEntries(PRODUCT_IDS.filter(k=>Object.hasOwn(v,k)).map(id=>{const product=validateUiProduct(v[id]);if(id!=='orbis'&&(hasExtendedPositionUiOptions(product)||Object.hasOwn(v[id],'elementOverrides')))throw Error('Element and extended position controls require the Orbis adapter');return [id,product];}));
}
export function validateUiSnapshot(v){
  if(!map(v)||Object.keys(v).length!==4||!['schemaVersion','revision','publishedAt','products'].every(k=>Object.hasOwn(v,k))||v.schemaVersion!==1||!Number.isSafeInteger(v.revision)||v.revision<=0||typeof v.publishedAt!=='string'||!/^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}\.[0-9]{3}Z$/.test(v.publishedAt)||new Date(v.publishedAt).toISOString()!==v.publishedAt)throw Error('Invalid UI snapshot');
  const result={schemaVersion:1,revision:v.revision,publishedAt:v.publishedAt,products:validateUiProducts(v.products)};
  if(JSON.stringify(result).length>MAX_UI_CHARS)throw Error('UI snapshot exceeds limit');
  return result;
}
