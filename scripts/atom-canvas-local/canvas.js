'use strict';
import {atomMirrorReady,atomMirrorResult,readAtomMirrorConfig} from '/draft-mirror-contract.js';
// All secrets/frames remain in this loopback document. No messages with data.
const hostedOrigin='https://studio.anithix.com';
const privateLive=document.body.dataset.mode==='private';
const protocol=privateLive?'anithix-atom-private-canvas-v1':'anithix-atom-local-canvas-v1';
const expectedPackage=privateLive?'com.anithix.atom':'com.finsol.portfolio_mobile.review.canvas';
const $=id=>document.getElementById(id);
if(privateLive){$('runtimeMode').textContent='Private local · live Atom account';$('pairDescription').textContent='Your real Atom account stays on this device. Pair only on your own laptop. Sign in, type sensitive information, and use Android system pickers in the native Android window; external app screens are never captured.';$('interactionHelp').textContent='Tap or swipe Atom here; use the native window for Google sign-in, keyboard or system pickers.';$('runtimeDisclaimer').textContent='Real account changes are live. Local-only screen frames; no cloud relay or local draft publishing.';$('geometryPanel').hidden=true;$('frame').alt='Live private Atom Android app';}
const controls=[
 ['cardRadiusPx','Card radius',0,48,24],['cardPaddingPx','Card padding',4,24,12],
 ['mosaicGapPx','Gallery gap',2,32,10],['navHeightPx','Dock height',44,80,58],
 ['toolbarIconPx','Toolbar icon',24,32,30],['mosaicTileHeightPx','Card height',96,240,154],
];
let mirrorNonce=null,mirrorLast=0,mirrorQueued=null,mirrorTimer=null;
let token='',frameUrl='',frameSize=null,frameAt=0,sending=false,fetching=false,pollId=null,drag=null,ended=false;
function notify(state){if(window.parent!==window)window.parent.postMessage({protocol,state},hostedOrigin)}
function status(message){$('status').textContent=message}
function waiting(paused=false){$('waitingTitle').textContent=paused&&privateLive?'Continue in Android':'Opening Atom';$('waitingHint').textContent=paused&&privateLive?'Complete Google sign-in or the Android dialog in the emulator window. This screen resumes automatically when you return to Atom.':'Waiting for a verified native frame.';}
function setFrame(data,width,height){
 if(frameUrl)URL.revokeObjectURL(frameUrl);
 frameUrl=URL.createObjectURL(data);frameSize={width,height};frameAt=Date.now();
 $('frame').src=frameUrl;$('frame').hidden=false;$('waiting').hidden=true;
 $('geometry').disabled=privateLive||!!mirrorNonce||sending;$('mirrorToggle').disabled=privateLive;$('back').disabled=false;
 status(privateLive?'Live Android · private real account':'Live native Android · synthetic data only');notify('live');
}
function clearFrame(){
 if(frameUrl)URL.revokeObjectURL(frameUrl);frameUrl='';frameSize=null;frameAt=0;
 $('frame').removeAttribute('src');$('frame').hidden=true;$('waiting').hidden=false;
 $('geometry').disabled=true;$('mirrorToggle').disabled=true;$('back').disabled=true;
}
async function request(path,data,session=token,keepalive=false){
 return fetch(path,{method:'POST',headers:{'content-type':'application/json',...(session?{authorization:'Bearer '+session}:{})},credentials:'omit',cache:'no-store',redirect:'error',body:JSON.stringify(data),keepalive});
}
function finish(message='Native session closed. Restart the local companion for a new one-time code.',send=true){
 const current=token;stopMirror();token='';ended=true;if(pollId)clearTimeout(pollId);
 clearFrame();$('pair').hidden=false;$('live').hidden=true;$('disconnect').hidden=true;
 $('code').value='';status(message);notify('closed');
 if(current&&send)void request('/close',{},current,true).catch(()=>{});
}
async function poll(){
 if(!token||ended)return;
 if(document.hidden||sending||fetching){pollId=setTimeout(poll,750);return}
 fetching=true;
 const current=token;
 try{
  const r=await request('/frame',{});
  if(token!==current)return;
  if(r.status===401){finish('Native session expired. Restart the local companion.',false);return}
  if(r.status===429)return;
  if(!r.ok)throw Error('frame unavailable');
  const width=Number(r.headers.get('x-frame-width')),height=Number(r.headers.get('x-frame-height'));
  if(r.headers.get('content-type')!=='image/png'||!Number.isInteger(width)||!Number.isInteger(height)||width<100||height<100||width>4096||height>4096)throw Error('frame invalid');
  const blob=await r.blob();if(blob.size>12*1024*1024||token!==current)return;
  setFrame(blob,width,height);
 }catch{if(token===current){clearFrame();waiting(true);status(privateLive?'Private preview paused. Return to Atom in the native Android window after sign-in or system picker.':'Preview paused. Keep the dedicated Atom review app in front.');notify('paused')}}
 finally{fetching=false;if(token&&!ended)pollId=setTimeout(poll,800)}
}
$('pairButton').addEventListener('click',async event=>{
 event.preventDefault();if(sending)return;const code=$('code').value;
 if(!/^[a-f0-9]{48}$/.test(code))return;
 sending=true;status('Pairing…');
 try{
  const r=await request('/pair',{code},'');if(!r.ok)throw Error('pair failed');
  const data=await r.json();
  if(data.type!=='android-native'||data.package!==expectedPackage||!(/^[a-f0-9]{64}$/.test(data.token)))throw Error('invalid response');
  token=data.token;ended=false;$('code').value='';$('pair').hidden=true;$('live').hidden=false;$('disconnect').hidden=false;
  waiting();status('Paired. Waiting for a real native frame.');notify('paired');
 }catch{status('Pairing failed. Check the local companion, dedicated emulator, and one-time code.')}
 finally{sending=false;if(token)void poll()}
});
$('code').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();$('pairButton').click()}});
$('disconnect').addEventListener('click',()=>finish());
async function waitFrameRequest(){for(let i=0;i<10&&fetching;i++)await new Promise(resolve=>setTimeout(resolve,100))}
async function sendInput(value){
 if(!token||!frameSize||Date.now()-frameAt>3500||sending)return;
 sending=true;try{await waitFrameRequest();const r=await request('/input',value);if(!r.ok)throw Error()}
 catch{status('Input paused; wait for the next native frame.')}finally{sending=false}
}
function point(event){const box=$('frame').getBoundingClientRect();if(!frameSize||box.width<=0||box.height<=0)return null;return{x:Math.max(0,Math.min(frameSize.width-1,Math.floor((event.clientX-box.left)/box.width*frameSize.width))),y:Math.max(0,Math.min(frameSize.height-1,Math.floor((event.clientY-box.top)/box.height*frameSize.height)))}}
$('frame').addEventListener('pointerdown',e=>{const p=point(e);if(p&&Date.now()-frameAt<3500){drag={...p,time:Date.now(),id:e.pointerId};$('frame').setPointerCapture(e.pointerId)}});
$('frame').addEventListener('pointerup',e=>{const p=point(e),start=drag;drag=null;if(!p||!start||start.id!==e.pointerId)return;void sendInput(Math.hypot(p.x-start.x,p.y-start.y)>24?{kind:'swipe',x:start.x,y:start.y,endX:p.x,endY:p.y,ms:Math.max(100,Math.min(800,Date.now()-start.time))}:{kind:'tap',x:p.x,y:p.y})});
$('frame').addEventListener('pointercancel',()=>{drag=null});
$('back').addEventListener('click',()=>void sendInput({kind:'back'}));
for(const [key,label,min,max,value] of controls){
 const field=document.createElement('label'),title=document.createElement('span'),name=document.createElement('span'),out=document.createElement('b'),input=document.createElement('input');
 name.textContent=label;out.textContent=value+' px';input.type='range';input.min=min;input.max=max;input.value=value;input.id=key;input.setAttribute('aria-label',label);
 input.addEventListener('input',()=>{out.textContent=input.value+' px'});
 title.append(name,out);field.append(title,input);$('sliders').append(field);
}
$('reset').addEventListener('click',()=>{for(const [key,,, ,value] of controls){$(key).value=value;$(key).dispatchEvent(new Event('input'))}});
function stopMirror(){mirrorNonce=null;mirrorLast=0;mirrorQueued=null;if(mirrorTimer)clearTimeout(mirrorTimer);mirrorTimer=null;$('mirrorToggle').setAttribute('aria-pressed','false');$('mirrorToggle').textContent='Mirror six Studio draft controls';$('mirrorStatus').textContent='Local consent required. Only six geometry controls can mirror.';if(!privateLive&&window.parent!==window)window.parent.postMessage(atomMirrorReady(null),hostedOrigin);}
$('mirrorToggle').addEventListener('click',()=>{
 if(privateLive||!token||!frameSize)return;
 if(mirrorNonce){stopMirror();$('geometry').disabled=false;return;}
 mirrorNonce=Array.from(crypto.getRandomValues(new Uint8Array(16)),x=>x.toString(16).padStart(2,'0')).join('');mirrorLast=0;$('mirrorToggle').textContent='Stop Studio draft mirror';$('mirrorToggle').setAttribute('aria-pressed','true');$('geometry').disabled=true;$('mirrorStatus').textContent='Mirroring six validated Studio draft geometry controls. No publication or private data.';window.parent.postMessage(atomMirrorReady(mirrorNonce),hostedOrigin);
});
async function applyDraft(shape){
 if(privateLive||!token||sending||!frameSize)return false;
 const current=token;sending=true;$('geometry').disabled=true;$('draftStatus').textContent='Applying local native draft.';
 try{
  await waitFrameRequest();if(token!==current)return false;
  const result=await request('/draft',shape,current);if(!result.ok)throw Error();
  const data=await result.json();if(data.transferred!==true||!Number.isSafeInteger(data.revision))throw Error();
  let applied=false;for(let i=0;i<8&&token===current;i++){await new Promise(r=>setTimeout(r,500));if(token!==current)break;const r=await request('/draft-status',{},current);if(r.ok){const ack=await r.json();if(ack.applied===true&&ack.revision===data.revision){applied=true;break}}}
  if(token===current)$('draftStatus').textContent=applied?'Applied by actual native renderer. Local QA only.':'Transferred; native renderer has not acknowledged this revision.';return applied&&token===current;
 }catch{if(token===current)$('draftStatus').textContent='Draft not confirmed. Check the local emulator.';return false;}
 finally{sending=false;$('geometry').disabled=!frameSize||!!mirrorNonce;}
}
function queueMirror(){if(mirrorTimer)clearTimeout(mirrorTimer);mirrorTimer=setTimeout(async()=>{mirrorTimer=null;if(!mirrorQueued||!mirrorNonce||!token||privateLive)return;if(!frameSize){const message=mirrorQueued;mirrorQueued=null;window.parent.postMessage(atomMirrorResult(message.nonce,message.requestId,false),hostedOrigin);return;}if(sending){queueMirror();return;}const message=mirrorQueued;mirrorQueued=null;
 for(const [key] of controls){$(key).value=message.geometry[key];$(key).dispatchEvent(new Event('input'));}
 const applied=await applyDraft(message.geometry);if(mirrorNonce===message.nonce&&token){window.parent.postMessage(atomMirrorResult(message.nonce,message.requestId,applied),hostedOrigin);$('mirrorStatus').textContent=applied?'Actual synthetic Android renderer confirmed the six-field draft.':'Native renderer has not confirmed the draft.';}if(mirrorQueued)queueMirror();},180);}
window.addEventListener('message',event=>{if(privateLive||!token||!mirrorNonce||ended)return;const message=readAtomMirrorConfig(event,window.parent,mirrorNonce,mirrorLast);if(!message)return;mirrorLast=message.requestId;mirrorQueued=message;queueMirror();});
$('apply').addEventListener('click',async()=>{if(mirrorNonce)return;await applyDraft(Object.fromEntries(controls.map(([key])=>[key,Number($(key).value)])));});
window.addEventListener('pagehide',()=>{stopMirror();if(token)void request('/close',{},token,true).catch(()=>{});token='';ended=true;if(pollId)clearTimeout(pollId);if(frameUrl)URL.revokeObjectURL(frameUrl)});
notify('ready');