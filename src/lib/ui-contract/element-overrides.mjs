import {ELEMENT_OVERRIDE_LAYER_KEYS,isElementLayerKey} from './element-layer-ids.mjs';
export {ELEMENT_OVERRIDE_LAYER_KEYS,isElementLayerKey};
export const ELEMENT_OVERRIDE_REGISTRY_VERSION='orbis-elements-v1';
export const ELEMENT_OVERRIDE_PROPERTIES=Object.freeze(['offsetX','offsetY','paddingX','paddingY','gap','radius','fontSize','fontWeight','minHeight','maxWidth','iconSize','borderWidth','surface']);
const even=(min,max)=>Object.freeze(Array.from({length:(max-min)/2+1},(_,i)=>String(min+2*i)));
const shared=even(0,24);
export const ELEMENT_OVERRIDE_ENUMS=Object.freeze({
 offsetX:shared,offsetY:shared,paddingX:shared,paddingY:shared,gap:shared,radius:shared,
 fontSize:even(12,64),fontWeight:Object.freeze(['400','500','600','700']),
 minHeight:Object.freeze(['44','48','52','56','60','64']),
 maxWidth:Object.freeze(['160','240','320','480','640','960']),
 iconSize:even(14,32),borderWidth:Object.freeze(['0','1','2','3']),
 surface:Object.freeze(['surface','muted','primary','accent'])
});
export const MAX_ELEMENT_OVERRIDE_ENTRIES=4000;
export const MAX_ELEMENT_OVERRIDE_CHARS=262144;
const plainMap=v=>v!==null&&typeof v==='object'&&!Array.isArray(v)&&[Object.prototype,null].includes(Object.getPrototypeOf(v));
/** Only sparse approved property/layer pairs. Canonical order is independent of edit order. */
export function validateElementOverrides(input){
 if(!plainMap(input)||Object.keys(input).some(p=>!Object.hasOwn(ELEMENT_OVERRIDE_ENUMS,p)))throw Error('Unknown element override property');
 const result={};let count=0;
 for(const property of ELEMENT_OVERRIDE_PROPERTIES){
  if(!Object.hasOwn(input,property))continue;
  const field=input[property];
  if(!plainMap(field))throw Error('Invalid element override map');
  const keys=Object.keys(field);
  count+=keys.length;
  if(keys.length>ELEMENT_OVERRIDE_LAYER_KEYS.length||count>MAX_ELEMENT_OVERRIDE_ENTRIES)throw Error('Element override entry limit exceeded');
  if(!keys.length)continue;
  const values=ELEMENT_OVERRIDE_ENUMS[property];
  const entries=keys.sort().map(key=>{
   const value=field[key];
   if(!isElementLayerKey(key)||typeof value!=='string'||!values.includes(value))throw Error('Invalid element override layer or option');
   return [key,value];
  });
  result[property]=Object.fromEntries(entries);
 }
 if(JSON.stringify(result).length>MAX_ELEMENT_OVERRIDE_CHARS)throw Error('Element overrides exceed limit');
 return result;
}