import test from 'node:test';
import assert from 'node:assert/strict';
import {NATIVE_ELEMENT_DEFAULTS,validateNativeElementLayout} from './native-elements.mjs';
import {NATIVE_DEFAULT_PRODUCTS,validateNativeProduct} from './native-consumer.mjs';
test('element layout validates exact group permutations and bounded dimensions',()=>{
 const copy=structuredClone(NATIVE_ELEMENT_DEFAULTS);
 copy.workspace.order.reverse();copy.workspace.weights[0]=50;copy.workspace.heights[0]=125;
 assert.deepEqual(validateNativeProduct({...NATIVE_DEFAULT_PRODUCTS.atom,elementLayout:copy}).elementLayout.workspace,copy.workspace);
 assert.throws(()=>validateNativeElementLayout({...copy,unexpected:[]}));
 for(const fn of [v=>v.workspace.order[0]='javascript',v=>v.workspace.order[0]=v.workspace.order[1],v=>v.workspace.weights[0]=0,v=>v.workspace.heights[0]=900,v=>v.workspace.callback='delete',v=>v.metrics.order.pop()]){
  const invalid=structuredClone(copy);fn(invalid);assert.throws(()=>validateNativeElementLayout(invalid));
 }
});
