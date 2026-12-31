import {EXTENDED_POSITION_FIELDS,ELEMENT_OVERRIDE_REGISTRY_VERSION,ELEMENT_OVERRIDE_PROPERTIES,validateUiProduct} from '../ui-contract/ui-consumer.mjs';
export const ORBIS_ORIGIN='https://orbis.anithix.com';
export const STUDIO_ORIGIN='https://studio.anithix.com';
export const BRIDGE_VERSION=1;
const PRODUCT='orbis';
const nonceOk=n=>typeof n==='string'&&/^[a-f0-9]{32}$/.test(n);
const requestOk=n=>Number.isSafeInteger(n)&&n>0;
const exact=(v,keys)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
const base=['type','schemaVersion','nonce','productId'];
export function previewUrl(nonce){if(!nonceOk(nonce))throw Error('Invalid preview nonce');const url=new URL('/studio-preview',ORBIS_ORIGIN);url.searchParams.set('nonce',nonce);return url.href}
export function buildPreviewConfig(nonce,requestId,mode,settings){
 if(!nonceOk(nonce)||!requestOk(requestId)||!['draft','published'].includes(mode))throw Error('Invalid preview message');
 const config=mode==='draft'?validateUiProduct(settings):null;
 return {type:'ANITHIX_UI_PREVIEW_CONFIG',schemaVersion:BRIDGE_VERSION,nonce,productId:PRODUCT,requestId,mode,config};
}
export function readPreviewEvent(event,frameWindow,nonce,pendingRequest){
 if(!frameWindow||!nonceOk(nonce)||event?.origin!==ORBIS_ORIGIN||event.source!==frameWindow)return null;
 const d=event.data;
 if(!d||d.schemaVersion!==BRIDGE_VERSION||d.nonce!==nonce||d.productId!==PRODUCT)return null;
 if(d.type==='ANITHIX_UI_PREVIEW_READY'&&exact(d,base))return 'ready';
 if(d.type==='ANITHIX_UI_PREVIEW_DISCONNECTED'&&exact(d,base))return 'disconnected';
 if(d.type==='ANITHIX_UI_PREVIEW_APPLIED'&&exact(d,[...base,'requestId'])&&requestOk(d.requestId)&&d.requestId===pendingRequest)return 'applied';
 return null;
}

/** Exact optional capability advertisement; caller must require an acknowledged, active session. */
export const EXTENDED_POSITIONS_CAPABILITY='ANITHIX_UI_PREVIEW_EXTENDED_POSITIONS';
export function readExtendedPositionsCapability(event,frameWindow,nonce){
 if(!frameWindow||!nonceOk(nonce)||event?.origin!==ORBIS_ORIGIN||event.source!==frameWindow)return false;
 const d=event.data;
 if(!exact(d,[...base,'fields'])||d.type!==EXTENDED_POSITIONS_CAPABILITY||d.schemaVersion!==BRIDGE_VERSION||d.nonce!==nonce||d.productId!==PRODUCT)return false;
 return Array.isArray(d.fields)&&d.fields.length===EXTENDED_POSITION_FIELDS.length&&Object.keys(d.fields).length===EXTENDED_POSITION_FIELDS.length&&EXTENDED_POSITION_FIELDS.every((field,i)=>Object.hasOwn(d.fields,i)&&d.fields[i]===field);
}

/** Separate exact capability envelope; require a genuine APPLIED in the active session before accepting it. */
export const ELEMENT_OVERRIDES_CAPABILITY='ANITHIX_UI_PREVIEW_ELEMENT_OVERRIDES';
export function readElementOverridesCapability(event,frameWindow,nonce){
 if(!frameWindow||!nonceOk(nonce)||event?.origin!==ORBIS_ORIGIN||event.source!==frameWindow)return false;
 const d=event.data;
 if(!exact(d,[...base,'registryVersion','properties'])||d.type!==ELEMENT_OVERRIDES_CAPABILITY||d.schemaVersion!==BRIDGE_VERSION||d.nonce!==nonce||d.productId!==PRODUCT||d.registryVersion!==ELEMENT_OVERRIDE_REGISTRY_VERSION)return false;
 return Array.isArray(d.properties)&&d.properties.length===ELEMENT_OVERRIDE_PROPERTIES.length&&Object.keys(d.properties).length===ELEMENT_OVERRIDE_PROPERTIES.length&&ELEMENT_OVERRIDE_PROPERTIES.every((property,i)=>Object.hasOwn(d.properties,i)&&d.properties[i]===property);
}
