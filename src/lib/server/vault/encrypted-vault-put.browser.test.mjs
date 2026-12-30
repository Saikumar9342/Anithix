/**
 * Optional local isolated Chromium smoke. No real API, account, external
 * network, credentials, production entrypoint, or persistent storage.
 * Run only in a developer/test environment with Playwright + Chromium.
 */
import test from "node:test";
import assert from "node:assert/strict";
import {createServer} from "node:http";
import {readFile} from "node:fs/promises";
import {createRequire} from "node:module";
import {webcrypto} from "node:crypto";
import {createVault} from "./vault-crypto.mjs";
import {createEncryptedVaultPut,derivePublicDescriptor} from "./encrypted-vault-put.mjs";

const require = createRequire(import.meta.url);

test("isolated Chromium secure-context WebCrypto seal opens via actual server vault adapter",{skip:!process.env.CHROMIUM_PATH},async()=>{
 const {chromium}=require("playwright");
 const pair=await webcrypto.subtle.generateKey(
   {name:"RSA-OAEP",modulusLength:3072,publicExponent:new Uint8Array([1,0,1]),hash:"SHA-256"},false,["encrypt","decrypt"]);
 const descriptor=await derivePublicDescriptor(pair.publicKey);
 const content=await Promise.all([
  readFile(new URL("../../private-payload/client.mjs",import.meta.url)),
  readFile(new URL("../../private-payload/contract.mjs",import.meta.url)),
 ]);
 const source=new Map([["/client.mjs",content[0]],["/contract.mjs",content[1]]]);
 const server=createServer((req,res)=>{
  res.setHeader("Cache-Control","no-store");
  res.setHeader("Content-Security-Policy","default-src 'none'; script-src 'self'; connect-src 'self'; frame-ancestors 'none'");
  if(req.method!=="GET"){res.writeHead(405).end();return;}
  if(req.url==="/"){res.writeHead(200,{"content-type":"text/html; charset=utf-8"}).end("<!doctype html><title>Isolated synthetic payload test</title>");return;}
  if(source.has(req.url)){res.writeHead(200,{"content-type":"text/javascript; charset=utf-8"}).end(source.get(req.url));return;}
  res.writeHead(404).end();
 });
 let browser;
 try {
  await new Promise((resolve,reject)=>{server.once("error",reject);server.listen(0,"127.0.0.1",resolve)});
  const origin="http://127.0.0.1:"+server.address().port;
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH??"/usr/bin/chromium",headless:true});
  const page=await browser.newPage();
  let external=0;
  await page.route("**/*",route=>{
   if(new URL(route.request().url()).origin===origin)return route.continue();
   external++;return route.abort();
  });
  await page.goto(origin);
  const target={projectId:"orbis",environment:"development",secretName:"BROWSER_TEST"};
  const context={ownerUid:"synthetic-browser-owner",...target,expectedRevision:0};
  const synthetic="browser-only synthetic payload (not a credential)";
  const result=await page.evaluate(async({descriptor,context,synthetic})=>{
   const {sealPrivateVaultPayload}=await import("/client.mjs");
   return {
    secure:globalThis.isSecureContext,
    body:await sealPrivateVaultPayload({descriptor,context,value:new TextEncoder().encode(synthetic)})
   };
  },{descriptor,context,synthetic});
  assert.equal(result.secure,true);
  assert(!result.body.includes(synthetic));assert.equal(external,0);
  const rows=new Map(),nonce=new Set();
  const vault=createVault({activeKeyVersion:"v1",keys:{v1:webcrypto.getRandomValues(new Uint8Array(32))}});
  const receiver=await createEncryptedVaultPut({keys:[pair],activeKeyId:descriptor.keyId,vault,
   verifyOwner:async token=>token==="fixture-token"?{uid:context.ownerUid,owner:true,provider:"google.com",emailVerified:true,fresh:true,projects:["orbis"]}:null,
   nonceStore:{async claim({key}){if(nonce.has(key))return false;nonce.add(key);return true;}},
   store:{async get(s){return rows.get(JSON.stringify(s))??null},async compareAndSwap(s,expected,r){
    const k=JSON.stringify(s);if((rows.get(k)?.revision??0)!==expected)return false;rows.set(k,r);return true;
   }}
  });
  const metadata=await receiver.putEncryptedSecret({token:"fixture-token",target,expectedRevision:0,body:result.body});
  assert.equal(metadata.revision,1);assert.equal(nonce.size,1);
  const record=[...rows.values()][0];
  assert(!JSON.stringify(record).includes(synthetic));
  const opened=vault.open({ownerUid:context.ownerUid,...target},record.envelope);
  try{assert.equal(new TextDecoder().decode(opened),synthetic)}finally{opened.fill(0);}
  // Only two public modules served; no server module or private key endpoint.
  assert.equal((await page.request.get(origin+"/encrypted-vault-put.mjs")).status(),404);
 } finally {
  await browser?.close();
  if(server.listening)await new Promise(resolve=>server.close(resolve));
 }
});
