import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import {atomAppearanceMinimumRevision,composeAtomNativeAppearance} from './atom-live-appearance.ts';
import {ATOM_NATIVE_SPECIMEN_APPEARANCE as foundation} from './atom-native-appearance.ts';
import {defaultPublicProducts} from '../brand-cloud-contract.ts';
import {contrastRatio} from '../brand-contract/brand-consumer.mjs';
const make=(revision=4,changes={})=>{const products=defaultPublicProducts();return {schemaVersion:1,revision,publishedAt:'2026-12-31T18:00:00.000Z',products:{...products,atom:{...products.atom,...changes}}}};
test('native endpoint is opt-in and requires explicit approved brand revision floor',()=>{
 for(const [flag,min] of [['0','4'],['1','3'],['1',''],['1','0x4'],['1','4.0'],['1','9007199254740992'],[undefined,'4']])assert.equal(atomAppearanceMinimumRevision(flag,min),null);
 assert.equal(atomAppearanceMinimumRevision('1','4'),4);
 assert.throws(()=>composeAtomNativeAppearance(make(3),4));
 const legacy=make(6);delete legacy.products.atom.iconPng;legacy.products.atom.description='An AI-assisted resume workspace.';assert.throws(()=>composeAtomNativeAppearance(legacy,4));
});
test('approved identity preserves exact release foundation and outputs Atom only',()=>{
 const result=composeAtomNativeAppearance(make(),4);
 assert.deepEqual(Object.keys(result.products),['atom']);
 assert.deepEqual(result.products.atom,foundation);
 assert.equal(result.revision,4);
});
test('later Studio identity updates color/type/motion with accessible foreground and unchanged foundation',()=>{
 const result=composeAtomNativeAppearance(make(5,{primaryColor:'#FFFFFF',accentColor:'#000000',headingFont:'jersey-15',motion:'reduced'}),4);
 const t=result.products.atom.tokens;assert.equal(t.primary,'#FFFFFF');assert.equal(t.accent,'#000000');
 assert.ok(contrastRatio(t.primary,t.primaryForeground)>=4.5);assert.ok(contrastRatio(t.accent,t.accentForeground)>=4.5);
 assert.equal(t.fontFamily,'jersey-15');assert.equal(t.motion,'reduced');
 for(const name of ['background','surface','foreground','surfaceForeground','border','muted','mutedForeground','radiusPx','spacePx'])assert.equal(t[name],foundation.tokens[name]);
 assert.throws(()=>composeAtomNativeAppearance(make(5,{headingFont:'https://evil.test/a.ttf'}),4));
 assert.throws(()=>composeAtomNativeAppearance(make(5,{iconKey:'file'}),4));
});
test('unrelated products remain excluded and public route does not use the general design registry',()=>{
 const snapshot=make();const baseline=composeAtomNativeAppearance(snapshot,4);
 const modified=structuredClone(snapshot);modified.products.orbis.primaryColor='#A52C1B';
 assert.deepEqual(composeAtomNativeAppearance(modified,4),baseline);
 const route=fs.readFileSync(new URL('../../app/api/design/native/appearance/v1/route.ts',import.meta.url),'utf8');
 assert.match(route,/ANITHIX_ATOM_APPEARANCE_CLOUD/);assert.match(route,/SITE_MODE!=='studio'/);assert.doesNotMatch(route,/designPublished|DESIGN_CLOUD_ENABLED/);
});
