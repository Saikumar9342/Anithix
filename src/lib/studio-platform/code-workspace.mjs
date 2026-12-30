/** Browser-local, bounded source patch tooling. No network, evaluation or persistence. */
export const MAX_FILES=40, MAX_FILE_BYTES=128*1024, MAX_TOTAL_BYTES=1024*1024;
const blockedSegments=new Set(['.git','.github','.ssh','.aws','.codex','.agents','node_modules','dist','build','coverage','.next','.nuxt','.dart_tool','vendor','secrets','credentials']);
const types=new Set(['js','jsx','ts','tsx','mjs','cjs','mts','cts','css','scss','sass','less','html','htm','vue','svelte','dart','py','go','rs','java','kt','kts','swift','cs','cpp','c','h','hpp','md','txt','json','jsonc','yaml','yml','toml','xml','svg','sql','graphql','gql','prisma']);
const allowedBase=new Set(['Dockerfile','Makefile','README','LICENSE','CHANGELOG','package.json']);
export const REPOSITORIES=Object.freeze({
 atom:{name:'Portfolio_mobile',base:'main'},orbis:null,graviton:{name:'graviton',base:'main'},lumen:{name:'Portfolio_web',base:'main'},forge:{name:'AI-Project-Extension',base:'main'},univault:{name:'UniVault',base:'master'},pulse:{name:'GameSense-AI',base:'master'}
});
export function safeSourcePath(p){
 if(typeof p!=='string'||p.length<1||p.length>220||! /^[A-Za-z0-9_@+()[\]./-]+$/.test(p)||p.startsWith('/')||p.includes('//')||p.includes('..'))return false;
 const segments=p.split('/'),last=segments.at(-1);
 if(segments.some(s=>!s||s.startsWith('-')||s==='.'||blockedSegments.has(s.toLowerCase())||s.startsWith('.'))||/^(?:env|secret|credentials|credential|private[-_]?key|service[-_]?account|google-services|firebase-adminsdk)(?:[._-]|$)/i.test(last)|| /(?:^|[-_.])(?:lock|secret|credentials|private[-_]?key)(?:[-_.]|$)/i.test(last)||/^(?:package-lock\.json|pnpm-lock\.yaml|yarn\.lock)$/i.test(last))return false;
 return allowedBase.has(last)||types.has(last.split('.').at(-1).toLowerCase());
}
export function textBytes(s){return new TextEncoder().encode(s).length}
export function sourceTextAllowed(s){
 return typeof s==='string'&&textBytes(s)<=MAX_FILE_BYTES&&!/\r(?!\n)/.test(s)&&!/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(s)&&!/-----BEGIN (?:[A-Z ]+ )?PRIVATE KEY-----|\b(?:gh[pousr]_[A-Za-z0-9]{25,}|github_pat_[A-Za-z0-9_]{25,}|AKIA[A-Z0-9]{16}|xox[baprs]-[A-Za-z0-9-]{16,})\b/i.test(s)
}
export function normalizeEditorText(original,value){
 return typeof original==='string'&&original.includes('\r\n')&&!/(^|[^\r])\n/.test(original)?value.replace(/\r?\n/g,'\r\n'):value;
}
export function branchAllowed(s){
 return typeof s==='string'&&s.length>=3&&s.length<=90&&/^studio\/[a-z0-9][a-z0-9/-]*[a-z0-9]$/.test(s)&&!s.includes('//')&&!s.includes('..')
}
export const commitAllowed=s=>typeof s==='string'&&(/^[0-9a-f]{40}$/.test(s)||s==='');
/* Preserve each raw line's LF status (including CRLF byte and no-final-newline).
   Use a bounded single hunk with three exact context lines around the changed interval.
   This is a valid Git unified patch; separated edits may render a larger hunk. */
function lines(s){
 if(!s)return [];
 const a=s.split('\n'),final=s.endsWith('\n');if(final)a.pop();
 return a.map((text,i)=>({text,lf:final||i<a.length-1}));
}
const eq=(a,b)=>a&&b&&a.text===b.text&&a.lf===b.lf;
function emit(prefix,record){return prefix+record.text+'\n'+(!record.lf?'\\ No newline at end of file\n':'')}
function range(start,count){return (count===0?start:start+1)+','+count}
export function sourceDiff(path,original,edited){
 if(!safeSourcePath(path)||!sourceTextAllowed(original)||!sourceTextAllowed(edited))throw Error('Unsafe file path or text.');
 if(original===edited)return {path,added:0,removed:0,patch:''};
 const a=lines(original),b=lines(edited);let prefix=0,suffix=0;
 while(prefix<a.length&&prefix<b.length&&eq(a[prefix],b[prefix]))prefix++;
 while(suffix<a.length-prefix&&suffix<b.length-prefix&&eq(a[a.length-1-suffix],b[b.length-1-suffix]))suffix++;
 const begin=Math.max(0,prefix-3),tail=Math.min(3,suffix),ae=a.length-suffix,be=b.length-suffix;
 let patch='diff --git a/'+path+' b/'+path+'\n--- a/'+path+'\n+++ b/'+path+'\n@@ -'+range(begin,ae+tail-begin)+' +'+range(begin,be+tail-begin)+' @@\n';
 for(let i=begin;i<prefix;i++)patch+=emit(' ',a[i]);
 for(let i=prefix;i<ae;i++)patch+=emit('-',a[i]);
 for(let i=prefix;i<be;i++)patch+=emit('+',b[i]);
 for(let i=ae;i<ae+tail;i++)patch+=emit(' ',a[i]);
 return {path,added:be-prefix,removed:ae-prefix,patch};
}
export function buildSourcePatch(files){
 if(!Array.isArray(files)||files.length>MAX_FILES)throw Error('Too many files.');
 const seen=new Set();let oldBytes=0,newBytes=0;
 const diffs=files.map(f=>{
  if(!f||typeof f.path!=='string'||seen.has(f.path))throw Error('Duplicate or invalid path.');
  seen.add(f.path);oldBytes+=textBytes(f.original);newBytes+=textBytes(f.edited);
  return sourceDiff(f.path,f.original,f.edited);
 }).filter(d=>d.patch);
 if(oldBytes>MAX_TOTAL_BYTES||newBytes>MAX_TOTAL_BYTES)throw Error('Workspace exceeds size limit.');
 return {files:diffs,patch:diffs.map(d=>d.patch).join(''),added:diffs.reduce((n,d)=>n+d.added,0),removed:diffs.reduce((n,d)=>n+d.removed,0)};
}

/** Optional device-only encrypted patch envelope; no secrets leave the browser.
 * Fixed format: PBKDF2-SHA256 + AES-256-GCM, 600k iterations, random salt/nonce.
 * Algorithm and version are bound to GCM additional authenticated data.
 */
export const MAX_ENCRYPTED_BYTES=4*1024*1024;
const MAX_PATCH_BYTES=MAX_TOTAL_BYTES*2+512*1024;
const ENVELOPE_KEYS=['cipher','ciphertext','iterations','kdf','nonce','salt','version'].sort().join(',');
const aad=new TextEncoder().encode('Anithix Studio encrypted source patch v1 / PBKDF2-SHA256 / 600000 / AES-256-GCM');
const ITERATIONS=600000;
export function passphraseAllowed(value){return typeof value==='string'&&[...value].length>=12&&textBytes(value)<=256}
function toB64(data){let result='';for(let i=0;i<data.length;i+=32768)result+=String.fromCharCode(...data.subarray(i,i+32768));return btoa(result)}
function fromB64(value,max){
 if(typeof value!=='string'||value.length>Math.ceil(max/3)*4||value.length%4!==0||!/^[A-Za-z0-9+/]*={0,2}$/.test(value))throw Error('Invalid encrypted bundle.');
 const bytes=Uint8Array.from(atob(value),c=>c.charCodeAt(0));if(bytes.length>max||toB64(bytes)!==value)throw Error('Invalid encrypted bundle.');return bytes
}
function getWebCrypto(){if(!globalThis.crypto?.subtle||!globalThis.crypto?.getRandomValues)throw Error('Secure browser cryptography is unavailable.');return globalThis.crypto}
async function derive(passphrase,salt,usage){const c=getWebCrypto();if(!passphraseAllowed(passphrase))throw Error('Passphrase must contain at least 12 characters and at most 256 UTF-8 bytes.');
 const raw=await c.subtle.importKey('raw',new TextEncoder().encode(passphrase),'PBKDF2',false,['deriveKey']);
 return c.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt,iterations:ITERATIONS},raw,{name:'AES-GCM',length:256},false,[usage])
}
function payloadValue(value){
 if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).sort().join(',')!=='baseCommit,branch,patch,productId,schemaVersion'||value.schemaVersion!==1||!Object.hasOwn(REPOSITORIES,value.productId)||!branchAllowed(value.branch)||!commitAllowed(value.baseCommit)||typeof value.patch!=='string'||!value.patch.startsWith('diff --git ')||textBytes(value.patch)>MAX_PATCH_BYTES||/\x00/.test(value.patch))throw Error('Invalid source patch payload.');
 return {schemaVersion:1,productId:value.productId,branch:value.branch,baseCommit:value.baseCommit,patch:value.patch}
}
export async function encryptPatchBundle(payload,passphrase){
 const checked=payloadValue(payload),c=getWebCrypto(),salt=c.getRandomValues(new Uint8Array(16)),nonce=c.getRandomValues(new Uint8Array(12));
 const key=await derive(passphrase,salt,'encrypt'),ciphertext=new Uint8Array(await c.subtle.encrypt({name:'AES-GCM',iv:nonce,additionalData:aad,tagLength:128},key,new TextEncoder().encode(JSON.stringify(checked))));
 const out=JSON.stringify({version:1,kdf:'PBKDF2-SHA256',iterations:ITERATIONS,cipher:'AES-256-GCM',salt:toB64(salt),nonce:toB64(nonce),ciphertext:toB64(ciphertext)});
 if(textBytes(out)>MAX_ENCRYPTED_BYTES)throw Error('Encrypted export is too large.');return out
}
export async function decryptPatchBundle(serialized,passphrase){
 if(typeof serialized!=='string'||textBytes(serialized)>MAX_ENCRYPTED_BYTES)throw Error('Invalid encrypted bundle.');
 let value;try{value=JSON.parse(serialized)}catch{throw Error('Invalid encrypted bundle.')}
 if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).sort().join(',')!==ENVELOPE_KEYS||value.version!==1||value.kdf!=='PBKDF2-SHA256'||value.iterations!==ITERATIONS||value.cipher!=='AES-256-GCM')throw Error('Invalid encrypted bundle.');
 const salt=fromB64(value.salt,16),nonce=fromB64(value.nonce,12),ciphertext=fromB64(value.ciphertext,MAX_ENCRYPTED_BYTES);
 if(salt.length!==16||nonce.length!==12||ciphertext.length<16)throw Error('Invalid encrypted bundle.');
 try{const key=await derive(passphrase,salt,'decrypt'),plain=await getWebCrypto().subtle.decrypt({name:'AES-GCM',iv:nonce,additionalData:aad,tagLength:128},key,ciphertext);return payloadValue(JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(plain)))}
 catch{throw Error('Could not decrypt verified patch. Check the passphrase or file.')}
}
