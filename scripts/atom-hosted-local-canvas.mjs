/** Hosted Studio can check only readiness. Pairing, native frames, input and
 * draft controls are confined to a cross-origin localhost iframe. */
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {createAdbDevice,createBridge} from './atom-native-canvas.mjs';

export const STUDIO_ORIGIN='https://studio.anithix.com';
export const PROTOCOL='anithix-atom-local-canvas-v1';
export const FIXED_PORT=18784;
const files=new Map([
 ['/canvas',['text/html; charset=utf-8',readFileSync(new URL('./atom-canvas-local/canvas.html',import.meta.url))]],
 ['/canvas-client.js',['text/javascript; charset=utf-8',readFileSync(new URL('./atom-canvas-local/canvas.js',import.meta.url))]],
 ['/canvas.css',['text/css; charset=utf-8',readFileSync(new URL('./atom-canvas-local/canvas.css',import.meta.url))]],
]);
export function createHostedCompanion({device,port=FIXED_PORT,pairingCode,now}){
 if(!Number.isInteger(port)||port<1024||port>65535)throw Error('Invalid local port');
 const localOrigin='http://127.0.0.1:'+port;
 // The sensitive bridge sees ONLY the local iframe Origin, not hosted Studio.
 const bridge=createBridge({studioOrigin:localOrigin,device,pairingCode,now});
 const server=bridge.server,handler=server.listeners('request')[0];
 server.removeListener('request',handler);
 server.on('request',(req,res)=>{
  const reject=(code)=>{res.statusCode=code;res.setHeader('Cache-Control','no-store');res.end()};
  if(req.socket.remoteAddress!=='127.0.0.1'||req.headers.host!=='127.0.0.1:'+port){reject(403);return}
  if(req.url==='/ready'){
   // This is the sole hosted-readable endpoint. No state, token, frame or app data.
   if(req.headers.origin!==STUDIO_ORIGIN||!['GET','OPTIONS'].includes(req.method)){reject(403);return}
   res.setHeader('Access-Control-Allow-Origin',STUDIO_ORIGIN);
   res.setHeader('Access-Control-Allow-Methods','GET, OPTIONS');
   res.setHeader('Vary','Origin');res.setHeader('Cache-Control','no-store');
   res.setHeader('X-Content-Type-Options','nosniff');
   if(req.method==='OPTIONS'){res.statusCode=204;res.end();return}
   res.setHeader('Content-Type','application/json');
   res.end(JSON.stringify({protocol:PROTOCOL,frameOrigin:localOrigin}));return;
  }
  const file=files.get(req.url);
  if(file&&req.method==='GET'){
   // No CORS grant on the iframe or its assets. The parent must use the frame,
   // and browser Same-Origin Policy prohibits parent access to its DOM and PNG.
   res.setHeader('Content-Security-Policy',"default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' blob:; connect-src 'self'; frame-ancestors "+STUDIO_ORIGIN+"; frame-src 'none'; base-uri 'none'; form-action 'none'; object-src 'none'");
   res.setHeader('Cross-Origin-Resource-Policy','cross-origin');
   res.setHeader('Referrer-Policy','no-referrer');
   res.setHeader('Permissions-Policy','camera=(), microphone=(), geolocation=(), payment=(), clipboard-read=(), clipboard-write=()');
   res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Cache-Control','no-store');
   res.setHeader('Content-Type',file[0]);res.end(file[1]);return;
  }
  // Host-origin requests to /pair, /frame, /input, /draft, /close fail the
  // original loopback-only origin test; they cannot read or send controls.
  handler(req,res);
 });
 return {...bridge,localOrigin,listen:()=>bridge.listen(port)};
}
async function main(){
 const argv=process.argv.slice(2),read=name=>{const i=argv.indexOf(name);return i<0?undefined:argv[i+1]};
 if(argv.includes('--help')){console.log('node scripts/atom-hosted-local-canvas.mjs --adb <absolute adb path> --serial emulator-5570 [--adb-port 5048]');return}
 const device=createAdbDevice({adb:read('--adb')??'',serial:read('--serial')??'',adbPort:Number(read('--adb-port')??5048)});
 await device.verify();
 const bridge=createHostedCompanion({device});
 await bridge.listen();
 console.log('Open Atom Canvas on https://studio.anithix.com on THIS computer. Allow loopback access when prompted.');
 console.log('Paste this one-time code INTO THE LOCAL FRAME within five minutes: '+bridge.pairingCode);
 console.log('Synthetic review emulator only. Nothing is routed through the cloud. Close this terminal to stop.');
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)main().catch(e=>{console.error(e.message);process.exitCode=1});