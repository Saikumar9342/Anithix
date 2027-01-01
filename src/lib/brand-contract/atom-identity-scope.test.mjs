import {test} from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {createHash} from 'node:crypto';
import {APPROVED_ATOM_IDENTITY,prepareApprovedAtomIdentity,assertApprovedAtomOnly,isApprovedAtomOnly} from './atom-identity-scope.ts';
import {defaultPublicProducts,PUBLIC_IDS} from '../brand-cloud-contract.ts';
import {defaultManifest,validateBrand,CATALOG} from '../brand-manifest.ts';
import {ATOM_NATIVE_SPECIMEN_APPEARANCE} from '../design-contract/atom-native-appearance.ts';
const live=()=>{const products=structuredClone(defaultPublicProducts());products.atom={displayName:'Atom',description:'Old résumé editor',iconKey:'atom',primaryColor:'#93F1D5',accentColor:'#50C6D8',headingFont:'jersey-15',motion:'standard'};products.orbis={...products.orbis,primaryColor:'#A52C1B',accentColor:'#DE947F',description:'Existing Orbis identity',headingFont:'jersey-15'};return {schemaVersion:1,revision:3,publishedAt:'2026-12-30T13:46:38.023Z',products}};
test('approved Atom native launcher file matches strict compact PNG fixture and warm/cobalt system profile',()=>{
 const png=readFileSync(new URL('../../../public/runtime-icons/atom-approved-128.png',import.meta.url));assert.equal(png.readUInt32BE(16),128);assert.equal(png.readUInt32BE(20),128);assert.equal(createHash('sha256').update(png).digest('hex'),'a97cdfe38f8b669cbefe3424ca3e70b082a8639e66205cf8c219a98633729129');
 assert.equal(APPROVED_ATOM_IDENTITY.iconPng,'data:image/png;base64,'+png.toString('base64'));assert.equal(APPROVED_ATOM_IDENTITY.headingFont,'system');assert.equal(APPROVED_ATOM_IDENTITY.primaryColor,ATOM_NATIVE_SPECIMEN_APPEARANCE.tokens.primary);assert.equal(APPROVED_ATOM_IDENTITY.accentColor,ATOM_NATIVE_SPECIMEN_APPEARANCE.tokens.accent);
 const manifest=defaultManifest();assert.equal(manifest.products.atom.theme.background,'#F3ECE7');assert.deepEqual(validateBrand(manifest.products.atom),[]);assert.match(CATALOG.find(p=>p.id==='atom').description,/portfolio/i);
});
test('Atom-only draft and publication preserve all six other product values including Orbis icon and colors',()=>{
 const before=live(),prepared=prepareApprovedAtomIdentity(before,3,before.products);
 assert.deepEqual(prepared.atom,APPROVED_ATOM_IDENTITY);
 for(const id of PUBLIC_IDS.filter(x=>x!=='atom'))assert.deepEqual(prepared[id],before.products[id],id);
 assert.deepEqual(assertApprovedAtomOnly(before,3,prepared),prepared);assert.equal(isApprovedAtomOnly(before,3,prepared),true);
});
test('scope refuses local or stored other-product edits, stale revision and mismatched Atom values',()=>{
 const before=live(),other=structuredClone(before.products);other.orbis.primaryColor='#112233';
 assert.throws(()=>prepareApprovedAtomIdentity(before,3,other));assert.throws(()=>prepareApprovedAtomIdentity(before,3,before.products,{baseRevision:2,products:other}));assert.throws(()=>prepareApprovedAtomIdentity(before,2,before.products));assert.throws(()=>prepareApprovedAtomIdentity(null,0,before.products));
 const chosen=structuredClone(prepareApprovedAtomIdentity(before,3,before.products));chosen.atom.headingFont='jersey-15';assert.throws(()=>assertApprovedAtomOnly(before,3,chosen));chosen.atom.headingFont='system';chosen.orbis.accentColor='#000000';assert.throws(()=>assertApprovedAtomOnly(before,3,chosen));
});
test('real Identity entrypoint uses owner-MFA guarded preset and exact existing reviewed draft transaction',()=>{
 const ui=readFileSync(new URL('../../components/brand/CloudBrandConsole.tsx',import.meta.url),'utf8'),cloud=readFileSync(new URL('../firebase-brand-client.ts',import.meta.url),'utf8');
 for(const call of ['prepareAtomIdentityDraft','saveAtomIdentityDraft','publishAtomIdentity']){assert.match(ui,new RegExp('cloud\.'+call));assert.match(cloud,new RegExp('export async function '+call));}
 assert.match(cloud,/verifyAtomIdentityOwner/);assert.match(cloud,/status\.verifiedMfa/);assert.match(cloud,/publishCloudBrand\(user,base,checked\)/);
 assert.match(ui,/Use approved Atom profile/);assert.match(ui,/Only Atom identity values change/);
});
