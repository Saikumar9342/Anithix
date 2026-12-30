import test from 'node:test';
import assert from 'node:assert/strict';
import {mergeImportedAppearance,parseRealLayoutFile,realLayoutFile} from './real-appearance.mjs';
import {UI_ENUMS} from '../ui-contract/ui-consumer.mjs';
import {DEFAULT_DASHBOARD_LAYOUT} from './real-layout.mjs';
test('only imported appearance fields override shared draft; omitted values survive',()=>{
 const base={navigation:'sidebar',density:'comfortable',chipStyle:'outline'};
 const updated=mergeImportedAppearance(base,{density:'compact'},UI_ENUMS);
 assert.deepEqual(updated,{navigation:'sidebar',density:'compact',chipStyle:'outline'});assert.deepEqual(base,{navigation:'sidebar',density:'comfortable',chipStyle:'outline'});
});
test('unknown fields, URLs and options are rejected, unsupported actual capability cannot merge',()=>{
 for(const incoming of [{css:'body{color:red}'},{navigation:'https://example.com'},{navigation:'mega'}])assert.throws(()=>mergeImportedAppearance({density:'compact'},incoming,{density:['compact'],navigation:['sidebar']}));
 assert.throws(()=>mergeImportedAppearance({}, {density:'compact'},undefined));
});
test('layout-only v1 file never changes appearance and v2 roundtrip is validated',()=>{
 const v1={schemaVersion:1,kind:'anithix-real-layout',product:'orbis',layout:DEFAULT_DASHBOARD_LAYOUT};assert.equal(parseRealLayoutFile(v1).styles,null);
 const file=realLayoutFile(DEFAULT_DASHBOARD_LAYOUT,{density:'spacious'});assert.deepEqual(parseRealLayoutFile(file).styles,{density:'spacious'});
 assert.throws(()=>parseRealLayoutFile({...file,product:'atom'}));assert.throws(()=>parseRealLayoutFile({...file,styles:{javascript:'alert(1)'}}));assert.throws(()=>parseRealLayoutFile({...file,layout:{...file.layout,order:['launch','metrics','metrics']}}));
});
test('v3 draft saves numeric collapse offset without changing public appearance',()=>{const file=realLayoutFile(DEFAULT_DASHBOARD_LAYOUT,{density:'spacious'},24);assert.equal(file.schemaVersion,3);assert.equal(parseRealLayoutFile(file).collapseOffset,24);for(const offset of [-1,49,4.5,'24','calc(3px)']){assert.throws(()=>realLayoutFile(DEFAULT_DASHBOARD_LAYOUT,{},offset));assert.throws(()=>parseRealLayoutFile({...file,collapseOffset:offset}))}assert.throws(()=>parseRealLayoutFile({...file,extra:'unsafe'}))});
