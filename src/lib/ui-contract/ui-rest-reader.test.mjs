import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readUiRestText,MAX_UI_REST_BYTES} from './ui-rest-reader.mjs';
test('bounded streamed REST reader preserves valid text including split UTF-8',async()=>{
 const bytes=new TextEncoder().encode('{"text":"é"}');
 const source=new ReadableStream({start(c){c.enqueue(bytes.slice(0,10));c.enqueue(bytes.slice(10));c.close()}});
 assert.equal(await readUiRestText(new Response(source)),'{"text":"é"}');
 assert.equal((await readUiRestText(new Response('a'.repeat(MAX_UI_REST_BYTES)))).length,MAX_UI_REST_BYTES);
});
test('reject oversized, missing and invalid UTF-8 streams and cancel promptly',async()=>{
 let cancelled=false;
 const stream=new ReadableStream({start(c){c.enqueue(new Uint8Array(MAX_UI_REST_BYTES+1));},cancel(){cancelled=true}});
 await assert.rejects(readUiRestText(new Response(stream)),/exceeds limit/);assert(cancelled);
 await assert.rejects(readUiRestText(new Response(null)),/Missing/);
 await assert.rejects(readUiRestText(new Response(Uint8Array.of(0xff))));
});

import {ELEMENT_OVERRIDE_LAYER_KEYS,ELEMENT_OVERRIDE_PROPERTIES,ELEMENT_OVERRIDE_ENUMS,MAX_ELEMENT_OVERRIDE_ENTRIES} from './element-overrides.mjs';
import {PRODUCT_IDS} from './ui-consumer.mjs';
import {restUiSnapshot} from '../ui-cloud-contract.ts';
test('real Firestore typed-map transport supports a large valid 4000-entry snapshot beyond the old 64K wire limit',async()=>{
 const keys=[...ELEMENT_OVERRIDE_LAYER_KEYS].sort((a,b)=>b.length-a.length),elementOverrides={};let remaining=MAX_ELEMENT_OVERRIDE_ENTRIES;
 for(const property of ELEMENT_OVERRIDE_PROPERTIES){const count=Math.min(remaining,keys.length);if(!count)break;elementOverrides[property]=Object.fromEntries(keys.slice(0,count).map(key=>[key,ELEMENT_OVERRIDE_ENUMS[property].at(-1)]));remaining-=count;}
 const products=Object.fromEntries(PRODUCT_IDS.map(id=>[id,id==='orbis'?{elementOverrides}:{}]));
 const typed=value=>typeof value==='string'?{stringValue:value}:{mapValue:{fields:Object.fromEntries(Object.entries(value).map(([key,v])=>[key,typed(v)]))}};
 const snapshot={schemaVersion:1,revision:3,publishedAt:'2026-12-28T10:00:00.000Z',products};
 const raw=JSON.stringify({fields:{schemaVersion:{integerValue:'1'},revision:{integerValue:'3'},publishedAt:{timestampValue:snapshot.publishedAt},products:typed(products),versionId:{stringValue:'synthetic'}}},null,2);
 assert(raw.length>65536);assert(raw.length<MAX_UI_REST_BYTES);
 const decoded=restUiSnapshot(JSON.parse(await readUiRestText(new Response(raw))).fields);
 assert.deepEqual(decoded,snapshot);
});
