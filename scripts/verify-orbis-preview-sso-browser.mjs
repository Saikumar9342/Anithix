import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {chromium} from 'playwright';
const studio='https://studio.anithix.com',orbis='https://orbis.anithix.com',nonce='a'.repeat(32),linkId='b'.repeat(32),proofHash='c'.repeat(64),code='d'.repeat(42)+'A',ticket='e'.repeat(42)+'A',req='f'.repeat(32);
const source="import React,{useRef,useCallback,useState} from 'react';import {createRoot} from 'react-dom/client';import {OrbisSsoLinkControls} from './src/components/brand/OrbisSsoLinkControls';const owner={uid:'synthetic-owner',getIdToken:async()=> 'synthetic-studio-only'};function App(){const frame=useRef(null);const [epoch,setEpoch]=useState(0);const reload=useCallback(()=>setEpoch(x=>x+1),[]);return <div className='studio-halo'><OrbisSsoLinkControls owner={owner} frame={frame} nonce='"+nonce+"' onReload={reload}/><iframe key={epoch} ref={frame} src='"+orbis+"/synthetic-preview' title='Synthetic Orbis'/></div>}createRoot(document.getElementById('root')).render(<App/>);";
const bundle=await build({stdin:{contents:source,resolveDir:process.cwd(),loader:'tsx'},bundle:true,write:false,jsx:'automatic',platform:'browser',define:{'process.env.NEXT_PUBLIC_ANITHIX_ORBIS_PREVIEW_SSO_ENABLED':'"1"','process.env.NODE_ENV':'"production"'},tsconfig:'tsconfig.json'});
const browser=await chromium.launch({headless:true,channel:'chrome',args:['--no-first-run']});
try {
 const context=await browser.newContext();let state=null,actions=[];const errors=[];
 await context.route('**/*',async route=>{
  const url=new URL(route.request().url());if(url.origin===studio&&url.pathname==='/fixture')return route.fulfill({contentType:'text/html',body:'<!doctype html><div id="root"></div><script src="/fixture.js"></script>'});
  if(url.origin===studio&&url.pathname==='/fixture.js')return route.fulfill({contentType:'application/javascript',body:bundle.outputFiles[0].text});
  if(url.origin===studio&&url.pathname==='/api/preview-sso/v1/orbis'){
   assert.equal(route.request().headers().authorization,'Bearer synthetic-studio-only');const a=route.request().postDataJSON();actions.push(a);let reply;
   switch(a.operation){case 'status':reply={link:state};break;case 'start':assert.equal(a.confirm,true);state={state:'requested',linkId};reply={linkId,interactionCode:code,expiresAt:Math.floor(Date.now()/1000)+300};break;case 'confirm':assert.equal(a.proofHash,proofHash);assert.equal(a.confirm,true);state={state:'active',linkId};reply={link:state};break;case 'preview':assert.equal(a.challenge,proofHash);assert.equal(state.state,'active');reply={code:ticket,expiresAt:Math.floor(Date.now()/1000)+30};break;case 'revoke':assert.equal(a.confirm,true);state={state:'revoked',linkId};reply={link:state,productConfirmed:true};break;default:throw Error('unexpected operation');}
   return route.fulfill({json:reply});
  }
  if(url.origin===orbis&&url.pathname==='/synthetic-preview'){
   assert.equal(route.request().headers().authorization,undefined);
   const wire=JSON.stringify({schemaVersion:1,productId:'orbis',nonce,requestId:req,challenge:proofHash});
   return route.fulfill({contentType:'text/html',body:'<button id="wrong">Wrong nonce</button><button id="request">Request private preview</button><span id="status"></span><script>const wire='+wire+';document.querySelector("#wrong").onclick=()=>parent.postMessage({...wire,type:"ANITHIX_PREVIEW_SSO_CHALLENGE",nonce:"0".repeat(32)},"'+studio+'");document.querySelector("#request").onclick=()=>parent.postMessage({...wire,type:"ANITHIX_PREVIEW_SSO_CHALLENGE"},"'+studio+'");window.addEventListener("message",e=>{if(e.origin!=="'+studio+'"||e.source!==parent||e.data.code!=="'+ticket+'"||e.data.challenge!==wire.challenge)return;document.querySelector("#status").textContent="Confirmed";parent.postMessage({type:"ANITHIX_PREVIEW_SSO_RESULT",schemaVersion:1,productId:"orbis",nonce:wire.nonce,requestId:wire.requestId,state:"active"},"'+studio+'");});</script>'});
  }
  return route.abort();
 });
 const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));await page.goto(studio+'/fixture');await page.getByRole('button',{name:'Link Orbis'}).click();await page.getByRole('button',{name:'Start one-time account link'}).click();await page.getByLabel('One-time code').waitFor();assert.equal(await page.getByLabel('One-time code').inputValue(),code);
 const anchor=page.getByRole('link',{name:'Open Orbis account verification'});assert.equal(await anchor.getAttribute('href'),orbis+'/preview-link');assert.equal(await anchor.getAttribute('rel'),'noopener noreferrer');state={state:'approved',linkId,proofHash};await page.getByRole('button',{name:'Check link status'}).click();await page.getByRole('button',{name:'Confirm verified Orbis account'}).click();await page.getByText('Account linked. Waiting for Orbis preview confirmation.').waitFor();await page.getByRole('button',{name:'Close',exact:true}).click();
 const child=page.frameLocator('iframe');await child.getByRole('button',{name:'Wrong nonce'}).click();await page.waitForTimeout(150);assert.equal(actions.filter(a=>a.operation==='preview').length,0);
 await child.getByRole('button',{name:'Request private preview'}).click();await child.getByText('Confirmed').waitFor();await page.getByRole('button',{name:'Preview linked'}).click();assert.equal(actions.filter(a=>a.operation==='preview').length,1);await page.getByRole('button',{name:'Revoke preview access'}).click();await page.getByText('Orbis confirmed revocation.').waitFor();assert.equal(state.state,'revoked');assert.deepEqual(errors,[]);console.log('PASS actual Studio React SSO dialog: account link, verification, nonce, private exchange, acknowledgement, revoke');
 await context.close();
}finally{await browser.close()}
