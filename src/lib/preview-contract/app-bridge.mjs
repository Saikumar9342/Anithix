import {UI_ENUMS,validateUiProduct} from '../ui-contract/ui-consumer.mjs';
import {ORBIS_ORIGIN,previewUrl as orbisUrl,buildPreviewConfig as orbisConfig,readPreviewEvent as orbisEvent} from './orbis-bridge.mjs';
export const GRAVITON_STAGING_ORIGIN='https://graviton-staging.anithix.com';
export const LUMEN_ORIGIN='https://lumen.anithix.com';
export const PULSE_ORIGIN='https://pulse.anithix.com';
const legacyDensity=Object.freeze(['compact','comfortable','spacious']),legacyRadius=Object.freeze(['square','soft','rounded']);
const simpleFields=Object.freeze({density:legacyDensity,radius:legacyRadius,motion:UI_ENUMS.motion,cardStyle:Object.freeze(['outlined','filled','elevated'])});
const lumenFields=Object.freeze({density:Object.freeze(['compact','comfortable','spacious']),radius:Object.freeze(['square','soft','rounded']),motion:UI_ENUMS.motion});
const gravitonFields=Object.freeze({density:legacyDensity,radius:legacyRadius,motion:UI_ENUMS.motion,cardStyle:UI_ENUMS.cardStyle,buttonStyle:UI_ENUMS.buttonStyle,inputStyle:UI_ENUMS.inputStyle});
export const PREVIEW_CONNECTIONS=Object.freeze({
 orbis:Object.freeze({origin:ORBIS_ORIGIN,fields:UI_ENUMS}),
 graviton:Object.freeze({origin:GRAVITON_STAGING_ORIGIN,fields:gravitonFields}),
 lumen:Object.freeze({origin:LUMEN_ORIGIN,fields:lumenFields,kind:'website',path:'/studio-preview'}),
 pulse:Object.freeze({origin:PULSE_ORIGIN,fields:simpleFields,kind:'desktop-design'})
});
const nonceOk=n=>typeof n==='string'&&/^[a-f0-9]{32}$/.test(n);
const requestOk=n=>Number.isSafeInteger(n)&&n>0;
const exact=(v,keys)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
const base=['type','schemaVersion','nonce','productId'];
export function getPreviewConnection(id){return Object.hasOwn(PREVIEW_CONNECTIONS,id)?PREVIEW_CONNECTIONS[id]:null}
export function appPreviewUrl(id,nonce){if(id==='orbis')return orbisUrl(nonce);const c=getPreviewConnection(id);if(!c||!nonceOk(nonce))throw Error('Invalid preview connection');const url=new URL(c.path||'/studio-preview',c.origin);url.searchParams.set('nonce',nonce);return url.href}
export function buildAppPreviewConfig(id,nonce,requestId,mode,settings){
 if(id==='orbis')return orbisConfig(nonce,requestId,mode,settings);
 const c=getPreviewConnection(id);
 if(!c||!nonceOk(nonce)||!requestOk(requestId)||!['draft','published'].includes(mode))throw Error('Invalid preview message');
 if(c.kind==='desktop-design'&&mode!=='draft')throw Error('Native design preview only supports temporary drafts');
 const config=mode==='draft'?validateUiProduct(settings):null;
 if(config&&(Object.hasOwn(settings,'elementOverrides')||Object.entries(config).some(([key,value])=>!Object.hasOwn(c.fields,key)||!c.fields[key].includes(value))))throw Error('Unsupported preview field or variant');
 return {type:'ANITHIX_UI_PREVIEW_CONFIG',schemaVersion:1,nonce,productId:id,requestId,mode,config};
}
export function readAppPreviewEvent(id,event,frameWindow,nonce,pendingRequest){
 if(id==='orbis')return orbisEvent(event,frameWindow,nonce,pendingRequest);
 const c=getPreviewConnection(id);if(!c||!frameWindow||!nonceOk(nonce)||event?.origin!==c.origin||event.source!==frameWindow)return null;
 const d=event.data;
 if(!d||d.schemaVersion!==1||d.nonce!==nonce||d.productId!==id)return null;
 if(c.kind==='desktop-design'){const prefix='ANITHIX_DESKTOP_DESIGN_';if(d.runtime!=='disconnected')return null;if(d.type===prefix+'READY'&&exact(d,[...base,'runtime']))return 'ready';if(d.type===prefix+'APPLIED'&&exact(d,[...base,'runtime','requestId'])&&requestOk(d.requestId)&&d.requestId===pendingRequest)return 'applied';return null}
 if(d.type==='ANITHIX_UI_PREVIEW_READY'&&exact(d,base))return 'ready';
 if(d.type==='ANITHIX_UI_PREVIEW_DISCONNECTED'&&exact(d,base))return 'disconnected';
 if(d.type==='ANITHIX_UI_PREVIEW_APPLIED'&&exact(d,[...base,'requestId'])&&requestOk(d.requestId)&&d.requestId===pendingRequest)return 'applied';
 return null;
}
