
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {NATIVE_DEFAULT_PRODUCTS,validateNativeProducts} from '@/lib/design-contract/native-consumer.mjs';
import {NATIVE_ELEMENT_DEFAULTS} from '@/lib/design-contract/native-elements.mjs';
import {NATIVE_CONTROL_DEFAULTS} from '@/lib/design-contract/native-controls.mjs';
const encode=v=>typeof v==='number'?{integerValue:String(v)}:typeof v==='string'?{stringValue:v}:typeof v==='boolean'?{booleanValue:v}:Array.isArray(v)?{arrayValue:{values:v.map(encode)}}:{mapValue:{fields:Object.fromEntries(Object.entries(v).map(([k,x])=>[k,encode(x)]))}};
test('actual Atom production native endpoint returns exact approved metadata and fails closed',async()=>{
 process.env.NEXT_PUBLIC_ANITHIX_NATIVE_DESIGN_CLOUD='1';
 process.env.NEXT_PUBLIC_ANITHIX_BRAND_CLOUD='1';
 process.env.NEXT_PUBLIC_FIREBASE_API_KEY='AIzaSyntheticLocalRouteTestOnly00000';
 process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN='anithix-studio.firebaseapp.com';
 process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID='anithix-studio';
 process.env.NEXT_PUBLIC_FIREBASE_APP_ID='1:123:web:abcd';
 const {GET}=await import('./route.ts');
 const products=validateNativeProducts({atom:{...NATIVE_DEFAULT_PRODUCTS.atom,elementLayout:NATIVE_ELEMENT_DEFAULTS,controlLayout:NATIVE_CONTROL_DEFAULTS}});
 const stamp='2027-01-01T00:00:00.000Z',fields={schemaVersion:encode(1),revision:encode(1),publishedAt:{timestampValue:stamp},versionId:encode('v1'),products:encode(products)};
 const original=globalThis.fetch;let calls=0;let response=()=>Response.json({fields});
 globalThis.fetch=async(url,opts)=>{calls++;assert.equal(url.origin,'https://firestore.googleapis.com');assert.equal(url.pathname,'/v1/projects/anithix-studio/databases/(default)/documents/nativeDesignPublished/current');assert.equal(opts.redirect,'error');assert.equal(opts.next.revalidate,5);return response();};
 try{
  let res=await GET();assert.equal(res.status,200);assert.equal(res.headers.get('etag'),'"native-design-v1"');assert.deepEqual(await res.json(),{schemaVersion:1,revision:1,publishedAt:stamp,products});
  assert.match(res.headers.get('cache-control'),/s-maxage=5/);
  const currentRequest=new Request('https://studio.anithix.com/api/design/native/v1',{headers:{'if-none-match':'"native-design-v1"'}});
  res=await GET(currentRequest);assert.equal(res.status,304);assert.equal(await res.text(),'');
  const changed=structuredClone(fields);changed.revision=encode(2);changed.versionId=encode('v2');response=()=>Response.json({fields:changed});res=await GET(currentRequest);assert.equal(res.status,200);assert.equal((await res.json()).revision,2);
  const invalid=structuredClone(fields);invalid.products.mapValue.fields.orbis=encode(products.atom);response=()=>Response.json({fields:invalid});
  res=await GET(currentRequest);assert.equal(res.status,503);assert.equal(res.headers.get('cache-control'),'no-store');
  response=()=>new Response('',{status:404});assert.equal((await GET()).status,503);
  response=()=>new Response('x'.repeat(65537));assert.equal((await GET()).status,503);
  assert.equal(calls,6);
 }finally{globalThis.fetch=original}
});
test('collection endpoint opt-in is independent and icon semantic review stays disabled',async()=>{
 const {GET}=await import('../../collection-assets/v1/route.ts');
 process.env.ANITHIX_COLLECTION_ARTWORK_CLOUD='0';assert.equal(GET().status,503);
 process.env.ANITHIX_COLLECTION_ARTWORK_CLOUD='1';const result=GET(),catalog=await result.json();assert.equal(result.status,200);assert.equal(catalog.revision,3);assert.equal(Object.keys(catalog.system).length,16);
 const {POST}=await import('../icon-review/route.ts');assert.equal((await POST(new Request('https://localhost/api/design/native/icon-review',{method:'POST'}))).status,503);
});

