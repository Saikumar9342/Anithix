/**
 * Local, explicitly paired Android emulator transport. Not a deployed web API.
 * Never discovers or operates phones. Every ADB request targets one dedicated AVD.
 */
import {createServer} from 'node:http';
import {randomBytes,timingSafeEqual} from 'node:crypto';
import {execFile,spawn} from 'node:child_process';
import {promisify} from 'node:util';
import {isAbsolute,basename} from 'node:path';
import {pathToFileURL} from 'node:url';
import {NATIVE_DEFAULT_PRODUCTS,NATIVE_GEOMETRY_RANGES,validateNativeSnapshot} from '../src/lib/design-contract/native-consumer.mjs';

const exec=promisify(execFile);
export const PACKAGE='com.finsol.portfolio_mobile.review.canvas';
export const AVD='AtomStudioCanvas';
export const LIVE_AVD='AtomPrivateLive';
export const LIVE_PACKAGE='com.finsol.portfolio_mobile';
function nativeMode(mode){if(mode==='synthetic')return {avd:AVD,packageName:PACKAGE,drafts:true};if(mode==='private')return {avd:LIVE_AVD,packageName:LIVE_PACKAGE,drafts:false};throw Error('Unknown native preview mode')}
const IDLE_MS=120000, SESSION_MS=20*60000, CODE_MS=5*60000;
const maxFrameBytes=12*1024*1024;
export const draftKeys=['cardRadiusPx','cardPaddingPx','mosaicGapPx','navHeightPx','toolbarIconPx','mosaicTileHeightPx'];
const pngMagic=Buffer.from([137,80,78,71,13,10,26,10]);
export function validateStudioOrigin(value){
 const parsed=new URL(value);
 if(!['127.0.0.1','localhost'].includes(parsed.hostname)||parsed.protocol!=='http:'||
  parsed.origin!==value||!parsed.port||Number(parsed.port)<1024)throw Error('Studio must be an exact local HTTP origin');
 return parsed.origin;
}
export function frameSize(data){
 if(!Buffer.isBuffer(data)||data.length<33||data.length>maxFrameBytes||!data.subarray(0,8).equals(pngMagic)||
    data.readUInt32BE(8)!==13||data.subarray(12,16).toString('ascii')!=='IHDR')throw Error('Invalid native frame');
 const width=data.readUInt32BE(16),height=data.readUInt32BE(20);
 if(width<100||width>4096||height<100||height>4096)throw Error('Invalid native frame dimensions');
 return {width,height};
}
const exact=(v,keys)=>v!==null&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
export function validateInput(v,size){
 if(exact(v,['kind'])&&v.kind==='back')return v;
 const point=(x,y)=>Number.isInteger(x)&&Number.isInteger(y)&&x>=0&&y>=0&&x<size.width&&y<size.height;
 if(exact(v,['kind','x','y'])&&v.kind==='tap'&&point(v.x,v.y))return v;
 if(exact(v,['kind','x','y','endX','endY','ms'])&&v.kind==='swipe'&&point(v.x,v.y)&&point(v.endX,v.endY)&&Number.isInteger(v.ms)&&v.ms>=100&&v.ms<=800)return v;
 throw Error('Invalid native input');
}
export function buildNativeDraft(input,revision,now=Date.now()){
 if(!exact(input,draftKeys)||!Number.isSafeInteger(revision)||revision<1)throw Error('Invalid local native draft');
 const geometry={...NATIVE_DEFAULT_PRODUCTS.atom.geometry};
 for(const key of draftKeys){
  const value=input[key],[min,max]=NATIVE_GEOMETRY_RANGES[key];
  if(!Number.isInteger(value)||value<min||value>max)throw Error('Invalid native geometry');
  geometry[key]=value;
 }
 return validateNativeSnapshot({schemaVersion:1,revision,publishedAt:new Date(now).toISOString(),products:{atom:{...NATIVE_DEFAULT_PRODUCTS.atom,geometry}}},{now});
}
function equal(a,b){if(typeof a!=='string'||typeof b!=='string')return false;const x=Buffer.from(a),y=Buffer.from(b);return x.length===y.length&&timingSafeEqual(x,y)}
export function createAdbDevice({adb,serial,adbPort=5037,mode='synthetic'}){
 const scope=nativeMode(mode);
 if(mode==='private'&&(serial!=='emulator-5572'||adbPort!==5049))throw Error('Private mode requires its dedicated AVD and ADB port');
 if(!isAbsolute(adb)||!/^adb(?:\.exe)?$/i.test(basename(adb))||!/^emulator-\d{4}$/.test(serial)||
    !Number.isInteger(adbPort)||adbPort<1024||adbPort>65535)throw Error('Dedicated emulator and absolute ADB executable required');
 // execFile, never shell interpolation. Serial is constant throughout this object.
 async function run(args,binary=false){
  const {stdout}=await exec(adb,['-H','127.0.0.1','-P',String(adbPort),'-s',serial,...args],{
   timeout:6000,maxBuffer:maxFrameBytes,encoding:binary?'buffer':'utf8',windowsHide:true,
  });
  return binary?stdout:String(stdout).trim();
 }
 async function verifyDedicated(){
  const qemu=await run(['shell','getprop','ro.kernel.qemu']);
  const avd=await run(['emu','avd','name']);
  if(qemu!=='1'||avd.split(/\r?\n/)[0].trim()!==scope.avd)throw Error('Not the dedicated Atom Studio emulator');
 }
 async function verifyForeground(){
  await verifyDedicated();
  const windows=await run(['shell','dumpsys','window']);
  const current=windows.split(/\r?\n/).find(x=>x.includes('mCurrentFocus='));
  const focused=windows.split(/\r?\n/).find(x=>x.includes('mFocusedApp='));
  const ours=line=>!!line&&line.includes(' '+scope.packageName+'/');
  if(!ours(current)||!ours(focused))throw Error('Open Atom in the dedicated emulator; external sign-in and picker windows remain private');
 }
 return {
  async verify(){await verifyForeground();},
  async frame(){
   await verifyForeground();
   const result=await run(['exec-out','screencap','-p'],true);
   frameSize(result);await verifyForeground();
   return result;
  },
  async applyDesign(snapshot){
   if(!scope.drafts)throw Error('Private account mode cannot write local design drafts');
   await verifyForeground();
   const raw=JSON.stringify(snapshot);
   if(raw.length>16384)throw Error('Draft too large');
   // Fixed run-as sandbox path, static command; untrusted data is only stdin.
   await new Promise((resolve,reject)=>{
    const child=spawn(adb,['-H','127.0.0.1','-P',String(adbPort),'-s',serial,'shell','run-as',PACKAGE,'sh','-c',"'cat > cache/studio-native-preview.tmp && mv cache/studio-native-preview.tmp cache/studio-native-preview.json'"],{stdio:['pipe','ignore','ignore'],windowsHide:true});
    const deadline=setTimeout(()=>{child.kill();reject(Error('Draft write timed out'));},6000);
    child.once('error',e=>{clearTimeout(deadline);reject(e)});
    child.once('close',code=>{clearTimeout(deadline);if(code===0)resolve();else reject(Error('Local draft write failed'))});
    child.stdin.on('error',()=>{});
    child.stdin.end(raw);
   });
  },
  async designStatus(){
   if(!scope.drafts)return null;
   await verifyForeground();
   try{
    const data=await run(['shell','run-as',PACKAGE,'cat','cache/studio-native-preview-ack.json']);
    if(data.length>100)return null;
    const value=JSON.parse(data);
    return exact(value,['revision'])&&Number.isSafeInteger(value.revision)&&value.revision>0?value.revision:null;
   }catch{return null;}
  },
  async input(value){
   await verifyForeground();
   const args=value.kind==='back'?['keyevent','4']:value.kind==='tap'?['tap',String(value.x),String(value.y)]:
    ['swipe',String(value.x),String(value.y),String(value.endX),String(value.endY),String(value.ms)];
   await run(['shell','input',...args]);
  },
 };
}
export function createBridge({studioOrigin,device,pairingCode=randomBytes(24).toString('hex'),now=Date.now,mode='synthetic'}){
 const scope=nativeMode(mode);
 const origin=validateStudioOrigin(studioOrigin);
 if(!/^[a-f0-9]{48}$/.test(pairingCode))throw Error('Invalid pairing code');
 const opened=now();let session=null,used=false,busy=false,lastSize=null,lastFrameAt=0,lastInputAt=0,pairAttempts=0,lastDraft=0;
 function clear(){session=null;lastSize=null;lastFrameAt=0;}
 function valid(req){
  if(!session)return false;
  if(now()>session.expires||now()-session.last>IDLE_MS){clear();return false;}
  return equal(req.headers.authorization,'Bearer '+session.token);
 }
 function json(res,code,value){res.statusCode=code;res.setHeader('Content-Type','application/json');res.end(JSON.stringify(value));}
 async function body(req){
  if(req.headers['content-type']!=='application/json')throw Error('JSON required');
  let bytes=0;const parts=[];
  for await(const chunk of req){bytes+=chunk.length;if(bytes>512)throw Error('Request too large');parts.push(chunk);}
  return JSON.parse(Buffer.concat(parts).toString('utf8'));
 }
 const server=createServer(async(req,res)=>{
  res.setHeader('Cache-Control','no-store');
  res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('Cross-Origin-Resource-Policy','cross-origin');
  // Refuse DNS rebinding and all browser origins except the exact local Studio.
  const address=server.address();
  if(!address||req.socket.remoteAddress!=='127.0.0.1'||req.headers.host!=='127.0.0.1:'+address.port||req.headers.origin!==origin){json(res,403,{error:'Local Studio origin required'});return;}
  res.setHeader('Access-Control-Allow-Origin',origin);
  res.setHeader('Vary','Origin');
  res.setHeader('Access-Control-Allow-Headers','authorization, content-type');
  res.setHeader('Access-Control-Allow-Methods','POST, OPTIONS');
  res.setHeader('Access-Control-Expose-Headers','X-Frame-Width, X-Frame-Height');
  if(req.method==='OPTIONS'){res.statusCode=204;res.end();return;}
  if(req.method!=='POST'||!['/pair','/frame','/input','/close','/draft','/draft-status'].includes(req.url)){json(res,404,{error:'Unknown preview request'});return;}
  if(req.url==='/pair'){
   if(busy){json(res,409,{error:'Preview busy'});return;}
   busy=true;
   try{
    const data=await body(req);
    if(used||now()-opened>CODE_MS||++pairAttempts>12||!exact(data,['code'])||!equal(data.code,pairingCode)){
     json(res,401,{error:'Invalid or expired one-time code'});return;
    }
    await device.verify();used=true;
    session={token:randomBytes(32).toString('hex'),expires:now()+SESSION_MS,last:now()};
    json(res,200,{token:session.token,expires:session.expires,type:'android-native',package:scope.packageName});return;
   }catch{json(res,409,{error:'Dedicated Atom emulator is not ready'});return;}
   finally{busy=false;}
  }
  if(!valid(req)){json(res,401,{error:'Pair again: preview session expired'});return;}
  if(!scope.drafts&&['/draft','/draft-status'].includes(req.url)){json(res,403,{error:'Local drafts are not available in private account mode'});return;}
  if(req.url==='/close'){clear();json(res,200,{closed:true});return;}
  if(busy){json(res,409,{error:'Preview busy'});return;}
  busy=true;
  try{
   const data=await body(req);
   if(!valid(req)){json(res,401,{error:'Preview session expired'});return;}
   if(req.url==='/draft'){
    const revision=Math.max(lastDraft+1,Math.floor(now()));
    const snapshot=buildNativeDraft(data,revision,now());
    await device.applyDesign(snapshot);
    if(!valid(req)){json(res,401,{error:'Preview session expired'});return;}
    lastDraft=revision;session.last=now();
    json(res,200,{transferred:true,revision});return;
   }
   if(req.url==='/draft-status'){
    if(!exact(data,[]))throw Error('Invalid status request');
    const acknowledged=await device.designStatus();
    if(!valid(req)){json(res,401,{error:'Preview session expired'});return;}
    session.last=now();
    json(res,200,{revision:lastDraft,applied:lastDraft>0&&acknowledged===lastDraft});return;
   }
   if(req.url==='/frame'){
    if(!exact(data,[])||now()-lastFrameAt<350){json(res,429,{error:'Wait for next frame'});return;}
    const frame=await device.frame();
    if(!valid(req)){json(res,401,{error:'Preview session expired'});return;}
    lastSize=frameSize(frame);lastFrameAt=now();session.last=now();
    res.setHeader('Content-Type','image/png');res.setHeader('X-Frame-Width',String(lastSize.width));res.setHeader('X-Frame-Height',String(lastSize.height));res.end(frame);return;
   }
   if(!lastSize||now()-lastFrameAt>4000||now()-lastInputAt<100){json(res,409,{error:'Wait for a fresh native frame'});return;}
   const value=validateInput(data,lastSize);
   await device.input(value);
   if(!valid(req)){json(res,401,{error:'Preview session expired'});return;}
   lastInputAt=now();session.last=now();json(res,200,{applied:true});return;
  }catch{lastSize=null;if(mode==='private'&&req.url==='/frame'&&valid(req))session.last=now();json(res,409,{error:'Native preview paused; open Atom on the dedicated emulator'});}
  finally{busy=false;}
 });
 server.requestTimeout=8000;server.headersTimeout=5000;server.keepAliveTimeout=1000;
 return {server,pairingCode,listen:(port=18784)=>new Promise((resolve,reject)=>{server.once('error',reject);server.listen(port,'127.0.0.1',()=>{server.removeListener('error',reject);resolve(server.address());});})};
}
async function main(){
 const argv=process.argv.slice(2);const read=name=>{const i=argv.indexOf(name);return i<0?undefined:argv[i+1]};
 if(argv.includes('--help')){console.log('node scripts/atom-native-canvas.mjs --adb <absolute adb path> --serial emulator-5554 --studio-origin http://127.0.0.1:3000 [--adb-port 5037]');return;}
 const device=createAdbDevice({adb:read('--adb')??'',serial:read('--serial')??'',adbPort:Number(read('--adb-port')??5037)});
 const bridge=createBridge({studioOrigin:read('--studio-origin')??'',device});
 await bridge.listen();
 console.log('Native Atom Canvas: paste this one-time local pairing code within five minutes: '+bridge.pairingCode);
 console.log('Use only the fresh AtomStudioCanvas AVD, an isolated Atom review build and synthetic QA data. Never sign in with a real owner account.');
 console.log('Loopback only. Close this terminal to stop pairing and native access.');
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)main().catch(e=>{console.error(e.message);process.exitCode=1});