/** Browser-level synthetic fixture; no real Studio, account or ADB access. */
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {deflateSync} from 'node:zlib';
import {createHostedCompanion,STUDIO_ORIGIN} from './atom-hosted-local-canvas.mjs';
import {atomMirrorConfig,pickAtomMirrorGeometry} from '../src/lib/preview-contract/atom-draft-mirror.mjs';
import {NATIVE_DEFAULT_PRODUCTS,nativeGeometryValues} from '../src/lib/design-contract/native-consumer.mjs';
if(process.env.ATOM_MIRROR_BROWSER_TEST!=='1')throw Error('Explicit synthetic test required');
const port=18786,local='http://127.0.0.1:'+port;
function crc32(buf){let x=0xffffffff;for(const b of buf){x^=b;for(let i=0;i<8;i++)x=(x>>>1)^((x&1)?0xedb88320:0)}return (x^0xffffffff)>>>0}
function chunk(type,data){const t=Buffer.from(type),size=Buffer.alloc(4),crc=Buffer.alloc(4);size.writeUInt32BE(data.length);crc.writeUInt32BE(crc32(Buffer.concat([t,data])));return Buffer.concat([size,t,data,crc])}
const w=120,h=220,header=Buffer.alloc(13);header.writeUInt32BE(w);header.writeUInt32BE(h,4);header[8]=8;header[9]=2;
const rows=Buffer.alloc(h*(w*3+1));const png=Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',header),chunk('IDAT',deflateSync(rows)),chunk('IEND',Buffer.alloc(0))]);
let drafts=[],lastRevision=null;
const bridge=createHostedCompanion({port,device:{async verify(){},async frame(){return png},async input(){},async applyDesign(snapshot){drafts.push(snapshot);lastRevision=snapshot.revision},async designStatus(){return lastRevision}}});
await bridge.listen();const browser=await chromium.launch({headless:true,channel:'chrome',args:['--no-first-run']});
try{
 const context=await browser.newContext();await context.route(STUDIO_ORIGIN+'/**',route=>route.fulfill({contentType:'text/html',body:`<!doctype html><html><body><button id="connect">Connect</button><iframe id="native" title="Synthetic native local frame" width="800" height="850" sandbox="allow-scripts allow-same-origin" allow="loopback-network"></iframe><script>const origin=${JSON.stringify(local)};window.messages=[];document.querySelector('#connect').onclick=()=>{document.querySelector('#native').src=origin+'/canvas'};window.addEventListener('message',e=>{if(e.origin===origin&&e.source===document.querySelector('#native').contentWindow)window.messages.push(e.data)});</script></body></html>`}));
 const page=await context.newPage();await page.goto(STUDIO_ORIGIN+'/synthetic-draft-mirror-test');const root=await browser.newBrowserCDPSession();const {browserContextIds}=await root.send('Target.getBrowserContexts');await root.send('Browser.setPermission',{permission:{name:'loopback-network'},setting:'granted',origin:STUDIO_ORIGIN,browserContextId:browserContextIds[0]});
 await page.getByRole('button',{name:'Connect'}).click();const child=page.frameLocator('#native');await child.getByLabel('One-time companion code').fill(bridge.pairingCode);await child.getByRole('button',{name:'Pair dedicated emulator'}).click();await child.getByRole('img',{name:'Live synthetic Atom Android emulator'}).waitFor();
 const send=data=>page.evaluate(({data,local})=>document.getElementById('native').contentWindow.postMessage(data,local),{data,local});
 const geometry=pickAtomMirrorGeometry(nativeGeometryValues(NATIVE_DEFAULT_PRODUCTS.atom));await send(atomMirrorConfig('a'.repeat(32),1,geometry));await page.waitForTimeout(300);assert.equal(drafts.length,0);
 await child.locator('#geometryPanel summary').click();await child.getByRole('button',{name:'Mirror six Studio draft controls'}).click();await page.waitForFunction(()=>window.messages.some(x=>x.type==='ATOM_DRAFT_MIRROR_READY'&&x.nonce));const nonce=await page.evaluate(()=>window.messages.find(x=>x.type==='ATOM_DRAFT_MIRROR_READY'&&x.nonce).nonce);
 await send({...atomMirrorConfig(nonce,1,geometry),geometry:{...geometry,private:'no'}});await page.waitForTimeout(300);assert.equal(drafts.length,0);
 await send(atomMirrorConfig(nonce,1,{...geometry,cardRadiusPx:32}));await page.waitForFunction(()=>window.messages.some(x=>x.type==='ATOM_DRAFT_MIRROR_RESULT'&&x.requestId===1&&x.applied===true));assert.equal(drafts.length,1);assert.equal(drafts[0].products.atom.geometry.cardRadiusPx,32);
 await send(atomMirrorConfig(nonce,2,{...geometry,cardRadiusPx:35}));await send(atomMirrorConfig(nonce,3,{...geometry,cardRadiusPx:40}));await page.waitForFunction(()=>window.messages.some(x=>x.type==='ATOM_DRAFT_MIRROR_RESULT'&&x.requestId===3&&x.applied===true));assert.equal(drafts.at(-1).products.atom.geometry.cardRadiusPx,40);assert(drafts.length<=3);
 await child.getByRole('button',{name:'Stop Studio draft mirror'}).click();const count=drafts.length;await send(atomMirrorConfig(nonce,4,geometry));await page.waitForTimeout(500);assert.equal(drafts.length,count);assert(await page.evaluate(()=>{try{return !document.querySelector('#native').contentWindow.document}catch{return true}}));
 await child.getByRole('button',{name:'Disconnect'}).click();await context.close();console.log('PASS actual browser frame: local consent, exact bounded config, coalesced latest draft, native acknowledgement protocol, stop consent, parent DOM isolation (synthetic device fixture only).');
}finally{await browser.close();await new Promise(resolve=>bridge.server.close(resolve));}