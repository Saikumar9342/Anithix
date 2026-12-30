import {PRODUCT_IDS,type UiProductId} from './ui-contract/ui-consumer.mjs';
import {validateDesignProducts,validateDesignSnapshot, type DesignSnapshot,type DesignProduct,type DesignProducts} from './design-contract/design-consumer.mjs';
/** Separate opt-in. Do not activate until actual product consumers and rules have been verified. */
export const DESIGN_CLOUD_ENABLED=process.env.NEXT_PUBLIC_ANITHIX_DESIGN_CLOUD==='1';
export type CompleteDesignProducts=Readonly<Record<UiProductId,DesignProduct>>;
export function completeDesignProducts(value:unknown):CompleteDesignProducts {
 const p=validateDesignProducts(value);if(Object.keys(p).length!==PRODUCT_IDS.length||PRODUCT_IDS.some(id=>!Object.hasOwn(p,id)))throw Error('Only the complete public product catalog can be published');
 return Object.freeze(Object.fromEntries(PRODUCT_IDS.map(id=>[id,p[id]]))) as CompleteDesignProducts;
}
export function designSdkSnapshot(data:Record<string,unknown>):DesignSnapshot {
 const t=data.publishedAt as {toDate?:()=>Date};if(!t||typeof t.toDate!=='function')throw Error('Invalid publication timestamp');
 return validateDesignSnapshot({schemaVersion:data.schemaVersion,revision:data.revision,publishedAt:t.toDate().toISOString(),products:completeDesignProducts(data.products)});
}
type Value={integerValue?:string;stringValue?:string;timestampValue?:string;mapValue?:{fields?:Record<string,Value>}};
function decode(v:Value):unknown {
 if(!v||Object.keys(v).length!==1)throw Error('Invalid field');
 if(v.stringValue!==undefined)return v.stringValue;
 if(v.timestampValue!==undefined)return v.timestampValue;
 if(v.integerValue!==undefined){const n=Number(v.integerValue);if(!Number.isSafeInteger(n))throw Error('Invalid integer');return n}
 if(v.mapValue)return Object.fromEntries(Object.entries(v.mapValue.fields||{}).map(([k,x])=>[k,decode(x)]));
 throw Error('Unsupported field');
}
export function designRestSnapshot(fields:Record<string,Value>):DesignSnapshot {
 if(!fields||Object.keys(fields).length!==5||!['schemaVersion','revision','publishedAt','products','versionId'].every(k=>Object.hasOwn(fields,k)))throw Error('Invalid stored snapshot');
 const t=decode(fields.publishedAt);if(typeof t!=='string')throw Error('Invalid publication time');
 return validateDesignSnapshot({schemaVersion:decode(fields.schemaVersion),revision:decode(fields.revision),publishedAt:new Date(t).toISOString(),products:completeDesignProducts(decode(fields.products))});
}
export const sameDesignProducts=(a:DesignProducts,b:DesignProducts)=>JSON.stringify(completeDesignProducts(a))===JSON.stringify(completeDesignProducts(b));
