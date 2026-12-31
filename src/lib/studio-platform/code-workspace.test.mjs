import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,writeFileSync,readFileSync,mkdirSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';import {join,dirname} from 'node:path';import {execFileSync} from 'node:child_process';
import {safeSourcePath,sourceTextAllowed,branchAllowed,commitAllowed,buildSourcePatch,sourceDiff,MAX_FILE_BYTES,MAX_FILES} from './code-workspace.mjs';
test('strict paths and credential exclusions',()=>{
 for(const p of ['src/app/page.tsx','lib/data.json','src/pages/[id]/index.tsx','lib/feature.dart','README.md','Dockerfile'])assert(safeSourcePath(p),p)
 for(const p of ['../src/a.ts','/root/a.ts','C:\\x.ts','.env','.env.local','a/.git/config','node_modules/a.ts','.github/workflows/deploy.yml','keys/private-key.json','src/credentials.json','src/google-services.json','package-lock.json','src/a b.ts','src/a.png','a//b.ts','src/a.ts\nboom','a/..//b.ts','-a.ts'])assert(!safeSourcePath(p),p)
 assert(!sourceTextAllowed('x\x00'));assert(!sourceTextAllowed('-----BEGIN PRIVATE KEY-----'));assert(!sourceTextAllowed('x'.repeat(MAX_FILE_BYTES+1)));assert(sourceTextAllowed('const greeting="hello";\r\n'));
});
test('finite safe branch and optional base commit',()=>{
 assert(branchAllowed('studio/orbis/update'));assert(!branchAllowed('main'));assert(!branchAllowed('studio/orbis;rm'));assert(!branchAllowed('studio/a//b'));assert(commitAllowed(''));assert(commitAllowed('a'.repeat(40)));assert(!commitAllowed('a'.repeat(39)));
});
test('actual git apply --check and apply preserve exact bytes for edge cases',()=>{
 const cases=[['src/pages/[id]/view.tsx','a\nb\nc\nd\ne\nf\n','a\nB\nc\nd\nE\nf\n'],['src/empty.ts','','hello\n'],['src/remove.ts','hello\n',''],['src/no-newline.ts','line\nlast','line\nnext'],['src/add-newline.ts','line','line\n'],['src/remove-newline.ts','line\n','line'],['src/crlf.ts','a\r\nb\r\nc\r\n','a\r\nchanged\r\nc\r\n'],['src/eofcrlf.ts','one\r\n','two\r\n'],['src/same.ts','unchanged','unchanged']];
 const dir=mkdtempSync(join(tmpdir(),'studio-patch-'));try{
  execFileSync('git',['init','-q'],{cwd:dir});
  // Keep this scratch repository's byte-exact fixture independent of the developer's global Git EOL settings.
  execFileSync('git',['config','--local','core.autocrlf','false'],{cwd:dir});const files=cases.map(([path,original,edited])=>({path,original,edited}));
  for(const f of files){const p=join(dir,f.path);mkdirSync(dirname(p),{recursive:true});writeFileSync(p,f.original)}
  const diff=buildSourcePatch(files);assert.equal(diff.files.length,8);writeFileSync(join(dir,'review.patch'),diff.patch);
  execFileSync('git',['apply','--check','review.patch'],{cwd:dir});execFileSync('git',['apply','review.patch'],{cwd:dir});
  for(const f of files)assert.equal(readFileSync(join(dir,f.path),'utf8'),f.edited,f.path);
 }finally{rmSync(dir,{recursive:true,force:true})}
});
test('duplicate, unsafe, excessive and no-change checks',()=>{
 const f={path:'a.ts',original:'a',edited:'b'};assert.throws(()=>buildSourcePatch([f,f]));assert.throws(()=>sourceDiff('../a.ts','a','b'));assert.throws(()=>buildSourcePatch(Array.from({length:MAX_FILES+1},(_,i)=>({...f,path:'a'+i+'.ts'}))));assert.equal(buildSourcePatch([{...f,edited:'a'}]).patch,'');
});
test('optional authenticated encrypted patch roundtrip, random salt/nonce, wrong passphrase and tamper rejection',async()=>{
 const {encryptPatchBundle,decryptPatchBundle,passphraseAllowed}=await import('./code-workspace.mjs');
 const pass='local-only-strong-phrase',patch=sourceDiff('src/a.ts','old\n','new\n').patch,payload={schemaVersion:1,productId:'orbis',branch:'studio/orbis/update',baseCommit:'',patch};
 assert(passphraseAllowed(pass));assert(!passphraseAllowed('short'));const a=await encryptPatchBundle(payload,pass),b=await encryptPatchBundle(payload,pass);
 assert.notEqual(a,b);assert(!a.includes('diff --git'));assert(!a.includes(pass));assert.deepEqual(await decryptPatchBundle(a,pass),payload);
 await assert.rejects(()=>decryptPatchBundle(a,'incorrect-passphrase'));
 const tampered=JSON.parse(a);tampered.ciphertext=(tampered.ciphertext[0]==='A'?'B':'A')+tampered.ciphertext.slice(1);
 await assert.rejects(()=>decryptPatchBundle(JSON.stringify(tampered),pass));
 await assert.rejects(()=>decryptPatchBundle(JSON.stringify({...JSON.parse(a),iterations:1}),pass));
 await assert.rejects(()=>encryptPatchBundle({...payload,branch:'main'},pass));
});
test('browser textarea edits preserve native pure CRLF source endings',async()=>{
 const {normalizeEditorText}=await import('./code-workspace.mjs');
 assert.equal(normalizeEditorText('one\r\ntwo\r\n','one\nnext\n'),'one\r\nnext\r\n');
 assert.equal(normalizeEditorText('one\ntwo\n','one\nnext\n'),'one\nnext\n');
 assert(!sourceTextAllowed('one\rtwo'));
});
