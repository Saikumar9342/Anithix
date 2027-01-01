import assert from 'node:assert/strict';import {test} from 'node:test';
import {nativeRestSnapshot,nativeSdkSnapshot,sameNativeProducts,readNativeRestText,MAX_NATIVE_REST_BYTES} from './native-design-cloud-contract.ts';
import {NATIVE_DEFAULT_PRODUCTS,validateNativeProducts} from './design-contract/native-consumer.mjs';
import {NATIVE_ELEMENT_DEFAULTS} from './design-contract/native-elements.mjs';
import {NATIVE_CONTROL_DEFAULTS} from './design-contract/native-controls.mjs';
const stamp='2026-12-31T10:00:00.000Z',snapshot={schemaVersion:1,revision:1,publishedAt:stamp,products:NATIVE_DEFAULT_PRODUCTS};
const encode=v=>typeof v==='number'?{integerValue:String(v)}:typeof v==='string'?{stringValue:v}:typeof v==='boolean'?{booleanValue:v}:Array.isArray(v)?{arrayValue:{values:v.map(encode)}}:{mapValue:{fields:Object.fromEntries(Object.entries(v).map(([k,x])=>[k,encode(x)]))}};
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
test('native REST decoder accepts only canonical boolean and bounded tutorial string arrays',()=>{for(const [key,value] of [['tutorialEnabled',{stringValue:'true'}],['decorativeCardArrows',{integerValue:'1'}],['tutorialSteps',{arrayValue:{values:[{stringValue:'resume'},{stringValue:'resume'}]}}],['tutorialSteps',{arrayValue:{values:[{mapValue:{fields:{id:{stringValue:'resume'}}}}]}}],['tutorialSteps',{arrayValue:{values:[{stringValue:'https://evil.invalid'}]}}],['tutorialSteps',{arrayValue:{values:[]}}]]){const input=structuredClone(fields);input.products.mapValue.fields.atom.mapValue.fields[key]=value;assert.throws(()=>nativeRestSnapshot(input));}});

test('expanded real layout REST snapshot supports integer weights and all 42 control order groups',()=>{
 const products=validateNativeProducts({atom:{...NATIVE_DEFAULT_PRODUCTS.atom,elementLayout:NATIVE_ELEMENT_DEFAULTS,controlLayout:NATIVE_CONTROL_DEFAULTS}});
 const full={...fields,products:encode(products)};
 assert.deepEqual(nativeRestSnapshot(full).products,products);
 assert.equal(Object.keys(nativeRestSnapshot(full).products.atom.controlLayout.orders).length,42);
 for(const bad of [{arrayValue:{values:Array.from({length:33},()=>({stringValue:'home'}))}},{arrayValue:{values:[{integerValue:'2.5'}]}},{arrayValue:{values:[{arrayValue:{values:[{stringValue:'home'}]}}]}}]){
  const input=structuredClone(full); input.products.mapValue.fields.atom.mapValue.fields.controlLayout.mapValue.fields.orders.mapValue.fields.navigation=bad;assert.throws(()=>nativeRestSnapshot(input));
 }
});
test('native REST transport bounds chunked bytes and accepts pretty typed document',async()=>{
 const products=validateNativeProducts({atom:{...NATIVE_DEFAULT_PRODUCTS.atom,elementLayout:NATIVE_ELEMENT_DEFAULTS,controlLayout:NATIVE_CONTROL_DEFAULTS}});
 const body=JSON.stringify({fields:{...fields,products:encode(products)}},null,2);
 assert.equal(await readNativeRestText(new Response(body)),body);
 await assert.rejects(()=>readNativeRestText(new Response('x'.repeat(MAX_NATIVE_REST_BYTES+1))));
 await assert.rejects(()=>readNativeRestText(new Response('x',{headers:{'content-length':String(MAX_NATIVE_REST_BYTES+1)}})));
});