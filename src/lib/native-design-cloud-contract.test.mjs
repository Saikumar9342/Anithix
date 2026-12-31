import assert from 'node:assert/strict';import {test} from 'node:test';
import {nativeRestSnapshot,nativeSdkSnapshot,sameNativeProducts} from './native-design-cloud-contract.ts';
import {NATIVE_DEFAULT_PRODUCTS} from './design-contract/native-consumer.mjs';
const stamp='2026-12-31T10:00:00.000Z',snapshot={schemaVersion:1,revision:1,publishedAt:stamp,products:NATIVE_DEFAULT_PRODUCTS};
const encode=v=>typeof v==='number'?{integerValue:String(v)}:typeof v==='string'?{stringValue:v}:{mapValue:{fields:Object.fromEntries(Object.entries(v).map(([k,x])=>[k,encode(x)]))}};
const fields={...Object.fromEntries(Object.entries(snapshot).map(([k,v])=>[k,encode(v)])),publishedAt:{timestampValue:stamp},versionId:{stringValue:'v1'}};
test('stored SDK and REST snapshot produce only canonical public fields',()=>{
 assert.deepEqual(nativeRestSnapshot(fields),snapshot);
 assert.deepEqual(nativeSdkSnapshot({...snapshot,publishedAt:{toDate:()=>new Date(stamp)},versionId:'v1'}),snapshot);
 assert.equal(sameNativeProducts(NATIVE_DEFAULT_PRODUCTS,structuredClone(NATIVE_DEFAULT_PRODUCTS)),true);
});
test('stored native snapshot rejects extra or malformed REST and SDK fields',()=>{
 for(const input of [{...fields,extra:encode('no')},{...fields,revision:{integerValue:'1e0'}},{...fields,revision:{integerValue:'9007199254740992'}},{...fields,versionId:{stringValue:'/' }},{...fields,publishedAt:{timestampValue:'2026-02-31T10:00:00Z'}},{...fields,products:encode({...NATIVE_DEFAULT_PRODUCTS,evil:NATIVE_DEFAULT_PRODUCTS.atom})},{...fields,products:{...fields.products,stringValue:'junk'}}])assert.throws(()=>nativeRestSnapshot(input));
 assert.throws(()=>nativeSdkSnapshot({...snapshot,versionId:'v1'}));
});
