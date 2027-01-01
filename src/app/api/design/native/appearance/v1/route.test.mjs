import assert from 'node:assert/strict';
import test from 'node:test';
test('actual Atom appearance GET is independently opt-in and only reads fixed published brand record',async()=>{
 const set={NEXT_PUBLIC_ANITHIX_SITE_MODE:'studio',NEXT_PUBLIC_ANITHIX_BRAND_CLOUD:'1',NEXT_PUBLIC_FIREBASE_API_KEY:'AIzaSyntheticNoNetworkKey123456789',NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN:'anithix-studio.firebaseapp.com',NEXT_PUBLIC_FIREBASE_PROJECT_ID:'anithix-studio',NEXT_PUBLIC_FIREBASE_APP_ID:'1:123:web:abcdef',NEXT_PUBLIC_ANITHIX_DESIGN_CLOUD:'0',ANITHIX_ATOM_APPEARANCE_CLOUD:'0',ANITHIX_ATOM_APPEARANCE_MIN_BRAND_REVISION:'4'};
 const before=Object.fromEntries(Object.keys(set).map(k=>[k,process.env[k]]));Object.assign(process.env,set);
 const original=globalThis.fetch;let count=0,revision=4;
 try{
  const {defaultPublicProducts}=await import('../../../../../../lib/brand-cloud-contract.ts');
  const encode=v=>typeof v==='number'?{integerValue:String(v)}:typeof v==='string'?{stringValue:v}:{mapValue:{fields:Object.fromEntries(Object.entries(v).map(([k,x])=>[k,encode(x)]))}};
  globalThis.fetch=async(input,init)=>{count++;const url=new URL(input);assert.equal(url.origin,'https://firestore.googleapis.com');assert.equal(url.pathname,'/v1/projects/anithix-studio/databases/(default)/documents/brandPublished/current');assert.equal(init.redirect,'error');return Response.json({fields:{schemaVersion:encode(1),revision:encode(revision),publishedAt:{timestampValue:'2026-12-31T18:00:00.000Z'},products:encode(defaultPublicProducts())}})};
  const {GET}=await import('./route.ts');const request=new Request('https://studio.anithix.com/api/design/native/appearance/v1');
  assert.equal((await GET(request)).status,503);assert.equal(count,0);
  process.env.ANITHIX_ATOM_APPEARANCE_CLOUD='1';
  const active=await GET(request);assert.equal(active.status,200);assert.equal(count,1);const snapshot=await active.json();assert.equal(snapshot.revision,4);assert.deepEqual(Object.keys(snapshot.products),['atom']);assert.equal(snapshot.products.atom.tokens.background,'#F3ECE7');assert.equal(active.headers.get('etag'),'"atom-appearance-v4"');
  assert.match(active.headers.get('cache-control'),/s-maxage=5/);
  const conditional=new Request(request.url,{headers:{'if-none-match':'"atom-appearance-v4"'}});
  const cached=await GET(conditional);assert.equal(cached.status,304);assert.equal(await cached.text(),'');assert.equal(count,2);
  revision=5;const updated=await GET(conditional);assert.equal(updated.status,200);assert.equal((await updated.json()).revision,5);assert.equal(count,3);
  revision=3;assert.equal((await GET(conditional)).status,503);assert.equal(count,4);
  process.env.ANITHIX_ATOM_APPEARANCE_MIN_BRAND_REVISION='bad';assert.equal((await GET(request)).status,503);assert.equal(count,4);
 }finally{globalThis.fetch=original;for(const [k,v] of Object.entries(before)){if(v===undefined)delete process.env[k];else process.env[k]=v;}}
});
