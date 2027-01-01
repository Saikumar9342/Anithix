import test from 'node:test';
import assert from 'node:assert/strict';
import {NATIVE_CONTROL_DEFAULTS,validateNativeControlLayout} from './native-controls.mjs';
import {NATIVE_DEFAULT_PRODUCTS,validateNativeProduct} from './native-consumer.mjs';
test('control slots are complete permutations; sizes bounded; no action payloads',()=>{
 const copy=structuredClone(NATIVE_CONTROL_DEFAULTS);copy.orders.navigation.reverse();copy.orders.projectToolbar.reverse();copy.iconSizes.projectsSearch=32;
 assert.deepEqual(validateNativeProduct({...NATIVE_DEFAULT_PRODUCTS.atom,controlLayout:copy}).controlLayout,copy);
 for(const mutate of [v=>v.orders.login[0]='admin',v=>v.orders.login[0]=v.orders.login[1],v=>v.orders.projectDetails.pop(),v=>v.iconSizes.back=1,v=>v.iconSizes.back=400,v=>v.orders.projectToolbar=['add','search','delete'],v=>v.action='delete',v=>v.iconSizes.unknown=24]){
  const bad=structuredClone(copy);mutate(bad);assert.throws(()=>validateNativeControlLayout(bad));
 }
});

test('fourth-pass slots preserve approved defaults and reject malformed layout permutations',()=>{
 const original=structuredClone(NATIVE_CONTROL_DEFAULTS),copy=structuredClone(original);
 for(const id of ['homeObjects','homeClassic','projectDetailBlocks','projectDetailActions','projectLegacyIdentity','iconReviewActions','coverActions','confirmationActions','projectMosaicSlots'])copy.orders[id].reverse();
 assert.deepEqual(validateNativeControlLayout(copy),copy);
 assert.deepEqual(original.orders.projectMosaicSlots,['slot1','slot2','slot3','slot4','slot5','slot6','slot7','slot8']);
 for(const mutate of [v=>v.orders.projectMosaicSlots[0]='slot9',v=>v.orders.projectMosaicSlots[0]=v.orders.projectMosaicSlots[1],v=>v.orders.projectDetailActions.pop(),v=>v.orders.confirmationActions.push('skip')]){const bad=structuredClone(copy);mutate(bad);assert.throws(()=>validateNativeControlLayout(bad));}
});
