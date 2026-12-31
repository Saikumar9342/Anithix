import {test} from 'node:test';
import assert from 'node:assert/strict';
import {ORBIS_ORIGIN,previewUrl,buildPreviewConfig,readPreviewEvent} from './orbis-bridge.mjs';
const nonce='abcdef1234567890abcdef1234567890',frame={},other={};
const ready={type:'ANITHIX_UI_PREVIEW_READY',schemaVersion:1,nonce,productId:'orbis'};
const ack={type:'ANITHIX_UI_PREVIEW_APPLIED',schemaVersion:1,nonce,productId:'orbis',requestId:4};
const event=(data,origin=ORBIS_ORIGIN,source=frame)=>({data,origin,source});
test('fixed real preview route and strictly validated nonce',()=>{assert.equal(previewUrl(nonce),'https://orbis.anithix.com/studio-preview?nonce='+nonce);for(const bad of ['https://evil.invalid','ABCDEF1234567890ABCDEF1234567890','',nonce+'a',null])assert.throws(()=>previewUrl(bad));});
test('only known safe config leaves the Studio; published view clears the draft',()=>{assert.deepEqual(buildPreviewConfig(nonce,1,'draft',{navigation:'mega',cardStyle:'glass'}),{type:'ANITHIX_UI_PREVIEW_CONFIG',schemaVersion:1,nonce,productId:'orbis',requestId:1,mode:'draft',config:{navigation:'mega',cardStyle:'glass'}});assert.equal(buildPreviewConfig(nonce,2,'published',{token:'never sent'}).config,null);for(const bad of [{token:'secret'},{navigation:'javascript:evil'},{css:'*{}'},{navigation:'fake'}])assert.throws(()=>buildPreviewConfig(nonce,1,'draft',bad));for(const bad of [0,1.5,NaN,-1,9007199254740992])assert.throws(()=>buildPreviewConfig(nonce,bad,'draft',{}));});
test('strict origin, exact window source, nonce, schema and exact envelope',()=>{assert.equal(readPreviewEvent(event(ready),frame,nonce,null),'ready');for(const origin of ['https://evil.invalid','https://orbis.anithix.com.evil.invalid','http://orbis.anithix.com','null','https://studio.anithix.com'])assert.equal(readPreviewEvent(event(ready,origin),frame,nonce,null),null);assert.equal(readPreviewEvent(event(ready,ORBIS_ORIGIN,other),frame,nonce,null),null);for(const d of [{...ready,nonce:'00000000000000000000000000000000'},{...ready,productId:'atom'},{...ready,schemaVersion:2},{...ready,token:'private'},{...ready,requestId:4},null,[]])assert.equal(readPreviewEvent(event(d),frame,nonce,null),null);});
test('only the exact pending positive request is acknowledged; stale/forged extras rejected',()=>{assert.equal(readPreviewEvent(event(ack),frame,nonce,4),'applied');for(const id of [1,3,5,null,0])assert.equal(readPreviewEvent(event(ack),frame,nonce,id),null);for(const d of [{...ack,requestId:-1},{...ack,requestId:4.5},{...ack,data:{auth:'bad'}},{...ack,nonce:nonce.replace('a','b')},{...ack,type:'ANITHIX_UI_PREVIEW_CONFIG'}])assert.equal(readPreviewEvent(event(d),frame,nonce,4),null);assert.equal(readPreviewEvent(event(ack),null,nonce,4),null)});

import {EXTENDED_POSITIONS_CAPABILITY,readExtendedPositionsCapability} from './orbis-bridge.mjs';
import {EXTENDED_POSITION_FIELDS} from '../ui-contract/ui-consumer.mjs';
test('new optional capability is a separate origin/source/nonce-bound exact ordered advertisement',()=>{
 const msg={type:EXTENDED_POSITIONS_CAPABILITY,schemaVersion:1,nonce,productId:'orbis',fields:[...EXTENDED_POSITION_FIELDS]};
 assert.equal(readExtendedPositionsCapability(event(msg),frame,nonce),true);
 for(const bad of [{...msg,fields:[...msg.fields].reverse()},{...msg,fields:msg.fields.slice(1)},{...msg,fields:[...msg.fields,'sidebarToggleOffset']},{...msg,fields:[...msg.fields.slice(0,-1),msg.fields[0]]},{...msg,fields:{...msg.fields}},{...msg,fields:new Array(5)},{...msg,fields:Object.assign([...msg.fields],{extra:true})},{...msg,nonce:'0'.repeat(32)},{...msg,schemaVersion:2},{...msg,productId:'atom'},{...msg,requestId:4},{...msg,token:'private'},null])assert.equal(readExtendedPositionsCapability(event(bad),frame,nonce),false);
 assert.equal(readExtendedPositionsCapability(event(msg,'https://evil.invalid'),frame,nonce),false);
 assert.equal(readExtendedPositionsCapability(event(msg,ORBIS_ORIGIN,other),frame,nonce),false);
 assert.equal(readExtendedPositionsCapability(event(msg),null,nonce),false);
 assert.equal(readExtendedPositionsCapability(event(msg),frame,'invalid'),false);
 assert.equal(readPreviewEvent(event(msg),frame,nonce,4),null);
 assert.equal(readPreviewEvent(event({...ready,fields:msg.fields}),frame,nonce,null),null);
 assert.equal(readPreviewEvent(event({...ack,fields:msg.fields}),frame,nonce,4),null);
 assert.equal(readExtendedPositionsCapability(event(ready),frame,nonce),false);
 assert.equal(readExtendedPositionsCapability(event(ack),frame,nonce),false);
 assert.deepEqual(buildPreviewConfig(nonce,3,'draft',{quickFindOffset:'16',calendarToolbarOffset:'24'}).config,{quickFindOffset:'16',calendarToolbarOffset:'24'});
});

import {ELEMENT_OVERRIDES_CAPABILITY,readElementOverridesCapability} from './orbis-bridge.mjs';
import {ELEMENT_OVERRIDE_REGISTRY_VERSION,ELEMENT_OVERRIDE_PROPERTIES} from '../ui-contract/element-overrides.mjs';
test('element capability exact registry, ordered properties, nonce, source and distinct envelope',()=>{
 const msg={type:ELEMENT_OVERRIDES_CAPABILITY,schemaVersion:1,nonce,productId:'orbis',registryVersion:ELEMENT_OVERRIDE_REGISTRY_VERSION,properties:[...ELEMENT_OVERRIDE_PROPERTIES]};
 assert(readElementOverridesCapability(event(msg),frame,nonce));
 for(const bad of [{...msg,registryVersion:'orbis-elements-v2'},{...msg,registryVersion:null},{...msg,properties:[...msg.properties].reverse()},{...msg,properties:msg.properties.slice(1)},{...msg,properties:[...msg.properties,'css']},{...msg,properties:msg.properties.map((p,i)=>i===1?msg.properties[0]:p)},{...msg,properties:{...msg.properties}},{...msg,properties:new Array(13)},{...msg,properties:Object.assign([...msg.properties],{extra:true})},{...msg,nonce:'0'.repeat(32)},{...msg,schemaVersion:2},{...msg,productId:'atom'},{...msg,requestId:4},{...msg,token:'private'},ready,ack,null])assert(!readElementOverridesCapability(event(bad),frame,nonce));
 assert(!readElementOverridesCapability(event(msg,'https://evil.invalid'),frame,nonce));assert(!readElementOverridesCapability(event(msg,ORBIS_ORIGIN,other),frame,nonce));assert(!readElementOverridesCapability(event(msg),null,nonce));assert(!readElementOverridesCapability(event(msg),frame,'wrong'));
 assert.equal(readPreviewEvent(event(msg),frame,nonce,4),null);
 assert.equal(readPreviewEvent(event({...ready,properties:msg.properties}),frame,nonce,null),null);
 assert.equal(readPreviewEvent(event({...ack,registryVersion:msg.registryVersion}),frame,nonce,4),null);
 assert.deepEqual(buildPreviewConfig(nonce,4,'draft',{elementOverrides:{radius:{'dashboard:desk-actions':'24'}}}).config,{elementOverrides:{radius:{'dashboard:desk-actions':'24'}}});
});
test('disconnect is separate exact origin and source-bound envelope',()=>{
 const disconnected={...ready,type:'ANITHIX_UI_PREVIEW_DISCONNECTED'};
 assert.equal(readPreviewEvent(event(disconnected),frame,nonce,null),'disconnected');
 for(const d of [{...disconnected,requestId:4},{...disconnected,nonce:'0'.repeat(32)},{...disconnected,productId:'atom'},{...disconnected,schemaVersion:2}])assert.equal(readPreviewEvent(event(d),frame,nonce,null),null);
 assert.equal(readPreviewEvent(event(disconnected,'https://evil.invalid'),frame,nonce,null),null);assert.equal(readPreviewEvent(event(disconnected,ORBIS_ORIGIN,other),frame,nonce,null),null);
});
