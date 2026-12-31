import {PRODUCT_IDS,validateUiProducts,validateUiSnapshot,type UiProducts,type UiSnapshot,type UiProductId} from './ui-contract/ui-consumer.mjs';
export const UI_ELEMENT_OVERRIDES_READY=process.env.NEXT_PUBLIC_ANITHIX_UI_ELEMENT_OVERRIDES_ENABLED==='1';
export const UI_EXTENDED_POSITIONS_READY=process.env.NEXT_PUBLIC_ANITHIX_UI_EXTENDED_POSITIONS_ENABLED==='1';
export const UI_ARRANGE_READY=process.env.NEXT_PUBLIC_ANITHIX_UI_ARRANGE_READY==='1';
export const UI_POSITION_READY=process.env.NEXT_PUBLIC_ANITHIX_UI_POSITION_READY==='1';
export const UI_CLOUD_ENABLED=process.env.NEXT_PUBLIC_ANITHIX_UI_CLOUD==='1';
export const ORBIS_READY=process.env.NEXT_PUBLIC_ANITHIX_UI_ORBIS_READY==='1';
export const NEXT_UI_READY=process.env.NEXT_PUBLIC_ANITHIX_UI_NEXT_READY==='1';
export const EXPANDED_UI_READY=process.env.NEXT_PUBLIC_ANITHIX_UI_EXPANDED_READY==='1';
export type CompleteUiProducts=Required<UiProducts>;
export function emptyUiProducts():CompleteUiProducts{return Object.fromEntries(PRODUCT_IDS.map(id=>[id,{}])) as CompleteUiProducts}
export function validateCompleteUiProducts(value:unknown):CompleteUiProducts {
 const checked=validateUiProducts(value);
 if(Object.keys(checked).length!==PRODUCT_IDS.length) throw Error('A complete UI catalog is required.');
 if(PRODUCT_IDS.some(id=>id!=='orbis'&&Object.keys(checked[id]!).length!==0))throw Error('This product does not have a verified UI adapter.');
 return checked as CompleteUiProducts;
}
export function sdkUiSnapshot(data:Record<string,unknown>):UiSnapshot {const ts=data.publishedAt as {toDate?:()=>Date};if(!ts||typeof ts.toDate!=='function')throw Error('Invalid timestamp');return validateUiSnapshot({schemaVersion:data.schemaVersion,revision:data.revision,publishedAt:ts.toDate().toISOString(),products:validateCompleteUiProducts(data.products)});}
type Value={integerValue?:string;stringValue?:string;timestampValue?:string;mapValue?:{fields?:Record<string,Value>}};
function decode(v:Value):unknown{if(!v||Object.keys(v).length!==1)throw Error('Invalid Firestore field');if(v.stringValue!==undefined)return v.stringValue;if(v.timestampValue!==undefined)return v.timestampValue;if(v.integerValue!==undefined){const n=Number(v.integerValue);if(!Number.isSafeInteger(n))throw Error('Invalid integer');return n}if(v.mapValue)return Object.fromEntries(Object.entries(v.mapValue.fields||{}).map(([k,x])=>[k,decode(x)]));throw Error('Unsupported Firestore field')}
export function restUiSnapshot(fields:Record<string,Value>):UiSnapshot{
 if(!fields||Object.keys(fields).length!==5||!['schemaVersion','revision','publishedAt','products','versionId'].every(k=>Object.hasOwn(fields,k)))throw Error('Invalid stored snapshot');const ts=decode(fields.publishedAt);if(typeof ts!=='string')throw Error('Invalid timestamp');return validateUiSnapshot({schemaVersion:decode(fields.schemaVersion),revision:decode(fields.revision),publishedAt:new Date(ts).toISOString(),products:validateCompleteUiProducts(decode(fields.products))});
}
export const UI_CAPABILITIES:Record<UiProductId,{status:'ready'|'preview';label:string}>=Object.fromEntries(PRODUCT_IDS.map(id=>[id,id==='orbis'&&ORBIS_READY?{status:'ready',label:'Adapter enabled'}:{status:'preview',label:id==='orbis'?'Adapter pending verification':'Preview only'}])) as Record<UiProductId,{status:'ready'|'preview';label:string}>;
