/** Fixed Orbis dashboard layout contract. Contains UI slot IDs only, never app/account data. */
export const LAYOUT_CONFIG='ANITHIX_REAL_LAYOUT_CONFIG';
export const LAYOUT_APPLIED='ANITHIX_REAL_LAYOUT_APPLIED';
export const ORBIS_LAYOUT_ORIGIN='https://orbis.anithix.com';
export const STUDIO_LAYOUT_ORIGIN='https://studio.anithix.com';
export const DEFAULT_DASHBOARD_LAYOUT=Object.freeze({screen:'dashboard',order:Object.freeze(['launch','metrics','content']),sidebar:Object.freeze(['pipeline','accounts','publication','formats'])});
export const EDITORIAL_DASHBOARD_LAYOUT=Object.freeze({screen:'dashboard',order:Object.freeze(['launch','content','metrics']),sidebar:Object.freeze(['accounts','pipeline','publication','formats'])});
export function layoutForStyle(style){return style==='media-first'?EDITORIAL_DASHBOARD_LAYOUT:DEFAULT_DASHBOARD_LAYOUT;}
// Encode exact permutations of fixed, non-data slot identifiers; no arbitrary CSS or DOM selectors.
export const SECTION_ORDERS=Object.freeze(['012','021','102','120','201','210']);
export const ACTIVITY_ORDERS=Object.freeze(['0123','0132','0213','0231','0312','0321','1023','1032','1203','1230','1302','1320','2013','2031','2103','2130','2301','2310','3012','3021','3102','3120','3201','3210']);
export function layoutForConfig(config={}){
 const base=layoutForStyle(config.layout);
 const order=SECTION_ORDERS.includes(config.dashboardSectionOrder)?[...config.dashboardSectionOrder].map(i=>DEFAULT_DASHBOARD_LAYOUT.order[Number(i)]):base.order;
 const sidebar=ACTIVITY_ORDERS.includes(config.dashboardActivityOrder)?[...config.dashboardActivityOrder].map(i=>DEFAULT_DASHBOARD_LAYOUT.sidebar[Number(i)]):base.sidebar;
 return validateDashboardLayout({screen:'dashboard',order,sidebar});
}
export function layoutPatch(layout){
 const v=validateDashboardLayout(layout);
 return {dashboardSectionOrder:v.order.map(id=>DEFAULT_DASHBOARD_LAYOUT.order.indexOf(id)).join(''),dashboardActivityOrder:v.sidebar.map(id=>DEFAULT_DASHBOARD_LAYOUT.sidebar.indexOf(id)).join('')};
}
const nonceOk=n=>typeof n==='string'&&/^[0-9a-f]{32}$/.test(n);
const exact=(v,keys)=>v!==null&&typeof v==='object'&&!Array.isArray(v)&&[Object.prototype,null].includes(Object.getPrototypeOf(v))&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
const validId=n=>Number.isSafeInteger(n)&&n>0;
function permutation(v,expected){return Array.isArray(v)&&v.length===expected.length&&new Set(v).size===expected.length&&expected.every(id=>v.includes(id))}
export function validateDashboardLayout(v){
 if(!exact(v,['screen','order','sidebar'])||v.screen!=='dashboard'||!permutation(v.order,DEFAULT_DASHBOARD_LAYOUT.order)||!permutation(v.sidebar,DEFAULT_DASHBOARD_LAYOUT.sidebar))throw Error('Invalid real dashboard layout');
 return Object.freeze({screen:'dashboard',order:Object.freeze([...v.order]),sidebar:Object.freeze([...v.sidebar])});
}
const base=['type','schemaVersion','nonce','productId','requestId'];
export function layoutConfig(nonce,requestId,layout){if(!nonceOk(nonce)||!validId(requestId))throw Error('Invalid layout session');return {type:LAYOUT_CONFIG,schemaVersion:1,nonce,productId:'orbis',requestId,layout:validateDashboardLayout(layout)}}
export function readLayoutConfig(event,{parent,nonce,lastRequest=0}){
 const v=event?.data;if(!parent||event.source!==parent||event.origin!==STUDIO_LAYOUT_ORIGIN||!nonceOk(nonce)||!exact(v,[...base,'layout'])||v.type!==LAYOUT_CONFIG||v.schemaVersion!==1||v.productId!=='orbis'||v.nonce!==nonce||!validId(v.requestId)||v.requestId<=lastRequest)return null;
 try{return Object.freeze({requestId:v.requestId,layout:validateDashboardLayout(v.layout)})}catch{return null}
}
export function layoutApplied(nonce,requestId){if(!nonceOk(nonce)||!validId(requestId))throw Error('Invalid layout session');return {type:LAYOUT_APPLIED,schemaVersion:1,nonce,productId:'orbis',requestId}}
export function readLayoutApplied(event,frame,nonce,requestId){
 const v=event?.data;return Boolean(frame&&event.source===frame&&event.origin===ORBIS_LAYOUT_ORIGIN&&nonceOk(nonce)&&validId(requestId)&&exact(v,base)&&v.type===LAYOUT_APPLIED&&v.schemaVersion===1&&v.productId==='orbis'&&v.nonce===nonce&&v.requestId===requestId);
}
export function reorderLayout(layout,group,slot,before){
 const v=validateDashboardLayout(layout);if(!['order','sidebar'].includes(group)||!v[group].includes(slot)||(before!==undefined&&!v[group].includes(before)))throw Error('Invalid layout slot');if(slot===before)return v;
 const order=v[group].filter(id=>id!==slot),i=before===undefined?-1:order.indexOf(before);order.splice(i<0?order.length:i,0,slot);
 return validateDashboardLayout({...v,[group]:order});
}
