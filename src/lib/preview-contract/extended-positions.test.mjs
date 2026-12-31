import {test} from 'node:test';
import assert from 'node:assert/strict';
import {LAYER_PAGES,pageLayers,readPageLayers} from './page-layers.mjs';
import {EXTENDED_POSITION_LAYERS,extendedPositionForLayer} from './extended-positions.mjs';
import {UI_EXTENDED_POSITION_ENUMS} from '../ui-contract/ui-consumer.mjs';
test('fixed desktop spacing affects only actual bounded shared controls or page action groups',()=>{
 const expected=[
  ['dashboard','shell-quick-find','quickFindOffset',16,'inline'],
  ['posts','shell-new-draft','newDraftOffset',16,'inline'],
  ['dashboard','desk-actions','deskActionsOffset',24,'block'],
  ['posts','actions','postsActionsOffset',24,'block'],
  ['calendar','calendar-toolbar','calendarToolbarOffset',24,'block']
 ];
 for(const [page,id,field,max,axis] of expected){
  const result=extendedPositionForLayer(page,id);
  assert.equal(result,EXTENDED_POSITION_LAYERS[id]);
  assert.equal(result.field,field);
  assert.equal(result.max,max);
  assert.equal(result.axis,axis);
  assert.equal(UI_EXTENDED_POSITION_ENUMS[field].at(-1),String(max));
 }
 for(const page of Object.keys(LAYER_PAGES))for(const id of ['shell-quick-find','shell-new-draft'])assert(extendedPositionForLayer(page,id));
 for(const [page,id] of [['dashboard','desk-review'],['dashboard','desk-new'],['posts','refresh'],['calendar','shell-collapse'],['calendar','actions'],['posts','desk-actions'],['dashboard','calendar-toolbar'],['unknown','shell-quick-find'],['dashboard','body'],['dashboard',null],['dashboard','__proto__']])assert.equal(extendedPositionForLayer(page,id),null);
 const desk=LAYER_PAGES.dashboard.layers.find(l=>l.id==='desk-actions');
 assert.deepEqual(desk,{id:'desk-actions',title:'Desk actions',selector:'.editorial-desk-actions',detail:'Shared review and new-draft action group'});
 const nonce='a'.repeat(32),frame={};
 const e={origin:'https://orbis.anithix.com',source:frame,data:pageLayers(nonce,'dashboard',1,['desk-actions'])};
 assert.deepEqual(readPageLayers(e,frame,nonce,0),{page:'dashboard',revision:1,layers:['desk-actions']});
 assert.throws(()=>pageLayers(nonce,'posts',1,['desk-actions']));
});
