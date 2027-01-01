import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createBridge,createAdbDevice,frameSize,validateInput,validateStudioOrigin,buildNativeDraft} from '../../../scripts/atom-native-canvas.mjs';
const code='ab'.repeat(24),origin='http://127.0.0.1:3000';
function fixtureFrame(){
 const frame=Buffer.alloc(33);Buffer.from([137,80,78,71,13,10,26,10]).copy(frame);frame.writeUInt32BE(13,8);frame.write('IHDR',12,'ascii');frame.writeUInt32BE(390,16);frame.writeUInt32BE(844,20);return frame;
}
test('native bridge accepts only fixed emulator, local Studio origin, bounded inputs and native image metadata',()=>{
 assert.throws(()=>createAdbDevice({adb:'adb.exe',serial:'emulator-5554'}));
 assert.throws(()=>createAdbDevice({adb:process.execPath,serial:'MVEUUGBEV8O7QKHY'}));
 for(const bad of ['https://studio.anithix.com','http://localhost:3000/path','http://127.0.0.1:3000?x=1','http://192.168.1.1:3000','http://localhost','http://evil.test:3000','http://localhost.evil.test:3000'])assert.throws(()=>validateStudioOrigin(bad));
 assert.equal(validateStudioOrigin(origin),origin);
 assert.deepEqual(frameSize(fixtureFrame()),{width:390,height:844});
 assert.throws(()=>frameSize(Buffer.alloc(20)));
 assert.deepEqual(validateInput({kind:'tap',x:0,y:843},{width:390,height:844}),{kind:'tap',x:0,y:843});
 for(const bad of [{kind:'shell',cmd:'ls'},{kind:'tap',x:390,y:1},{kind:'tap',x:0,y:0,cmd:'ls'},{kind:'swipe',x:0,y:0,endX:1,endY:1,ms:9999}])assert.throws(()=>validateInput(bad,{width:390,height:844}));
});
test('real HTTP loopback pairing: rejects other origins and unpaired requests; only current session can frame/input; close revokes',async()=>{
 let clock=Date.now(),verified=0,captures=0,inputs=[],ready=true;
 const bridge=createBridge({studioOrigin:origin,pairingCode:code,now:()=>clock,device:{async verify(){verified++;if(!ready)throw Error()},async frame(){if(!ready)throw Error();captures++;return fixtureFrame()},async input(v){inputs.push(v)}}});
 const addr=await bridge.listen(0);const base='http://127.0.0.1:'+addr.port;
 const req=(path,data={},token,requestOrigin=origin)=>fetch(base+path,{method:'POST',headers:{Origin:requestOrigin,'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:JSON.stringify(data)});
 try{
  assert.equal((await req('/pair',{code},undefined,'https://evil.test')).status,403);
  assert.equal((await req('/frame')).status,401);
  assert.equal((await req('/pair',{code:'x'})).status,401);
  ready=false;assert.equal((await req('/pair',{code})).status,409);ready=true;
  const paired=await req('/pair',{code});assert.equal(paired.status,200);assert.equal(paired.headers.get('access-control-allow-origin'),origin);assert.equal(paired.headers.get('cache-control'),'no-store');
  const {token,type}=await paired.json();assert.equal(type,'android-native');assert.match(token,/^[a-f0-9]{64}$/);
  assert.equal((await req('/pair',{code})).status,401);assert.equal(verified,2);
  assert.equal((await req('/input',{kind:'back'},token)).status,409);
  assert.equal((await req('/frame',{},'wrong')).status,401);
  const frame=await req('/frame',{},token);assert.equal(frame.status,200);assert.equal(frame.headers.get('content-type'),'image/png');assert.equal(frame.headers.get('x-frame-width'),'390');assert.deepEqual(Buffer.from(await frame.arrayBuffer()),fixtureFrame());
  assert.equal((await req('/frame',{},token)).status,429);assert.equal(captures,1);
  assert.equal((await req('/input',{kind:'shell',cmd:'am start'},token)).status,409);assert.equal(inputs.length,0);
  clock+=500;assert.equal((await req('/frame',{},token)).status,200);
  assert.equal((await req('/input',{kind:'swipe',x:100,y:200,endX:100,endY:600,ms:300},token)).status,200);assert.equal(inputs[0].kind,'swipe');
  clock+=500;ready=false;assert.equal((await req('/frame',{},token)).status,409);
  assert.equal((await req('/input',{kind:'back'},token)).status,409);assert.equal(inputs.length,1);
  assert.equal((await req('/close',{},token)).status,200);assert.equal((await req('/frame',{},token)).status,401);
 }finally{await new Promise(resolve=>bridge.server.close(resolve));}
});
test('inactivity expiry prevents capture and pairing code expiry is enforced',async()=>{
 let clock=Date.now(),captures=0;
 const bridge=createBridge({studioOrigin:origin,pairingCode:code,now:()=>clock,device:{async verify(){},async frame(){captures++;return fixtureFrame()},async input(){}}});
 const addr=await bridge.listen(0);const req=(path,data={},token)=>fetch('http://127.0.0.1:'+addr.port+path,{method:'POST',headers:{Origin:origin,'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:JSON.stringify(data)});
 try{const {token}=await (await req('/pair',{code})).json();clock+=120001;assert.equal((await req('/frame',{},token)).status,401);assert.equal(captures,0);clock+=180000;assert.equal((await req('/pair',{code})).status,401);}
 finally{await new Promise(resolve=>bridge.server.close(resolve));}
});
test('local draft transfers only bounded Studio geometry and requires independent exact renderer acknowledgment',async()=>{
 const shape={cardRadiusPx:40,cardPaddingPx:16,mosaicGapPx:12,navHeightPx:64,toolbarIconPx:32,mosaicTileHeightPx:160};
 const valid=buildNativeDraft(shape,1);
 assert.equal(valid.products.atom.geometry.cardRadiusPx,40);
 for(const invalid of [{...shape,cardRadiusPx:999},{...shape,code:'rm -rf'},{...shape,toolbarIconPx:'32'},{}])assert.throws(()=>buildNativeDraft(invalid,1));
 let sent=null,ack=null;
 const bridge=createBridge({studioOrigin:origin,pairingCode:code,device:{async verify(){},async frame(){return fixtureFrame()},async input(){},async applyDesign(snapshot){sent=snapshot},async designStatus(){return ack}}});
 const addr=await bridge.listen(0);const req=(path,data={},token)=>fetch('http://127.0.0.1:'+addr.port+path,{method:'POST',headers:{Origin:origin,'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:JSON.stringify(data)});
 try{
  assert.equal((await req('/draft',shape)).status,401);
  const {token}=await(await req('/pair',{code})).json();
  assert.equal((await req('/draft',{...shape,script:'x'},token)).status,409);assert.equal(sent,null);
  const result=await(await req('/draft',shape,token)).json();
  assert.equal(result.transferred,true);assert.equal(sent.revision,result.revision);
  assert.equal(sent.products.atom.geometry.mosaicGapPx,12);
  assert.deepEqual(await(await req('/draft-status',{},token)).json(),{revision:result.revision,applied:false});
  ack=result.revision-1;assert.equal((await(await req('/draft-status',{},token)).json()).applied,false);
  ack=result.revision;assert.equal((await(await req('/draft-status',{},token)).json()).applied,true);
 }finally{await new Promise(resolve=>bridge.server.close(resolve))}
});