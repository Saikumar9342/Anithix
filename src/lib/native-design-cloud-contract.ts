import {validateNativeSnapshot,validateNativeProducts,type NativeDesignProducts} from './design-contract/native-consumer.mjs';
/** Independent activation switch; existing v1 consumers are never changed. */
export const NATIVE_DESIGN_CLOUD_ENABLED=process.env.NEXT_PUBLIC_ANITHIX_NATIVE_DESIGN_CLOUD==='1';
export function nativeSdkSnapshot(data:Record<string,unknown>){
 const t=data.publishedAt as {toDate?:()=>Date};
 if(!t||typeof t.toDate!=='function'||typeof data.versionId!=='string'||!/^[A-Za-z0-9_-]{1,64}$/.test(data.versionId)||Object.keys(data).length!==5)throw Error('Invalid stored native snapshot');
 return validateNativeSnapshot({schemaVersion:data.schemaVersion,revision:data.revision,publishedAt:t.toDate().toISOString(),products:data.products});
}
type Value={integerValue?:string;stringValue?:string;timestampValue?:string;booleanValue?:boolean;arrayValue?:{values?:Value[]};mapValue?:{fields?:Record<string,Value>}};
function decode(v:Value):unknown{
 if(!v||Object.keys(v).length!==1)throw Error('Invalid native field');
 if(typeof v.integerValue==='string'&&/^-?\d+$/.test(v.integerValue)){const n=Number(v.integerValue);if(Number.isSafeInteger(n))return n}
 if(typeof v.stringValue==='string')return v.stringValue;
 if(typeof v.timestampValue==='string')return v.timestampValue;
 if(typeof v.booleanValue==='boolean')return v.booleanValue;
 if(v.arrayValue&&Object.keys(v.arrayValue).length===1&&Array.isArray(v.arrayValue.values)&&v.arrayValue.values.length>=1&&v.arrayValue.values.length<=32&&v.arrayValue.values.every(x=>x&&Object.keys(x).length===1&&(typeof x.stringValue==='string'||typeof x.integerValue==='string')))return v.arrayValue.values.map(decode);
 if(v.mapValue&&v.mapValue.fields)return Object.fromEntries(Object.entries(v.mapValue.fields).map(([k,x])=>[k,decode(x)]));
 throw Error('Unsupported native field');
}
export function nativeRestSnapshot(fields:Record<string,Value>){
 if(!fields||Object.keys(fields).length!==5||!['schemaVersion','revision','publishedAt','products','versionId'].every(k=>Object.hasOwn(fields,k)))throw Error('Invalid stored fields');
 const version=decode(fields.versionId),stamp=decode(fields.publishedAt);if(typeof version!=='string'||!/^[A-Za-z0-9_-]{1,64}$/.test(version)||typeof stamp!=='string')throw Error('Invalid version metadata');
  if(!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,9})?Z$/.test(stamp))throw Error('Invalid stored timestamp');
 const normalized=new Date(stamp).toISOString();if(normalized.slice(0,19)!==stamp.slice(0,19))throw Error('Invalid stored timestamp');
 return validateNativeSnapshot({schemaVersion:decode(fields.schemaVersion),revision:decode(fields.revision),publishedAt:normalized,products:decode(fields.products)});
}
export const sameNativeProducts=(a:NativeDesignProducts,b:NativeDesignProducts)=>JSON.stringify(validateNativeProducts(a))===JSON.stringify(validateNativeProducts(b));

// Firestore's typed REST wrapper is larger than the normalized native profile.
// Keep transport independently byte-bounded, including chunked responses.
export const MAX_NATIVE_REST_BYTES=65536;
export async function readNativeRestText(response:Response){
 const declared=response.headers.get('content-length');
 if(declared!==null&&(!/^\d+$/.test(declared)||Number(declared)>MAX_NATIVE_REST_BYTES))throw Error('Invalid native response length');
 const reader=response.body?.getReader();if(!reader)throw Error('Missing native body');
 const decoder=new TextDecoder('utf-8',{fatal:true});let output='',bytes=0;
 try{for(;;){const {done,value}=await reader.read();if(done)return output+decoder.decode();bytes+=value.byteLength;if(bytes>MAX_NATIVE_REST_BYTES)throw Error('Native response exceeds limit');output+=decoder.decode(value,{stream:true})}}
 catch(error){try{await reader.cancel()}catch{}throw error}
 finally{reader.releaseLock()}
}