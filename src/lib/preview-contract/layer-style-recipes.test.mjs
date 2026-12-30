import test from 'node:test';import assert from 'node:assert/strict';
import {layerStyleRecipes,layerStylePatch} from './layer-style-recipes.mjs';
import {LAYER_PAGES} from './page-layers.mjs';
import {CONTROL_REGISTRY} from './control-registry.mjs';
import {UI_ENUMS,validateUiProduct} from '../ui-contract/ui-consumer.mjs';
test('every real declared control on each allowed page exposes the shared motion recipe',()=>{
 for(const control of CONTROL_REGISTRY)for(const page of control.pages){
  const recipes=layerStyleRecipes(page,'control-'+control.id);
  assert.ok(recipes.some(r=>r.field==='motion'),control.id+' '+page);
  for(const recipe of recipes)assert.ok(Object.hasOwn(UI_ENUMS,recipe.field));
 }
 for(const [page,definition] of Object.entries(LAYER_PAGES))for(const layer of definition.layers)assert.ok(layerStyleRecipes(page,layer.id).some(r=>r.field==='motion'));
});
test('control family links to only its documented shared recipes',()=>{
 for(const control of CONTROL_REGISTRY){
  if(!control.pages.length){assert.deepEqual(layerStyleRecipes("dashboard","control-"+control.id),[]);continue}
  const fields=layerStyleRecipes(control.pages[0],'control-'+control.id).map(r=>r.field);
  assert.equal(fields.includes('buttonStyle'),control.family==='button');
  assert.equal(fields.includes('inputStyle'),['input','textarea','select','date-picker'].includes(control.family));
  assert.equal(fields.includes('navigation'),control.family==='navigation-link');
 }
});
test('unknown routes, wrong-page controls and hostile IDs never expose recipes',()=>{
 for(const [page,id] of [['prototype','shell-navigation'],['dashboard','__proto__'],['dashboard','control-nonexistent'],['settings','desk-feature']])assert.deepEqual(layerStyleRecipes(page,id),[]);
});
test('patches are exact existing contract fields and require an allowed adapter capability',()=>{
 assert.deepEqual(layerStylePatch('dashboard','shell-navigation','motion','reduced',UI_ENUMS),{motion:'reduced'});
 assert.deepEqual(validateUiProduct(layerStylePatch('posts','library','motion','standard',UI_ENUMS)),{motion:'standard'});
 assert.equal(layerStylePatch('dashboard','shell-navigation','motion','<script>',UI_ENUMS),null);
 assert.equal(layerStylePatch('dashboard','shell-navigation','motion','reduced',{motion:['standard']}),null);
 assert.equal(layerStylePatch('dashboard','shell-navigation','buttonStyle','solid',UI_ENUMS),null);
 assert.equal(layerStylePatch('settings','desk-feature','motion','reduced',UI_ENUMS),null);
});
