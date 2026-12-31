import {test} from 'node:test';
import assert from 'node:assert/strict';
import {PRODUCT_IDS,UI_ENUMS,UI_BASE_ENUMS,UI_EXTRA_ENUMS,UI_NEXT_ENUMS,assertNextUiAllowed,assertExpandedUiAllowed,assertPositionUiAllowed,validateUiProduct,validateUiProducts,validateUiSnapshot} from './ui-consumer.mjs';
const v={schemaVersion:1,revision:1,publishedAt:'2026-12-28T10:00:00.000Z',products:{orbis:{navigation:'mega'}}};
test('valid optional controls and empty map',()=>{assert.deepEqual(validateUiProduct({}),{});assert.deepEqual(validateUiSnapshot(v),v);for(const [k,vs] of Object.entries(UI_ENUMS))for(const option of vs)assert.deepEqual(validateUiProduct({[k]:option}),{[k]:option})});
test('reject unknown or unsafe controls and values',()=>{for(const x of [{navigation:'javascript:alert(1)'},{layout:null},{radius:10},{css:'*{}'},{url:'https://bad.invalid'},JSON.parse('{"__proto__":"bad"}'),[]])assert.throws(()=>validateUiProduct(x))});
test('only approved ids and strict top-level snapshot',()=>{for(const p of [{lifeos:{}},{unknown:{}},[]])assert.throws(()=>validateUiProducts(p));for(const x of [{...v,revision:0},{...v,revision:1.1},{...v,revision:9007199254740992},{...v,schemaVersion:2},{...v,publishedAt:'2026-01-01'},{...v,publishedAt:'2026-02-31T00:00:00.000Z'},{...v,versionId:'private'},{...v,products:{orbis:{style:'script'}}}])assert.throws(()=>validateUiSnapshot(x))});
test('all seven IDs can use application defaults',()=>assert.deepEqual(validateUiProducts(Object.fromEntries(PRODUCT_IDS.map(id=>[id,{}]))),Object.fromEntries(PRODUCT_IDS.map(id=>[id,{}]))));

test('six expanded families exactly eight values, legacy revision 1 unchanged',()=>{const keys=['navigation','cardStyle','buttonStyle','tabStyle','inputStyle','chipStyle'];assert.deepEqual(Object.keys(UI_EXTRA_ENUMS).sort(),keys.sort());for(const k of keys){assert.equal(UI_ENUMS[k].length,8);assert.equal(new Set(UI_ENUMS[k]).size,8);for(const option of UI_BASE_ENUMS[k])assert(UI_ENUMS[k].includes(option));}const original={schemaVersion:1,revision:1,publishedAt:'2026-12-28T10:00:00.000Z',products:{orbis:Object.fromEntries(Object.entries(UI_BASE_ENUMS).map(([k,v])=>[k,v.at(0)]))}};assert.deepEqual(validateUiSnapshot(original),original);assertExpandedUiAllowed(original.products.orbis,false);});
test('expanded variants allowed only when explicitly activated, arbitrary data still rejected',()=>{for(const [key,values] of Object.entries(UI_EXTRA_ENUMS))for(const value of values){assert.throws(()=>assertExpandedUiAllowed({[key]:value},false));assert.equal(assertExpandedUiAllowed({[key]:value},true),true)}assert.throws(()=>assertExpandedUiAllowed({navigation:'javascript:evil'},true));});

test('detail families retain existing wire options and add one safe editorial layout',()=>{for(const [k,vs] of Object.entries(UI_NEXT_ENUMS)){assert.equal(UI_ENUMS[k].length,k==='layout'?9:8);assert.equal(new Set(UI_ENUMS[k]).size,UI_ENUMS[k].length);for(const value of vs){assert.throws(()=>assertNextUiAllowed({[k]:value},false));assert.equal(assertNextUiAllowed({[k]:value},true),true)}}assert.equal(UI_ENUMS.motion.length,2);assert.equal(assertNextUiAllowed({radius:'soft'},false),true);});

test('position field is separately activated and accepts only bounded even pixel offsets',()=>{assert.equal(assertPositionUiAllowed({},false),true);for(const v of ['0','24','48']){assert.deepEqual(validateUiProduct({sidebarToggleOffset:v}),{sidebarToggleOffset:v});assert.throws(()=>assertPositionUiAllowed({sidebarToggleOffset:v},false));assert.equal(assertPositionUiAllowed({sidebarToggleOffset:v},true),true)}for(const v of ['-2','49','3','12px',12])assert.throws(()=>validateUiProduct({sidebarToggleOffset:v}))});

import {assertArrangementUiAllowed} from "./ui-consumer.mjs";
test("arrangement publication is independently gated",()=>{assert.equal(assertArrangementUiAllowed({},false),true);for(const p of [{dashboardSectionOrder:"210"},{dashboardActivityOrder:"3210"}]){assert.throws(()=>assertArrangementUiAllowed(p,false));assert.equal(assertArrangementUiAllowed(p,true),true)}});

import {EXTENDED_POSITION_FIELDS,UI_EXTENDED_POSITION_ENUMS,hasExtendedPositionUiOptions,assertExtendedPositionUiAllowed,withoutExtendedPositionUiOptions} from './ui-consumer.mjs';
test('extended position fields are optional schema 1 string enums, ordered and independently activated',()=>{
 assert.deepEqual(EXTENDED_POSITION_FIELDS,['quickFindOffset','newDraftOffset','deskActionsOffset','postsActionsOffset','calendarToolbarOffset']);
 assert.deepEqual(Object.keys(UI_EXTENDED_POSITION_ENUMS),EXTENDED_POSITION_FIELDS);
 assert.equal(hasExtendedPositionUiOptions({sidebarToggleOffset:'48',navigation:'top'}),false);
 assert.equal(assertExtendedPositionUiAllowed({},false),true);
 const all={};
 for(const [i,field] of EXTENDED_POSITION_FIELDS.entries()){
  const max=i<2?16:24;
  assert.deepEqual(UI_EXTENDED_POSITION_ENUMS[field],Array.from({length:max/2+1},(_,j)=>String(j*2)));
  for(const value of UI_EXTENDED_POSITION_ENUMS[field]){
   const product={[field]:value};
   assert.deepEqual(validateUiProduct(product),product);
   assert(hasExtendedPositionUiOptions(product));
   assert.throws(()=>assertExtendedPositionUiAllowed(product,false));
   assert.equal(assertExtendedPositionUiAllowed(product,true),true);
   assert.deepEqual(withoutExtendedPositionUiOptions(product),{});
   for(const productId of PRODUCT_IDS.filter(id=>id!=='orbis'))assert.throws(()=>validateUiProducts({[productId]:product}));
  }
  for(const bad of [-2,0,2,16,24,null,false,'-2','1','03','2.0',' 2','2 ','2px','calc(2px)',String(max+2),'9999'])assert.throws(()=>validateUiProduct({[field]:bad}));
  all[field]=String(max);
 }
 const snapshot={...v,products:{orbis:{navigation:'mega',...all}}};
 assert.deepEqual(validateUiSnapshot(snapshot),snapshot);
 assert.deepEqual(validateUiSnapshot(v),v);
 assert.deepEqual(withoutExtendedPositionUiOptions(snapshot.products.orbis),{navigation:'mega'});
 assert.throws(()=>withoutExtendedPositionUiOptions({quickFindOffset:'bogus'}));
 assert.throws(()=>assertExtendedPositionUiAllowed({calendarToolbarOffset:'24px'},true));
 assert.equal(assertPositionUiAllowed(all,false),true);
});
