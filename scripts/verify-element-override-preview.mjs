import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {EXTENDED_POSITION_FIELDS,ELEMENT_OVERRIDE_PROPERTIES,ELEMENT_OVERRIDE_ENUMS,ELEMENT_OVERRIDE_REGISTRY_VERSION} from '../src/lib/ui-contract/ui-consumer.mjs';
import {EXTENDED_POSITIONS_CAPABILITY,ELEMENT_OVERRIDES_CAPABILITY} from '../src/lib/preview-contract/orbis-bridge.mjs';
import {LAYER_PAGES} from '../src/lib/preview-contract/page-layers.mjs';

const target=new URL(process.env.STUDIO_PREVIEW_ORIGIN||'http://127.0.0.1:4267');
assert(['127.0.0.1','localhost'].includes(target.hostname)&&target.protocol==='http:','Only run against a loopback mock preview');
const origin=target.origin,orbisOrigin='https://orbis.anithix.com';
const fixtureHtml='<!doctype html><meta charset="utf-8"><title>Isolated Orbis fixture</title><h1>Synthetic preview — no production data</h1><script>window.messages=[];window.autoConfig=false;window.autoSelect=true;window.addEventListener("message",e=>{if(e.origin!=='+JSON.stringify(origin)+')return;const d=e.data;messages.push(d);let type=d.type==="ANITHIX_UI_PREVIEW_CONFIG"&&window.autoConfig?"ANITHIX_UI_PREVIEW_APPLIED":d.type==="ANITHIX_REAL_LAYOUT_CONFIG"?"ANITHIX_REAL_LAYOUT_APPLIED":d.type==="ANITHIX_ORBIS_LAYER_SELECT"&&window.autoSelect?"ANITHIX_ORBIS_LAYER_SELECTED":"";if(!type)return;const reply={type,schemaVersion:1,nonce:d.nonce,productId:"orbis",requestId:d.requestId};if(type.endsWith("LAYER_SELECTED"))Object.assign(reply,{page:d.page,revision:d.revision,id:d.id});parent.postMessage(reply,e.origin)});</script>';
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,headless:true});
try{
 const context=await browser.newContext({viewport:{width:1600,height:950},reducedMotion:'reduce'});
 const page=await context.newPage(),errors=[];
 let intercepted=0,blocked=0;
 page.on('pageerror',e=>errors.push(e.message));
 await context.route('**/*',route=>{
  const url=new URL(route.request().url());
  if(url.origin===origin)return route.continue();
  if(url.origin===orbisOrigin&&url.pathname==='/studio-preview'){
   intercepted++;
   return route.fulfill({status:200,contentType:'text/html',body:fixtureHtml});
  }
  blocked++;
  return route.abort();
 });
 const editor=page.getByRole('region',{name:'Real Orbis layout editor'}),save=editor.getByRole('button',{name:'Save draft',exact:true}),review=editor.getByRole('button',{name:'Review & publish',exact:true}),slider=editor.locator('#extended-position');
 await page.goto(origin+'/admin/ui?tab=canvas&product=orbis&mode=arrange');
 await editor.waitFor({state:'visible',timeout:30000});
 let frame,base;
 const openFrame=async()=>{
  const locator=page.locator('iframe:visible');
  await locator.waitFor({state:'visible',timeout:30000});
  frame=await(await locator.elementHandle()).contentFrame();
  await frame.waitForFunction(()=>Array.isArray(window.messages));
  base={schemaVersion:1,nonce:new URL(frame.url()).searchParams.get('nonce'),productId:'orbis'};
 };
 const send=async data=>frame.evaluate(({data,origin})=>parent.postMessage(data,origin),{data,origin});
 const messages=()=>frame.evaluate(()=>window.messages);
 const nextMessage=async(type,previous=0)=>{
  await frame.waitForFunction(({type,previous})=>window.messages.filter(m=>m.type===type).length>previous,{type,previous});
  return (await messages()).filter(m=>m.type===type).at(-1);
 };
 const count=async type=>(await messages()).filter(m=>m.type===type).length;
 const capability=()=>({...base,type:EXTENDED_POSITIONS_CAPABILITY,fields:[...EXTENDED_POSITION_FIELDS]});
 const ackConfig=async requestId=>send({...base,type:'ANITHIX_UI_PREVIEW_APPLIED',requestId});
 const selectAck=async m=>send({...base,type:'ANITHIX_ORBIS_LAYER_SELECTED',requestId:m.requestId,page:m.page,revision:m.revision,id:m.id});
 const waitEnabled=async locator=>{await locator.waitFor({state:'visible'});await page.waitForFunction(el=>!el.disabled,await locator.elementHandle());};
 const noNewFields=config=>assert(EXTENDED_POSITION_FIELDS.every(field=>!Object.hasOwn(config??{},field))&&!Object.hasOwn(config??{},'elementOverrides'),'Older preview adapter received a new extension field');
 let revision=0;
 const pageInventory=async route=>{
  await send({...base,type:'ANITHIX_ORBIS_PAGE_LAYERS',page:route,revision:++revision,layers:LAYER_PAGES[route].layers.filter(layer=>!layer.id.startsWith('control-')).map(layer=>layer.id)});
  await editor.locator('.rl-page-chip strong').filter({hasText:LAYER_PAGES[route].title}).waitFor();
 };
 const inspector=editor.getByRole('region',{name:'Selected layer overrides'}),field=label=>inspector.getByRole('combobox',{name:label,exact:true});
 const fields={offsetX:'Horizontal offset',offsetY:'Vertical offset',paddingX:'Horizontal padding',paddingY:'Vertical padding',gap:'Item gap',radius:'Corner radius',fontSize:'Font size',fontWeight:'Font weight',minHeight:'Minimum height',maxWidth:'Maximum width',iconSize:'Icon size',borderWidth:'Border width',surface:'Surface color'};
 const elemCapability=()=>({...base,type:ELEMENT_OVERRIDES_CAPABILITY,registryVersion:ELEMENT_OVERRIDE_REGISTRY_VERSION,properties:[...ELEMENT_OVERRIDE_PROPERTIES]});
 const selectGroup=async(route,id)=>{
  const before=await count('ANITHIX_ORBIS_LAYER_SELECT');
  const title=LAYER_PAGES[route].layers.find(layer=>layer.id===id).title;
  await editor.getByRole('button',{name:'Select '+title,exact:true}).click();
  const request=await nextMessage('ANITHIX_ORBIS_LAYER_SELECT',before);
  assert.equal(request.id,id);
  await inspector.waitFor();
  const details=inspector.locator('details');
  if(!await details.getAttribute('open')&&!await details.evaluate(el=>el.open))await details.locator('summary').click();
  return request;
 };
 const choose=async(property,value)=>{
  await waitEnabled(field(fields[property]));
  await field(fields[property]).click();
  const option=value===''?'App default (reset)':property==='surface'?value[0].toUpperCase()+value.slice(1):property==='fontWeight'?value:value+' px';
  await page.getByRole('option',{name:option,exact:true}).click();
 };
 await openFrame();
 await send({...base,type:'ANITHIX_UI_PREVIEW_READY'});
 const initial=await nextMessage('ANITHIX_UI_PREVIEW_CONFIG');
 noNewFields(initial.config);
 await send(elemCapability());await send(capability());
 await ackConfig(initial.requestId);
 await pageInventory('dashboard');
 await selectGroup('dashboard','desk-actions');
 await editor.locator('.rl-selection-status').filter({hasText:'Highlighted:'}).waitFor();
 assert(await field('Corner radius').isDisabled(),'Pre-ACK element capability enabled editing');
 for(const bad of [{...elemCapability(),nonce:'b'.repeat(32)},{...elemCapability(),registryVersion:'orbis-elements-v2'},{...elemCapability(),properties:[...ELEMENT_OVERRIDE_PROPERTIES].reverse()},{...elemCapability(),properties:ELEMENT_OVERRIDE_PROPERTIES.slice(1)},{...elemCapability(),unexpected:true}])await send(bad);
 await page.evaluate(({data,orbisOrigin})=>window.dispatchEvent(new MessageEvent('message',{origin:orbisOrigin,source:window,data})),{data:elemCapability(),orbisOrigin});
 await page.evaluate(data=>window.dispatchEvent(new MessageEvent('message',{origin:'https://evil.invalid',source:document.querySelector('.rl-preview-stage iframe').contentWindow,data})),elemCapability());
 await page.waitForTimeout(150);
 assert(await field('Corner radius').isDisabled(),'Malformed/foreign capability enabled element editing');
 await send(elemCapability());await send(capability());
 await waitEnabled(field('Corner radius'));
 console.log('PASS legacy and pre-ACK/malformed capability rejected; exact capability negotiated');
 // A fresh selected layer and exact group acknowledgement must precede a draft change.
 await frame.evaluate(()=>window.autoSelect=false);
 const selection=await selectGroup('dashboard','shell-quick-find');
 assert(await field('Corner radius').isDisabled(),'Without selected layer acknowledgment field editable');
 await selectAck({...selection,requestId:selection.requestId+1});await page.waitForTimeout(100);
 assert(await field('Corner radius').isDisabled(),'Wrong layer ACK enabled edit');
 await selectAck(selection);await waitEnabled(field('Corner radius'));
 await frame.evaluate(()=>window.autoSelect=true);
 await selectGroup('dashboard','desk-actions');
 await waitEnabled(field('Corner radius'));
 console.log('PASS selected layer exact request/page/revision/id required');
 const layer='dashboard:desk-actions',expected={};
 for(const property of ELEMENT_OVERRIDE_PROPERTIES){
  const value=ELEMENT_OVERRIDE_ENUMS[property].at(-1),before=await count('ANITHIX_UI_PREVIEW_CONFIG');
  await choose(property,value);
  const changed=await nextMessage('ANITHIX_UI_PREVIEW_CONFIG',before);
  expected[property]={[layer]:value};
  assert.deepEqual(changed.config.elementOverrides,expected);
  assert(await save.isDisabled(),'Save enabled before exact APPLIED for '+property);
  await ackConfig(changed.requestId-1);await ackConfig(changed.requestId+1);await page.waitForTimeout(80);
  assert(await save.isDisabled(),'Wrong current request enabled Save');
  await ackConfig(changed.requestId);await waitEnabled(save);await waitEnabled(field(fields[property]));
  console.log('PASS selected registered override and fresh ACK',property,value);
 }
 // Removing one property preserves the others and resets to the genuine base app default.
 let before=await count('ANITHIX_UI_PREVIEW_CONFIG');
 await choose('radius','');delete expected.radius;
 let changed=await nextMessage('ANITHIX_UI_PREVIEW_CONFIG',before);
 assert.deepEqual(changed.config.elementOverrides,expected);
 await ackConfig(changed.requestId);await waitEnabled(save);
 // Legacy extended position and generalized element overrides can coexist independently.
 await waitEnabled(slider);before=await count('ANITHIX_UI_PREVIEW_CONFIG');await slider.focus();await slider.press('End');
 changed=await nextMessage('ANITHIX_UI_PREVIEW_CONFIG',before);
 assert.equal(changed.config.deskActionsOffset,'24');assert.deepEqual(changed.config.elementOverrides,expected);
 await ackConfig(changed.requestId);await waitEnabled(save);
 await editor.getByRole('button',{name:'mobile device',exact:true}).click();
 assert(await field('Corner radius').isDisabled(),'Mobile view allows a desktop override');
 await editor.getByRole('button',{name:'desktop device',exact:true}).click();await waitEnabled(field('Corner radius'));
 await save.click();await editor.getByText('Simulation draft saved for this session.',{exact:true}).waitFor();
 await review.click();await page.getByRole('button',{name:'Confirm',exact:true}).click();
 await editor.getByText('Simulation revision 1 created.',{exact:true}).waitFor();
 console.log('PASS reset preserves other overrides, old position extension, mobile disable, save & review');
 // A fresh old adapter gets the base document only; truncated acknowledgment cannot save.
 const oldNonce=base.nonce;
 await editor.getByRole('button',{name:'Reconnect',exact:true}).click();
 await page.waitForFunction(old=>Array.from(document.querySelectorAll('iframe')).some(el=>el.offsetParent&&new URL(el.src).searchParams.get('nonce')!==old),oldNonce);
 await openFrame();assert.notEqual(base.nonce,oldNonce);
 await send({...base,type:'ANITHIX_UI_PREVIEW_READY'});
 const downgraded=await nextMessage('ANITHIX_UI_PREVIEW_CONFIG');
 noNewFields(downgraded.config);await ackConfig(downgraded.requestId);await pageInventory('dashboard');await page.waitForTimeout(150);
 assert(await save.isDisabled(),'Legacy truncated acknowledgement enabled Save');
 // Two consecutive ads after the same exact base ACK must both negotiate even while the first
 // triggers a resend. A partial intermediate configuration ACK does not unlock the full draft.
 before=await count('ANITHIX_UI_PREVIEW_CONFIG');
 await send(capability());await send(elemCapability());
 const complete=await nextMessage('ANITHIX_UI_PREVIEW_CONFIG',before+1);
 assert.deepEqual(complete.config.elementOverrides,expected);assert.equal(complete.config.deskActionsOffset,'24');
 await ackConfig(complete.requestId-1);await page.waitForTimeout(120);assert(await save.isDisabled(),'Partial ACK unlocked final draft');
 await ackConfig(complete.requestId);await waitEnabled(save);
 console.log('PASS legacy stripping and dual post-ACK capabilities; only final exact ACK unlocks');
 await send({...base,type:'ANITHIX_UI_PREVIEW_DISCONNECTED'});
 await page.locator('.real-preview-status.timeout:visible').waitFor();
 assert(await save.isDisabled());await send(elemCapability());await send(capability());await page.waitForTimeout(120);
 assert(await save.isDisabled(),'A stale advertisement reactivated disconnected session');
 assert.deepEqual(errors,[]);assert.equal(blocked,0);
 console.log('PASS exact auth disconnect resets capability and write gate',{interceptedSynthetic:intercepted,blocked,pageErrors:errors.length});
 await context.close();
}finally{await browser.close()}