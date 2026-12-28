import {test} from 'node:test';
import assert from 'node:assert/strict';
import {PRODUCT_IDS,UI_ENUMS,validateUiProduct,validateUiProducts,validateUiSnapshot} from './ui-consumer.mjs';
const v={schemaVersion:1,revision:1,publishedAt:'2026-12-28T10:00:00.000Z',products:{orbis:{navigation:'mega'}}};
test('valid optional controls and empty map',()=>{assert.deepEqual(validateUiProduct({}),{});assert.deepEqual(validateUiSnapshot(v),v);for(const [k,vs] of Object.entries(UI_ENUMS))for(const option of vs)assert.deepEqual(validateUiProduct({[k]:option}),{[k]:option})});
test('reject unknown or unsafe controls and values',()=>{for(const x of [{navigation:'javascript:alert(1)'},{layout:null},{radius:10},{css:'*{}'},{url:'https://bad.invalid'},JSON.parse('{"__proto__":"bad"}'),[]])assert.throws(()=>validateUiProduct(x))});
test('only approved ids and strict top-level snapshot',()=>{for(const p of [{lifeos:{}},{unknown:{}},[]])assert.throws(()=>validateUiProducts(p));for(const x of [{...v,revision:0},{...v,revision:1.1},{...v,revision:9007199254740992},{...v,schemaVersion:2},{...v,publishedAt:'2026-01-01'},{...v,publishedAt:'2026-02-31T00:00:00.000Z'},{...v,versionId:'private'},{...v,products:{orbis:{style:'script'}}}])assert.throws(()=>validateUiSnapshot(x))});
test('all seven IDs can use application defaults',()=>assert.deepEqual(validateUiProducts(Object.fromEntries(PRODUCT_IDS.map(id=>[id,{}]))),Object.fromEntries(PRODUCT_IDS.map(id=>[id,{}]))));
