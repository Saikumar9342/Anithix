import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {EXTENDED_POSITION_FIELDS} from '../src/lib/ui-contract/ui-consumer.mjs';
import {EXTENDED_POSITION_LAYERS} from '../src/lib/preview-contract/extended-positions.mjs';
import {EXTENDED_POSITIONS_CAPABILITY} from '../src/lib/preview-contract/orbis-bridge.mjs';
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
 const noNewFields=config=>assert(EXTENDED_POSITION_FIELDS.every(field=>!Object.hasOwn(config??{},field)),'Older preview adapter received a new position field');
 let revision=0;
 const pageInventory=async route=>{
  await send({...base,type:'ANITHIX_ORBIS_PAGE_LAYERS',page:route,revision:++revision,layers:LAYER_PAGES[route].layers.filter(layer=>!layer.id.startsWith('control-')).map(layer=>layer.id)});
  await editor.locator('.rl-page-chip strong').filter({hasText:LAYER_PAGES[route].title}).waitFor();
 };
 const selectGroup=async(route,id)=>{
  const before=await count('ANITHIX_ORBIS_LAYER_SELECT');
  const title=LAYER_PAGES[route].layers.find(layer=>layer.id===id).title;
  await editor.getByRole('button',{name:'Select '+title,exact:true}).click();
  const request=await nextMessage('ANITHIX_ORBIS_LAYER_SELECT',before);
  assert.equal(request.id,id);
  await editor.getByRole('region',{name:EXTENDED_POSITION_LAYERS[id].label+' placement'}).waitFor();
  await slider.waitFor();
  return request;
 };

 await openFrame();
 await send({...base,type:'ANITHIX_UI_PREVIEW_READY'});
 const initial=await nextMessage('ANITHIX_UI_PREVIEW_CONFIG');
 noNewFields(initial.config);
 // This valid advertisement arrives before the preview applies its first exact configuration.
 await send(capability());
 await ackConfig(initial.requestId);
 await pageInventory('dashboard');
 const quick=await selectGroup('dashboard','shell-quick-find');
 await page.locator('.rl-selection-status').filter({hasText:'Highlighted:'}).waitFor();
 assert.equal(quick.id,'shell-quick-find');
 assert(await slider.isDisabled(),'Pre-ACK capability activated the slider');
 assert((await messages()).filter(m=>m.type==='ANITHIX_UI_PREVIEW_CONFIG').every(m=>EXTENDED_POSITION_FIELDS.every(field=>!Object.hasOwn(m.config??{},field))));
 console.log('PASS legacy/early-capability adapter receives no new fields; placement disabled');

 await send({...capability(),nonce:'b'.repeat(32)});
 await send({...capability(),fields:[...EXTENDED_POSITION_FIELDS].reverse()});
 await send({...capability(),fields:EXTENDED_POSITION_FIELDS.slice(1)});
 await send({...capability(),unexpected:true});
 await page.evaluate(({data,orbisOrigin})=>window.dispatchEvent(new MessageEvent('message',{origin:orbisOrigin,source:window,data})),{data:capability(),orbisOrigin});
 await page.evaluate(data=>window.dispatchEvent(new MessageEvent('message',{origin:'https://evil.invalid',source:document.querySelector('.rl-preview-stage iframe').contentWindow,data})),capability());
 await page.waitForTimeout(150);
 assert(await slider.isDisabled(),'Malformed or foreign-source capability activated the slider');
 await send(capability());
 await waitEnabled(slider);
 console.log('PASS exact post-APPLIED capability enables mounted group; nonce/shape/order/source rejection');

 // The next selected group must remain disabled until its matching page/revision/request/ID acknowledgment.
 await frame.evaluate(()=>window.autoSelect=false);
 const pending=await selectGroup('dashboard','shell-new-draft');
 assert(await slider.isDisabled(),'Unacknowledged group can alter its position');
 await selectAck({...pending,requestId:pending.requestId+1});
 await page.waitForTimeout(100);
 assert(await slider.isDisabled(),'Wrong layer acknowledgment activated the placement field');
 await selectAck(pending);
 await waitEnabled(slider);
 await frame.evaluate(()=>window.autoSelect=true);
 console.log('PASS selected-group exact ACK required');

 const tests=[
  ['dashboard','shell-quick-find'],
  ['dashboard','shell-new-draft'],
  ['dashboard','desk-actions'],
  ['posts','actions'],
  ['calendar','calendar-toolbar']
 ];
 let route='dashboard';
 const expected={};
 for(const [pageId,id] of tests){
  if(route!==pageId){await pageInventory(pageId);route=pageId;}
  await selectGroup(pageId,id);
  await waitEnabled(slider);
  const meta=EXTENDED_POSITION_LAYERS[id];
  assert.equal(await slider.getAttribute('max'),String(meta.max));
  const before=await count('ANITHIX_UI_PREVIEW_CONFIG');
  await slider.focus();
  await slider.press('End');
  const changed=await nextMessage('ANITHIX_UI_PREVIEW_CONFIG',before);
  expected[meta.field]=String(meta.max);
  for(const field of EXTENDED_POSITION_FIELDS)assert.equal(changed.config[field],expected[field],field+' mismatch');
  assert(await save.isDisabled(),'Save enabled before fresh config acknowledgment');
  await ackConfig(changed.requestId-1);
  await ackConfig(changed.requestId+1);
  await page.waitForTimeout(100);
  assert(await save.isDisabled(),'Stale or wrong APPLIED enabled Save');
  await ackConfig(changed.requestId);
  await waitEnabled(save);
  await waitEnabled(slider);
  console.log('PASS bounded placement and fresh configuration ACK',meta.field,meta.max);
 }
 // The field remains visible but editing is disabled in the mobile-sized product preview.
 const beforeDevice=await count('ANITHIX_UI_PREVIEW_CONFIG');
 await editor.getByRole('button',{name:'mobile device',exact:true}).click();
 assert(await slider.isDisabled(),'Mobile preview allows desktop position edits');
 await page.waitForTimeout(120);
 assert.equal(await count('ANITHIX_UI_PREVIEW_CONFIG'),beforeDevice,'Device change mutated the saved draft');
 await editor.getByRole('button',{name:'desktop device',exact:true}).click();
 await waitEnabled(slider);
 console.log('PASS desktop-only position editing and mobile fallback disclosure');

 await save.click();
 await editor.getByText('Simulation draft saved for this session.',{exact:true}).waitFor();
 await review.click();
 await page.getByRole('button',{name:'Confirm',exact:true}).click();
 await editor.getByText('Simulation revision 1 created.',{exact:true}).waitFor();
 console.log('PASS reviewed shared draft simulation publication');

 // Reconnecting creates a fresh adapter session. An old adapter must never receive any of the five stored fields.
 const oldNonce=base.nonce;
 await editor.getByRole('button',{name:'Reconnect',exact:true}).click();
 await page.waitForFunction(old=>Array.from(document.querySelectorAll('iframe')).some(el=>el.offsetParent&&new URL(el.src).searchParams.get('nonce')!==old),oldNonce);
 await openFrame();
 assert.notEqual(base.nonce,oldNonce);
 await send({...base,type:'ANITHIX_UI_PREVIEW_READY'});
 const downgraded=await nextMessage('ANITHIX_UI_PREVIEW_CONFIG');
 noNewFields(downgraded.config);
 await ackConfig(downgraded.requestId);
 await page.waitForTimeout(150);
 assert(await save.isDisabled(),'A legacy reconnect acknowledged only truncated settings but allowed saving the full draft');
 assert.deepEqual(errors,[]);
 console.log('PASS reconnect resets negotiation and strips unsupported saved fields; write gate remains disabled',{interceptedSynthetic:intercepted,blocked,pageErrors:errors.length});
 await context.close();
}finally{await browser.close()}
