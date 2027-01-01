import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:net';
import {createHostedCompanion,STUDIO_ORIGIN,PROTOCOL,PRIVATE_PROTOCOL} from '../../../scripts/atom-hosted-local-canvas.mjs';

async function freePort(){const probe=createServer();await new Promise(resolve=>probe.listen(0,'127.0.0.1',resolve));const port=probe.address().port;await new Promise(resolve=>probe.close(resolve));return port}
const code='ab'.repeat(24);
const png=Buffer.alloc(33);Buffer.from([137,80,78,71,13,10,26,10]).copy(png);png.writeUInt32BE(13,8);png.write('IHDR',12,'ascii');png.writeUInt32BE(390,16);png.writeUInt32BE(844,20);
test('hosted origin can see only readiness, while frame secrets and native actions remain local',async()=>{
 let captures=0,inputs=0;
 const port=await freePort(),bridge=createHostedCompanion({port,pairingCode:code,device:{async verify(){},async frame(){captures++;return png},async input(){inputs++},async applyDesign(){},async designStatus(){return null}}});
 await bridge.listen();const base=bridge.localOrigin;
 const get=(path,origin)=>fetch(base+path,{headers:origin?{Origin:origin}:{}});
 const post=(path,data,origin,token)=>fetch(base+path,{method:'POST',headers:{Origin:origin,'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:JSON.stringify(data)});
 try{
  const ready=await get('/ready',STUDIO_ORIGIN);assert.equal(ready.status,200);
  assert.equal(ready.headers.get('access-control-allow-origin'),STUDIO_ORIGIN);
  assert.deepEqual(await ready.json(),{protocol:PROTOCOL,frameOrigin:base});
  for(const origin of ['https://evil.test','https://studio.anithix.com.evil.test',undefined])assert.equal((await get('/ready',origin)).status,403);
  const frame=await get('/canvas',STUDIO_ORIGIN);assert.equal(frame.status,200);assert.equal(frame.headers.get('access-control-allow-origin'),null);
  assert.match(frame.headers.get('content-security-policy'),/frame-ancestors https:\/\/studio\.anithix\.com;/);
  assert.match(frame.headers.get('content-security-policy'),/connect-src 'self'/);
  assert(!((await frame.text()).includes(code)));
  for(const route of ['/pair','/frame','/input','/draft','/draft-status','/close'])assert.equal((await post(route,{code},STUDIO_ORIGIN)).status,403);
  const paired=await post('/pair',{code},base);assert.equal(paired.status,200);const {token}=await paired.json();
  // Even a known token cannot authorize a hosted parent request.
  for(const route of ['/frame','/input','/draft','/close'])assert.equal((await post(route,{},STUDIO_ORIGIN,token)).status,403);
  const real=await post('/frame',{},base,token);assert.equal(real.status,200);assert.equal(real.headers.get('content-type'),'image/png');assert.deepEqual(Buffer.from(await real.arrayBuffer()),png);assert.equal(captures,1);
  assert.equal((await post('/input',{kind:'tap',x:5,y:5},base,token)).status,200);assert.equal(inputs,1);
  assert.equal((await post('/close',{},base,token)).status,200);assert.equal((await post('/frame',{},base,token)).status,401);
 }finally{await new Promise(resolve=>bridge.server.close(resolve))}
});

test('private account mode has a distinct protocol, exact production package, local frames only and no draft capability',async()=>{
 let captures=0,inputs=0,drafts=0;
 const port=await freePort();
 const bridge=createHostedCompanion({port,mode:'private',pairingCode:code,device:{async verify(){},async frame(){captures++;return png},async input(){inputs++},async applyDesign(){drafts++},async designStatus(){drafts++;return 1}}});
 await bridge.listen();const base=bridge.localOrigin;
 const post=(path,data,origin,token)=>fetch(base+path,{method:'POST',headers:{Origin:origin,'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:JSON.stringify(data)});
 try{
  const ready=await fetch(base+'/ready',{headers:{Origin:STUDIO_ORIGIN}});
  assert.deepEqual(await ready.json(),{protocol:PRIVATE_PROTOCOL,frameOrigin:base});
  const frame=await fetch(base+'/canvas',{headers:{Origin:STUDIO_ORIGIN}});
  assert.equal(frame.headers.get('access-control-allow-origin'),null);
  assert.match(frame.headers.get('content-security-policy'),/connect-src 'self'/);
  assert.match(await frame.text(),/data-mode="private"/);
  const paired=await post('/pair',{code},base);assert.equal(paired.status,200);const result=await paired.json();
  assert.equal(result.package,'com.finsol.portfolio_mobile');const token=result.token;
  for(const route of ['/frame','/input','/draft','/draft-status','/close'])assert.equal((await post(route,{},STUDIO_ORIGIN,token)).status,403);
  for(const route of ['/draft','/draft-status'])assert.equal((await post(route,{},base,token)).status,403);
  assert.equal(drafts,0);
  assert.equal((await post('/frame',{},base,token)).status,200);assert.equal(captures,1);
  assert.equal((await post('/input',{kind:'tap',x:5,y:5},base,token)).status,200);assert.equal(inputs,1);
  assert.equal((await post('/input',{kind:'text',text:'password'},base,token)).status,409);
  assert.equal((await post('/close',{},base,token)).status,200);
  assert.equal((await post('/frame',{},base,token)).status,401);
 }finally{await new Promise(resolve=>bridge.server.close(resolve))}
});

test('active private authentication hold can resume but cannot extend absolute expiry',async()=>{
 let now=1000,paused=false;
 const port=await freePort(),bridge=createHostedCompanion({port,mode:'private',pairingCode:code,now:()=>now,device:{async verify(){},async frame(){if(paused)throw Error('external Google activity');return png},async input(){throw Error('not used')},async applyDesign(){throw Error('not used')},async designStatus(){return null}}});
 await bridge.listen();const base=bridge.localOrigin;
 const post=(path,data,token)=>fetch(base+path,{method:'POST',headers:{Origin:base,'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:JSON.stringify(data)});
 try{
  const r=await post('/pair',{code});const {token}=await r.json();assert.equal(r.status,200);
  assert.equal((await post('/frame',{},token)).status,200);paused=true;
  for(let i=0;i<10;i++){now+=60000;assert.equal((await post('/frame',{},token)).status,409);}
  paused=false;now+=1000;assert.equal((await post('/frame',{},token)).status,200);
  paused=true;for(let i=0;i<9;i++){now+=60000;assert.equal((await post('/frame',{},token)).status,409);}
  now+=61000;assert.equal((await post('/frame',{},token)).status,401);
 }finally{await new Promise(resolve=>bridge.server.close(resolve))}
});
