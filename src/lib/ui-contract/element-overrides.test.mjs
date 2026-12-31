import {test} from 'node:test';
import assert from 'node:assert/strict';
import {LAYER_PAGES} from '../preview-contract/page-layers.mjs';
import {ELEMENT_OVERRIDE_REGISTRY_VERSION,ELEMENT_OVERRIDE_PROPERTIES,ELEMENT_OVERRIDE_ENUMS,ELEMENT_OVERRIDE_LAYER_KEYS,MAX_ELEMENT_OVERRIDE_ENTRIES,MAX_ELEMENT_OVERRIDE_CHARS,isElementLayerKey,validateElementOverrides} from './element-overrides.mjs';
import {PRODUCT_IDS,validateUiProduct,validateUiProducts,validateUiSnapshot,hasElementOverrides,assertElementOverridesAllowed,withoutElementOverrides,MAX_UI_CHARS} from './ui-consumer.mjs';
const key='dashboard:desk-actions',key2='posts:actions';
const properties=['offsetX','offsetY','paddingX','paddingY','gap','radius','fontSize','fontWeight','minHeight','maxWidth','iconSize','borderWidth','surface'];
test('compact registry exactly synchronizes every page and declared layer, never selectors or wildcards',()=>{
 const expected=Object.entries(LAYER_PAGES).flatMap(([page,info])=>info.layers.map(l=>page+':'+l.id)).sort();
 assert.equal(ELEMENT_OVERRIDE_REGISTRY_VERSION,'orbis-elements-v1');
 assert.equal(expected.length,1021);assert.equal(new Set(expected).size,expected.length);
 assert.deepEqual(ELEMENT_OVERRIDE_LAYER_KEYS,expected);assert(expected.every(isElementLayerKey));
 for(const invalid of ['dashboard:actions','posts:desk-actions','calendar:unknown','dashboard:*','dashboard:.foo','dashboard:__proto__','dashboard:constructor','dashboard:desk-actions:other','dashboard:desk-actions ','dashboard:desk-actions\n',null,1,{}])assert.equal(isElementLayerKey(invalid),false);
});
test('canonical finite enum order and all values, exact sparse nested maps',()=>{
 assert.deepEqual(ELEMENT_OVERRIDE_PROPERTIES,properties);
 assert.deepEqual(Object.keys(ELEMENT_OVERRIDE_ENUMS),properties);
 const even=(a,b)=>Array.from({length:(b-a)/2+1},(_,i)=>String(a+2*i));
 for(const p of properties.slice(0,6))assert.deepEqual(ELEMENT_OVERRIDE_ENUMS[p],even(0,24));
 assert.deepEqual(ELEMENT_OVERRIDE_ENUMS.fontSize,even(12,64));
 assert.deepEqual(ELEMENT_OVERRIDE_ENUMS.fontWeight,['400','500','600','700']);
 assert.deepEqual(ELEMENT_OVERRIDE_ENUMS.minHeight,['44','48','52','56','60','64']);
 assert.deepEqual(ELEMENT_OVERRIDE_ENUMS.maxWidth,['160','240','320','480','640','960']);
 assert.deepEqual(ELEMENT_OVERRIDE_ENUMS.iconSize,even(14,32));
 assert.deepEqual(ELEMENT_OVERRIDE_ENUMS.borderWidth,['0','1','2','3']);
 assert.deepEqual(ELEMENT_OVERRIDE_ENUMS.surface,['surface','muted','primary','accent']);
 for(const [property,values] of Object.entries(ELEMENT_OVERRIDE_ENUMS))for(const value of values)assert.deepEqual(validateElementOverrides({[property]:{[key]:value}}),{[property]:{[key]:value}});
 const checked=validateElementOverrides({surface:{[key2]:'accent',[key]:'primary'},radius:{[key2]:'0',[key]:'24'},gap:{}});
 assert.deepEqual(Object.keys(checked),['radius','surface']);assert.deepEqual(Object.keys(checked.radius),[key,key2]);
 assert.deepEqual(validateElementOverrides({radius:{},offsetY:{}}),{});
 assert.equal(JSON.stringify(checked),JSON.stringify(validateElementOverrides({radius:{[key]:'24',[key2]:'0'},surface:{[key]:'primary',[key2]:'accent'}})));
});
test('reject raw CSS, invalid key/property/value shapes, and numeric coercion',()=>{
 for(const bad of [null,[],false,'{}',{selector:{[key]:'0'}},{radius:[]},{radius:0},{radius:null},{radius:'2'},{radius:{'dashboard:*':'2'}},{radius:{'posts:desk-actions':'2'}},{radius:{[key]:2}},{radius:{[key]:'2px'}},{radius:{[key]:'calc(2px)'}},{radius:{[key]:'03'}},{radius:{[key]:'-2'}},{radius:{[key]:'26'}},{fontWeight:{[key]:'450'}},{fontSize:{[key]:'10'}},{surface:{[key]:'#123456'}},{surface:{[key]:'url(https://evil.invalid)'}},JSON.parse('{"__proto__":{}}'),JSON.parse('{"radius":{"__proto__":"2"}}')])assert.throws(()=>validateElementOverrides(bad));
});
test('element overrides remain schema 1, Orbis-only and separately activation-gated',()=>{
 const product={navigation:'top',elementOverrides:{radius:{[key]:'24'},surface:{[key2]:'muted'}}};
 const old={schemaVersion:1,revision:4,publishedAt:'2026-12-28T10:00:00.000Z',products:{orbis:{navigation:'top'}}};
 const current={...old,revision:5,products:{orbis:product}};
 assert.deepEqual(validateUiSnapshot(old),old);assert.deepEqual(validateUiSnapshot(current),current);
 assert(hasElementOverrides(product));assert.throws(()=>assertElementOverridesAllowed(product,false));assert.equal(assertElementOverridesAllowed(product,true),true);
 assert.deepEqual(withoutElementOverrides(product),{navigation:'top'});
 assert.equal(hasElementOverrides({elementOverrides:{radius:{}}}),false);
 assert.deepEqual(validateUiProduct({elementOverrides:{}}),{});
 for(const id of PRODUCT_IDS.filter(id=>id!=='orbis')){assert.throws(()=>validateUiProducts({[id]:product}));assert.throws(()=>validateUiProducts({[id]:{elementOverrides:{}}}));}
});
test('bounded 4000 total assignments and 262144 ASCII normalized snapshot capacity',()=>{
 assert.equal(MAX_ELEMENT_OVERRIDE_ENTRIES,4000);assert.equal(MAX_ELEMENT_OVERRIDE_CHARS,262144);assert.equal(MAX_UI_CHARS,262144);
 const keys=[...ELEMENT_OVERRIDE_LAYER_KEYS].sort((a,b)=>b.length-a.length);
 assert.equal(keys[0].length,49);
 const overrides={};let n=MAX_ELEMENT_OVERRIDE_ENTRIES;
 for(const p of properties){const count=Math.min(n,keys.length);if(!count)break;overrides[p]=Object.fromEntries(keys.slice(0,count).map(k=>[k,ELEMENT_OVERRIDE_ENUMS[p].at(-1)]));n-=count;}
 assert.equal(n,0);assert.equal(Object.values(validateElementOverrides(overrides)).reduce((sum,x)=>sum+Object.keys(x).length,0),4000);
 const last=Object.keys(overrides).at(-1);
 assert(JSON.stringify(validateUiProduct({elementOverrides:overrides})).length<MAX_UI_CHARS);
 const more={...overrides,[last]:{...overrides[last],[keys[Object.keys(overrides[last]).length]]:ELEMENT_OVERRIDE_ENUMS[last].at(-1)}};
 assert.throws(()=>validateElementOverrides(more),/entry limit/);
});