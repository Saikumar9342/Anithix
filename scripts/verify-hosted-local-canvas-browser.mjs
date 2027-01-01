/** Clean synthetic HTTPS-origin browser fixture, never signs in to or loads the
 * real remote Studio. Tests browser Loopback Network Access denial and grant
 * plus browser same-origin isolation. Device adapter is a test fixture. */
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {deflateSync} from 'node:zlib';
import {createHostedCompanion,STUDIO_ORIGIN,FIXED_PORT,PRIVATE_PORT,PROTOCOL,PRIVATE_PROTOCOL} from './atom-hosted-local-canvas.mjs';
import {createAdbDevice} from './atom-native-canvas.mjs';
const path=process.env.ATOM_CANVAS_CHROME;
if(!path||process.env.ATOM_CANVAS_HOSTED_BROWSER_TEST!=='1')throw Error('Explicit synthetic browser test required');
function crc32(buf){let x=0xffffffff;for(const b of buf){x^=b;for(let i=0;i<8;i++)x=(x>>>1)^((x&1)?0xedb88320:0)}return (x^0xffffffff)>>>0}
function chunk(type,data){const t=Buffer.from(type),size=Buffer.alloc(4),crc=Buffer.alloc(4);size.writeUInt32BE(data.length);crc.writeUInt32BE(crc32(Buffer.concat([t,data])));return Buffer.concat([size,t,data,crc])}
const w=120,h=220,header=Buffer.alloc(13);header.writeUInt32BE(w);header.writeUInt32BE(h,4);header[8]=8;header[9]=2;
const rows=Buffer.alloc(h*(w*3+1));for(let y=0;y<h;y++){for(let x=0;x<w;x++){const i=y*(w*3+1)+1+x*3;rows[i]=30;rows[i+1]=90;rows[i+2]=150}}
const frame=Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',header),chunk('IDAT',deflateSync(rows)),chunk('IEND',Buffer.alloc(0))]);
let captured=0,inputs=0,privatePaused=false;
const actual=process.env.ATOM_CANVAS_ACTUAL_EMULATOR==='1';
const privateMode=process.env.ATOM_CANVAS_PRIVATE_FIXTURE==='1';if(actual&&privateMode)throw Error('Private mode uses a synthetic browser fixture only');
const port=privateMode?Number(process.env.ATOM_PRIVATE_FIXTURE_PORT||PRIVATE_PORT):FIXED_PORT,protocol=privateMode?PRIVATE_PROTOCOL:PROTOCOL,localOrigin='http://127.0.0.1:'+port;
const real=actual?createAdbDevice({adb:process.env.ATOM_CANVAS_EMULATOR_ADB,serial:'emulator-5570',adbPort:5048}):null;
const device={async verify(){if(real)await real.verify()},async frame(){if(privatePaused)throw Error('External Android activity');captured++;return real?real.frame():frame},async input(v){if(real)await real.input(v);inputs++},async applyDesign(v){if(real)await real.applyDesign(v)},async designStatus(){return real?real.designStatus():null}};
const bridge=createHostedCompanion({port,device,mode:privateMode?'private':'synthetic'});
await bridge.listen();
const browser=await chromium.launch({headless:true,executablePath:path,args:['--no-first-run']});
try{
 const context=await browser.newContext();
 // No network request to production: all hosted requests are intercepted.
 await context.route(STUDIO_ORIGIN+'/**',route=>route.fulfill({contentType:'text/html',body:
 '<!doctype html><html><body><h2>Synthetic HTTPS-origin QA (not deployed Studio)</h2><button id="connect">Connect synthetic frame</button><p id="state">idle</p><p id="message"></p><script>'+
 'const origin='+JSON.stringify(localOrigin)+';document.getElementById("connect").onclick=async()=>{try{const r=await fetch(origin+"/ready",{mode:"cors",targetAddressSpace:"loopback",credentials:"omit"});if(!r.ok)throw Error();await r.json();const f=document.createElement("iframe");f.src=origin+"/canvas";f.id="native";f.title="Synthetic local companion";f.sandbox="allow-scripts allow-same-origin";f.allow="loopback-network";f.width=900;f.height=700;document.body.appendChild(f);document.getElementById("state").textContent="ready"}catch{document.getElementById("state").textContent="blocked"}};'+
 'window.addEventListener("message",event=>{const f=document.getElementById("native");if(event.origin===origin&&event.source===f?.contentWindow&&event.data.protocol==='+JSON.stringify(protocol)+')document.getElementById("message").textContent=event.data.state});</script></body></html>'}));
 const page=await context.newPage();page.on('pageerror',e=>console.log('fixture page error',e.message));page.on('console',m=>{if(m.type()==='error')console.log('fixture console',m.text())});page.on('response',r=>{if(r.url().startsWith(localOrigin+'/'))console.log('fixture response',new URL(r.url()).pathname,r.status())});await page.goto(STUDIO_ORIGIN+'/synthetic-native-canvas-test');
 assert(await page.evaluate(()=>window.isSecureContext));
 const root=await browser.newBrowserCDPSession();
 const {browserContextIds}=await root.send('Target.getBrowserContexts');
 const browserContextId=browserContextIds[0];
 async function setPermission(setting){await root.send('Browser.setPermission',{permission:{name:'loopback-network'},setting,origin:STUDIO_ORIGIN,browserContextId})}
 // Only the disposable QA browser's permission state is set. In production,
 // the owner must explicitly allow the browser prompt; no permission bypass.
 await setPermission('denied');
 const denied=await page.evaluate(async()=>(await navigator.permissions.query({name:'loopback-network'})).state);
 assert.equal(denied,'denied');await page.getByRole('button',{name:'Connect synthetic frame'}).click();await page.getByText('blocked',{exact:true}).waitFor({timeout:10000});assert.equal(captured,0);console.log('PASS HTTPS synthetic origin: browser loopback permission denied, no frame');
 await setPermission('granted');
 const granted=await page.evaluate(async()=>(await navigator.permissions.query({name:'loopback-network'})).state);
 assert.equal(granted,'granted');await page.getByRole('button',{name:'Connect synthetic frame'}).click();await page.getByText('ready',{exact:true}).first().waitFor({timeout:10000});
 const embedded=page.frameLocator('#native');await embedded.getByLabel('One-time companion code').waitFor({timeout:15000});
 // The same-origin policy must prevent the hosted parent reading its DOM.
 assert(await page.evaluate(()=>{try{return !document.getElementById('native').contentWindow.document}catch{return true}}));
 await embedded.getByLabel('One-time companion code').fill(bridge.pairingCode);
 await embedded.getByRole('button',{name:'Pair dedicated emulator'}).click();
 try{await embedded.getByRole('img',{name:privateMode?'Live private Atom Android app':'Live synthetic Atom Android emulator'}).waitFor({timeout:15000});}catch(e){console.log('local fixture status',await embedded.locator('#status').textContent());throw e}
 await page.locator('#message').getByText('live',{exact:true}).waitFor({timeout:15000});
 assert(captured>0);assert(await page.evaluate(()=>{try{return !document.getElementById('native').contentWindow.document}catch{return true}}));
 // Parent can never use the sensitive endpoint directly or read its response.
 const parentDenied=await page.evaluate(async origin=>{try{const r=await fetch(origin+'/frame',{method:'POST',mode:'cors',targetAddressSpace:'loopback',headers:{'content-type':'application/json'},body:'{}'});return !r.ok}catch{return true}},localOrigin);
 assert(parentDenied);if(privateMode){assert(await embedded.locator('#geometryPanel').isHidden());privatePaused=true;await embedded.getByText('Continue in Android',{exact:true}).waitFor({timeout:15000}); const box=await embedded.locator('#waiting').boundingBox();assert(box&&box.height>350&&box.width>160);assert(await embedded.getByRole('img',{name:'Live private Atom Android app'}).isHidden());privatePaused=false;await embedded.getByRole('img',{name:'Live private Atom Android app'}).waitFor({timeout:15000});console.log('PASS private fixture: full phone hold, no sensitive frame, automatic resume and no synthetic controls')}
 if(actual){
  const nativeImage=embedded.getByRole('img',{name:privateMode?'Live private Atom Android app':'Live synthetic Atom Android emulator'});
  const dimensions=await nativeImage.evaluate(el=>[el.naturalWidth,el.naturalHeight]);
  assert.deepEqual(dimensions,[1080,1920]);
  await embedded.locator('#geometryPanel summary').click();
  const radius=embedded.getByRole('slider',{name:'Card radius'});await radius.focus();await radius.press('End');
  await embedded.getByRole('button',{name:'Apply to native preview'}).click();
  await embedded.getByText('Applied by actual native renderer. Local QA only.',{exact:true}).waitFor({timeout:20000});
  console.log('PASS actual dedicated Android native 1080x1920 renderer and exact geometry acknowledgment');
  const box=await nativeImage.boundingBox();assert(box&&box.width>100&&box.height>100);
  await page.mouse.move(box.x+box.width*.56,box.y+box.height*.71);await page.mouse.down();await page.mouse.move(box.x+box.width*.56,box.y+box.height*.36,{steps:8});await page.mouse.up();
  await page.waitForTimeout(2000);assert(inputs>=1);
  if(process.env.ATOM_CANVAS_HOSTED_SCREENSHOT)await page.screenshot({path:process.env.ATOM_CANVAS_HOSTED_SCREENSHOT,fullPage:true});
}else{
  await embedded.getByRole('button',{name:'Android back'}).click();await page.waitForTimeout(1000);assert(inputs>=1);
}
 await embedded.getByRole('button',{name:'Disconnect'}).click();await page.locator('#message').getByText('closed',{exact:true}).waitFor();
 console.log('PASS HTTPS synthetic origin: allowed loopback, iframe pairs, parent DOM/frame denied, bounded local input, explicit close');
 await context.close();
}finally{await browser.close();await new Promise(resolve=>bridge.server.close(resolve))}